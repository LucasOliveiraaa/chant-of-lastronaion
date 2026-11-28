import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Time from "../../../engine/core/Time.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import Collider from "../../../engine/physics/Collider.js";
import ChamberManager from "./chambers/ChamberManager.js";
import RoomTransition from "./RoomTransition.js";
import { DIRECTIONS } from "./Directions.js";
import { generateDungeonWithStats } from "./generation/Dung.js";
import {
    TILE_WIDTH,
    DUNGEON_CONFIG,
    FLOOR_COUNT,
    ROOM_WIDTH,
    ROOM_HEIGHT,
    ROOM_TRANSITION_DURATION,
    LOCKED_DOOR_CHANCE,
    LOCKED_DEAD_END_CHANCE,
    DEV_DUNGEON,
} from "../Config.js";
import PlayerState from "../player/PlayerState.js";
import { RunStats } from "../RunStats.js";
import EnemyState from "../enemy/EnemyState.js";
import { FLOOR_DIFFICULTY_MULTIPLIER } from "../Config.js";

const ENTRY_MARGIN = 6;
const ROOM_PIXEL_WIDTH = ROOM_WIDTH * TILE_WIDTH;
const ROOM_PIXEL_HEIGHT = ROOM_HEIGHT * TILE_WIDTH;
// Never behind a key: the boss and the rooms right behind it.
const UNLOCKABLE_KINDS = new Set(["boss", "exit", "statue"]);

/** Runs the generated floor, room contents, clear state, and directional room transitions. */
export default class DungeonManager extends Component {
    static instance = null;

    /** @type {import("./chambers/ChamberLibrary.js").default | null} */
    library = null;
    config = DUNGEON_CONFIG;
    floorCount = FLOOR_COUNT;
    floor = 0;
    result = null;
    currentChamber = null;
    transitionDuration = ROOM_TRANSITION_DURATION;
    // Set by endGame (the statue was touched).
    gameEnded = false;

    #rooms = new Map();
    #roomStates = new Map();
    #pending = null;
    #pendingFloor = false;
    /** A room to jump to (the Void Hole), on the next fixed update. */
    #pendingTeleport = null;
    /** Doors that need a key, as edgeKey()s between two room positions. */
    #keyLocks = new Set();
    /** Rooms behind a key door, as placed when the floor was made (instances). */
    #lockedRooms = new Set();
    /** @type {RoomTransition | null} */
    #transition = null;
    #timeScaleBeforeTransition = 1;

    get rooms() {
        return this.library.rooms;
    }

    get isLastFloor() {
        return this.floor >= this.floorCount;
    }

    get transition() {
        return this.#transition;
    }

    get isTransitioning() {
        return this.#transition !== null;
    }

    roomState(instance) {
        return this.#roomStates.get(instance) ?? null;
    }

    awake() {
        DungeonManager.instance = this;
    }

    onDestroy() {
        if (DungeonManager.instance === this) DungeonManager.instance = null;
    }

    start() {
        if (!this.library) throw new Error("DungeonManager has no chamber library; instantiate the Dungeon prefab.");
        for (let floor = 1; floor <= this.floorCount; floor++) this.library.checkFloor(floor, this.configFor(floor));

        this.player = GameObject.findWithTag("player");
        this.playerState = this.player?.getComponent(PlayerState) ?? null;
        this.#generateFloor(1);
    }

