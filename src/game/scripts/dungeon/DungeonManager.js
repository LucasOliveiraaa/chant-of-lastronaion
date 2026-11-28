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
} from "../Config.js";
import PlayerState from "../player/PlayerState.js";

const ENTRY_MARGIN = 6;
const ROOM_PIXEL_WIDTH = ROOM_WIDTH * TILE_WIDTH;
const ROOM_PIXEL_HEIGHT = ROOM_HEIGHT * TILE_WIDTH;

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
            this.#generateFloor(this.floor + 1);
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

    configFor(floor) {
        return this.library.floorPlan(floor, this.config, this.floorCount).config;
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
        const plan = this.library.floorPlan(floor, this.config, this.floorCount);
        this.result = generateDungeonWithStats(plan.rooms, this.library.startRoomFor(floor), plan.config);
        for (const room of this.result.rooms) {
            this.#rooms.set(roomKey(room.position.x, room.position.y), room);
        }
        console.log(`Andar ${floor}/${this.floorCount}: ${this.result.roomCount} salas.`);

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