    fixedUpdate() {
        if (this.#transition) return;

        if (this.#pendingFloor) {
            this.#pendingFloor = false;
            this.#pending = null;
            this.#pendingTeleport = null;
            this.#generateFloor(this.floor + 1);
            return;
        }

        if (this.#pendingTeleport) {
            const room = this.#pendingTeleport;
            this.#pendingTeleport = null;
            this.#pending = null;
            this.#enterChamber(room, null);
            return;
        }

        if (!this.#pending) return;
        const { position, direction } = this.#pending;
        this.#pending = null;

        if (!this.currentChamber?.blueprint.doors[direction] ||
            position.x !== this.currentChamber.position.x || position.y !== this.currentChamber.position.y) return;
        const dir = DIRECTIONS[direction];
        const target = this.getRoom(position.x + dir.dx, position.y + dir.dy);
        if (!target || target.instance === this.currentChamber.instance) return;

        this.#beginTransition(target, dir.opposite, direction);
    }

    update() {
        const transition = this.#transition;
        if (!transition) return;
        transition.advance(Time.unscaledDeltaTime);
        this.#placePlayer(transition.playerPosition);
        if (transition.done) this.#finishTransition();
    }

    requestTransition(position, direction) {
        if (this.gameEnded || this.#transition || this.currentChamber?.locked || !DIRECTIONS[direction]) return false;
        this.#pending ??= { position: position.clone(), direction };
        return true;
    }

    requestNextFloor() {
        if (this.#transition) return false;
        if (this.isLastFloor) {
            console.log(`Você já está no último andar (${this.floor}/${this.floorCount}).`);
            return false;
        }
        this.#pendingFloor = true;
        return true;
    }

    // ---- Doors that need a key ------------------------------------------------------

    /** Whether the door on `direction` of the room at `position` needs a key. */
    isKeyLocked(position, direction) {
        const dir = DIRECTIONS[direction];
        if (!dir) return false;
        return this.#keyLocks.has(edgeKey(position.x, position.y, position.x + dir.dx, position.y + dir.dy));
    }

    /** Opens a door that needed a key, from both of its rooms. */
    unlockDoor(position, direction) {
        const dir = DIRECTIONS[direction];
        if (!dir) return false;
        if (!this.#keyLocks.delete(edgeKey(position.x, position.y, position.x + dir.dx, position.y + dir.dy))) return false;
        const chamber = this.currentChamber;
        if (chamber && chamber.position.x === position.x && chamber.position.y === position.y) chamber.unlockDoor(direction);
        return true;
    }

    /** Whether the room was behind a key door (even once opened). */
    isLockedRoom(instance) {
        return this.#lockedRooms.has(instance);
    }

    // Every door into a treasure room needs a key; off the way from the start to the boss (and
    // never on the boss's own doors) a door into a dead end with LOCKED_DEAD_END_CHANCE, any
    // other with LOCKED_DOOR_CHANCE. The room behind it, the one farther from the start, is a
    // locked room (see ChamberManager's rewards).
    #placeKeyLocks() {
        this.#keyLocks.clear();
        this.#lockedRooms.clear();
        const start = this.getRoom(0, 0);
        const boss = this.result.rooms.find(room => this.#kindOf(room) === "boss");
        const protectedEdges = new Set();
        if (start && boss) {
            const path = this.#path(start, boss);
            for (let i = 1; i < path.length; i++) {
                protectedEdges.add(edgeKey(path[i - 1].position.x, path[i - 1].position.y, path[i].position.x, path[i].position.y));
            }
        }

        const seen = new Set();
        for (const room of this.result.rooms) {
            for (const neighbor of this.#neighbors(room)) {
                const key = edgeKey(room.position.x, room.position.y, neighbor.position.x, neighbor.position.y);
                if (seen.has(key)) continue;
                seen.add(key);
                if (protectedEdges.has(key)) continue;

                const kinds = [this.#kindOf(room), this.#kindOf(neighbor)];
                if (kinds.some(kind => UNLOCKABLE_KINDS.has(kind))) continue;
                const behind = neighbor.distance >= room.distance ? neighbor : room;
                if (behind.distance === 0) continue;
                const deadEnd = this.#neighbors(behind).length === 1;
                const chance = deadEnd ? LOCKED_DEAD_END_CHANCE : LOCKED_DOOR_CHANCE;
                if (kinds.includes("treasure") || Math.random() < chance) {
                    this.#keyLocks.add(key);
                    this.#lockedRooms.add(behind.instance);
                }
            }
        }
    }

    #kindOf(room) {
        return this.rooms.get(room.room)?.kind ?? "normal";
    }

    /** The rooms a room's doors lead to. */
    #neighbors(room) {
        const blueprint = this.rooms.get(room.room)?.blueprint;
        const result = [];
        for (const [direction, dir] of Object.entries(DIRECTIONS)) {
            if (!blueprint?.doors[direction]) continue;
            const neighbor = this.getRoom(room.position.x + dir.dx, room.position.y + dir.dy);
            if (neighbor && neighbor.instance !== room.instance) result.push(neighbor);
        }
        return result;
    }

    /** The rooms reachable from `from`, through doors that don't need a key when `keyFree`. */
    #reachable(from, keyFree) {
        const reached = new Set([from.instance]);
        const queue = [from];
        while (queue.length) {
            const room = queue.shift();
            for (const neighbor of this.#neighbors(room)) {
                if (reached.has(neighbor.instance)) continue;
                if (keyFree && this.#keyLocks.has(edgeKey(room.position.x, room.position.y, neighbor.position.x, neighbor.position.y))) continue;
                reached.add(neighbor.instance);
                queue.push(neighbor);
            }
        }
        return reached;
    }

    /** Shortest way between two rooms, both included; empty if there's none. */
    #path(from, to) {
        const previous = new Map([[from.instance, null]]);
        const queue = [from];
        while (queue.length) {
            const room = queue.shift();
            if (room.instance === to.instance) break;
            for (const neighbor of this.#neighbors(room)) {
                if (previous.has(neighbor.instance)) continue;
                previous.set(neighbor.instance, room);
                queue.push(neighbor);
            }
        }
        if (!previous.has(to.instance)) return [];
        const path = [];
        for (let room = to; room; room = previous.get(room.instance)) path.unshift(room);
        return path;
    }

    /**
     * Sends the player to a random standard room (kind "normal") of this floor that can be
     * reached from the start without keys, other than the current one (the Void Hole).
     */
    teleportToRandomRoom() {
        if (this.gameEnded || !this.result) return false;
        const start = this.getRoom(0, 0);
        const reachable = start ? this.#reachable(start, true) : new Set();
        const candidates = this.result.rooms.filter(room =>
            this.#kindOf(room) === "normal" &&
            reachable.has(room.instance) &&
            room.instance !== this.currentChamber?.instance);
        if (candidates.length === 0) return false;
        this.#pendingTeleport = candidates[Math.floor(Math.random() * candidates.length)];
        return true;
    }

    // Config.js DEV_DUNGEON: the workshop (every pickup) with one door, to the arena (both bosses).
    #devDungeon() {
        const rooms = [
            { room: this.library.devRoom("dev workshop"), position: new Vector2(0, 0), instance: 0, distance: 0 },
            { room: this.library.devRoom("dev arena"), position: new Vector2(1, 0), instance: 1, distance: 1 },
        ];
        return { rooms, roomCount: rooms.length };
    }

    configFor(floor) {
        return this.library.floorPlan(floor, this.config, this.floorCount).config;
    }

    /** Starts over from a new first floor (a new journey from the title screen). */
    newJourney() {
        this.gameEnded = false;
        this.#pending = null;
        this.#pendingFloor = false;
        this.#pendingTeleport = null;
        // Projectiles aren't parented to a chamber, so they would outlive it.
        for (const projectile of GameObject.findGameObjectsWithTag("projectile")) projectile.destroy();
        this.#generateFloor(1);
    }

    /** The end of the game (the statue was touched): everything stops. */
    endGame() {
        if (this.gameEnded) return false;
        this.gameEnded = true;
        Time.timeScale = 0;
        if (this.playerState) this.playerState.controlsLocked = true;
        this.#stopPlayer();
        this.notify("GameEnded", this);
        return true;
    }

    getRoom(x, y) {
        return this.#rooms.get(roomKey(x, y)) ?? null;
    }

    getRoomByInstance(instance) {
        return this.result?.rooms.find(room => room.instance === instance) ?? null;
    }

    #revealConnectedRooms(chamber) {
        if (!this.playerState) return;
        for (const [direction, dir] of Object.entries(DIRECTIONS)) {
            if (!chamber.blueprint.doors[direction]) continue;
            const neighbor = this.getRoom(chamber.position.x + dir.dx, chamber.position.y + dir.dy);
            if (!neighbor || neighbor.instance === chamber.instance) continue;
            if (!this.playerState.visitedChambers.has(neighbor.instance)) {
                this.playerState.discoveredChambers.add(neighbor.instance);
            }
        }
    }

    #generateFloor(floor) {
        if (this.#transition) this.#finishTransition();
        this.#leaveChamber();
        this.#rooms.clear();
        this.#roomStates.clear();

        this.floor = floor;
        RunStats.floor = Math.max(RunStats.floor, floor);
        EnemyState.difficulty = FLOOR_DIFFICULTY_MULTIPLIER ** (floor - 1);
        if (DEV_DUNGEON) {
            this.result = this.#devDungeon();
        } else {
            const plan = this.library.floorPlan(floor, this.config, this.floorCount);
            this.result = generateDungeonWithStats(plan.rooms, this.library.startRoomFor(floor), plan.config);
        }
        for (const room of this.result.rooms) {
            this.#rooms.set(roomKey(room.position.x, room.position.y), room);
        }
        if (!DEV_DUNGEON) this.#placeKeyLocks();
        else {
            this.#keyLocks.clear();
            this.#lockedRooms.clear();
        }
        console.log(`Andar ${floor}/${this.floorCount}: ${this.result.roomCount} salas, ${this.#keyLocks.size} portas trancadas.`);

        this.playerState ??= this.player?.getComponent(PlayerState) ?? null;
        this.playerState?.resetExploration();
        this.#enterChamber(this.getRoom(0, 0), null);
    }

    #leaveChamber(chamber = this.currentChamber) {
        if (!chamber) return;
        if (!chamber.isDestroyed) {
            this.#roomStates.set(chamber.instance, chamber.captureState());
            chamber.gameObject.destroy();
        }
        if (this.currentChamber === chamber) this.currentChamber = null;
    }

    #enterChamber(room, entry) {
        this.#leaveChamber();
        const chamber = this.#buildChamber(room);
        this.#makeCurrent(chamber);
        this.#placePlayer(this.#arrivalPoint(chamber, entry));
    }

    #beginTransition(room, entrySide, direction) {
        const from = this.currentChamber;
        if (from) this.#roomStates.set(from.instance, from.captureState());

        const to = this.#buildChamber(room);
        this.#makeCurrent(to);

        this.#timeScaleBeforeTransition = Time.timeScale;
        Time.timeScale = 0;
        if (this.playerState) this.playerState.controlsLocked = true;
        this.#stopPlayer();

        const playerFrom = this.player?.transform.worldCenter ?? this.#arrivalPoint(to, entrySide);
        this.#transition = new RoomTransition({
            direction,
            from,
            to,
            playerFrom,
            playerTo: this.#arrivalPoint(to, entrySide),
            duration: this.transitionDuration,
        });
    }

    #finishTransition() {
        const transition = this.#transition;
        this.#transition = null;
        if (transition.from && !transition.from.isDestroyed) transition.from.gameObject.destroy();
        this.#placePlayer(transition.playerTo);
        Time.timeScale = this.#timeScaleBeforeTransition;
        if (this.playerState) this.playerState.controlsLocked = false;
    }

    #buildChamber(room) {
        const blueprint = this.rooms.get(room.room)?.blueprint;
        if (!blueprint) throw new Error(`Room ${room.room} has no chamber definition.`);
        const chamberObject = new GameObject(`Chamber ${room.instance} (${blueprint.name})`, ChamberManager);
        const chamber = chamberObject.getComponent(ChamberManager);
        chamber.blueprint = blueprint;
        chamber.position = room.position.clone();
        chamber.instance = room.instance;
        chamber.dungeon = this;
        chamber.savedState = this.#roomStates.get(room.instance) ?? null;
        chamber.on("CombatStarted", current => this.notify("CombatStarted", current));
        chamber.on("ChamberCleared", current => this.notify("ChamberCleared", current));
        chamber.build();
        return chamber;
    }

    #makeCurrent(chamber) {
        this.currentChamber = chamber;
        this.playerState ??= this.player?.getComponent(PlayerState) ?? null;
        this.playerState?.enterChamber(chamber);
        this.#revealConnectedRooms(chamber);
    }

    #arrivalPoint(chamber, entrySide) {
        if (!entrySide) return chamber.getRoomCenter();

        const collider = this.player?.getComponent(Collider);
        const half = collider
            ? collider.isCircle
                ? new Vector2(collider.radius, collider.radius)
                : collider.getSize(this.player).divide(2)
            : this.player?.transform.scale.divide(2) ?? Vector2.zero();
        const offset = collider?.offset ?? Vector2.zero();
        // Walls are one tile deep.
        const depth = TILE_WIDTH;
        const inset = {
            up: depth + ENTRY_MARGIN + half.y - offset.y,
            down: depth + ENTRY_MARGIN + half.y + offset.y,
            left: depth + ENTRY_MARGIN + half.x - offset.x,
            right: depth + ENTRY_MARGIN + half.x + offset.x,
        }[entrySide];
        return chamber.getEntryPoint(entrySide, inset);
    }

    #placePlayer(center) {
        if (!this.player) return;
        const transform = this.player.transform;
        transform.worldPosition = center.subtract(transform.scale.divide(2));
        this.#stopPlayer();
    }

    #stopPlayer() {
        const body = this.player?.getComponent(Rigidbody);
        if (!body) return;
        body.velocity = Vector2.zero();
        body.angularVelocity = 0;
    }
}

function roomKey(x, y) {
    return `${x},${y}`;
}

/** The same for both directions of a door. */
function edgeKey(ax, ay, bx, by) {
    const a = roomKey(ax, ay);
    const b = roomKey(bx, by);
    return a < b ? `${a}|${b}` : `${b}|${a}`;
}
