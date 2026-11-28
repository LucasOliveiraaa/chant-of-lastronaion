import Component from "../../../../engine/core/Component.js";
import GameObject from "../../../../engine/core/GameObject.js";
import Vector2 from "../../../../engine/math/Vector2.js";
import AABB from "../../../../engine/math/AABB.js";
import Collider from "../../../../engine/physics/Collider.js";
import SortingLayer from "../../../../engine/rendering/SortingLayer.js";
import SpriteRenderer from "../../../../engine/rendering/SpriteRenderer.js";
import { BossDoor, DoorManager, NormalDoor } from "../tiles/Doors.js";
import RoomDoor from "../RoomDoor.js";
import { loadRoomWallSprites, ROOM_ART_SIZE } from "../RoomVisuals.js";
import EnemyState from "../../enemy/EnemyState.js";
import { TILE_WIDTH, ROOM_WIDTH, ROOM_HEIGHT, ROOM_ART_SCALE_X, ROOM_ART_SCALE_Y } from "../../Config.js";
import { DIRECTIONS, DIR_NAMES } from "../Directions.js";

const ROOM_PIXEL_WIDTH = ROOM_WIDTH * TILE_WIDTH;
const ROOM_PIXEL_HEIGHT = ROOM_HEIGHT * TILE_WIDTH;

/** The tile, in room tile coordinates, that holds the door on each side: the middle of the wall. */
export const DOOR_TILES = Object.freeze({
    up: Object.freeze({ x: Math.floor(ROOM_WIDTH / 2), y: 0 }),
    down: Object.freeze({ x: Math.floor(ROOM_WIDTH / 2), y: ROOM_HEIGHT - 1 }),
    left: Object.freeze({ x: 0, y: Math.floor(ROOM_HEIGHT / 2) }),
    right: Object.freeze({ x: ROOM_WIDTH - 1, y: Math.floor(ROOM_HEIGHT / 2) }),
});

/** Whether a room tile is part of the wall ring (door tiles included). */
export function isWallTile(x, y) {
    return x === 0 || y === 0 || x === ROOM_WIDTH - 1 || y === ROOM_HEIGHT - 1;
}

/**
 * @typedef {object} SpawnSnapshot
 * @property {{ x: number, y: number }} position World-space top-left corner.
 * @property {number} rotation
 * @property {number} [health]
 * @property {Record<string, unknown>} [components]
 */
/**
 * @typedef {object} RoomState
 * @property {Set<number>} consumed
 * @property {boolean} cleared
 * @property {Map<number, SpawnSnapshot>} live
 */

/** Builds one fixed-size room from a chamber's contents and directional exits. */
export default class ChamberManager extends Component {
    /** @type {import("./ChamberBlueprint.js").default | null} */
    blueprint = null;
    /** Dungeon grid position of this room. */
    position = Vector2.zero();
    instance = null;
    consumedSpawns = new Set();
    /** @type {RoomState | null} */
    savedState = null;
    dungeon = null;
    cleared = false;

    /** @type {{ index: number, category: string, gameObject: GameObject }[]} */
    #spawned = [];
    #doors = [];
    #doorVisuals = new Map();
    #roomArt = [];
    #locked = false;
    #built = false;

    get bounds() {
        const min = ChamberManager.roomOrigin(this.position);
        return new AABB(min, min.add(new Vector2(ROOM_PIXEL_WIDTH, ROOM_PIXEL_HEIGHT)));
    }

    get enemiesAlive() {
        return this.#spawned.filter(spawn => spawn.category === "enemy" && !spawn.gameObject.isDestroyed).length;
    }

    get obstaclesAlive() {
        return this.#spawned.filter(spawn => spawn.category === "obstacle" && !spawn.gameObject.isDestroyed)
            .map(spawn => spawn.gameObject);
    }

    get locked() {
        return this.#locked;
    }

    static roomOrigin(position) {
        return new Vector2(position.x * ROOM_PIXEL_WIDTH, position.y * ROOM_PIXEL_HEIGHT);
    }

    start() {
        this.build();
    }

    update() {
        if (this.#locked && this.enemiesAlive === 0) this.#clear();
    }

    build() {
        if (this.#built) return;
        if (!this.blueprint) throw new Error("ChamberManager has no chamber blueprint.");
        this.#built = true;

        if (this.savedState) {
            this.consumedSpawns = new Set([...this.consumedSpawns, ...this.savedState.consumed]);
            this.cleared = this.savedState.cleared;
        }

        this.#buildRoomVisuals();
        this.#buildWallColliders();
        this.#buildDoors();
        this.#spawnPoints("enter");

        if (this.cleared) {
            this.#spawnPoints("clear");
            this.#setLocked(false);
        } else if (this.enemiesAlive > 0) {
            this.#setLocked(true);
            this.notify("CombatStarted", this);
        } else {
            this.#clear();
        }
    }

    collectConsumedSpawns() {
        const consumed = new Set(this.consumedSpawns);
        for (const { index, gameObject } of this.#spawned) {
            if (gameObject.isDestroyed) consumed.add(index);
        }
        return consumed;
    }

    /** @returns {RoomState} */
    captureState() {
        const live = new Map();
        for (const { index, gameObject } of this.#spawned) {
            if (!gameObject.isDestroyed) live.set(index, snapshot(gameObject));
        }
        return { consumed: this.collectConsumedSpawns(), cleared: this.cleared, live };
    }

    spawnPosition(x, y) {
        return ChamberManager.roomOrigin(this.position).add(new Vector2(x * TILE_WIDTH, y * TILE_WIDTH));
    }

    spawnCenter(x, y) {
        return this.spawnPosition(x, y).add(new Vector2(TILE_WIDTH / 2, TILE_WIDTH / 2));
    }

    getRoomCenter() {
        return ChamberManager.roomOrigin(this.position).add(new Vector2(ROOM_PIXEL_WIDTH / 2, ROOM_PIXEL_HEIGHT / 2));
    }

    getEntryPoint(side, inset) {
        const origin = ChamberManager.roomOrigin(this.position);
        const centerX = origin.x + ROOM_PIXEL_WIDTH / 2;
        const centerY = origin.y + ROOM_PIXEL_HEIGHT / 2;

        switch (side) {
            case "up": return new Vector2(centerX, origin.y + inset);
            case "down": return new Vector2(centerX, origin.y + ROOM_PIXEL_HEIGHT - inset);
            case "left": return new Vector2(origin.x + inset, centerY);
            case "right": return new Vector2(origin.x + ROOM_PIXEL_WIDTH - inset, centerY);
        }
        throw new Error(`Unknown side "${side}".`);
    }

    // Four mirrored copies of one corner of the artwork, centered on the room. The art keeps
    // its own pixel size times ROOM_ART_SCALE_X/Y; it only draws, the tiles do the collision.
    #buildRoomVisuals() {
        const origin = ChamberManager.roomOrigin(this.position);
        const room = new GameObject("Room Artwork");
        room.transform.setParent(this.gameObject.transform, false);
        room.transform.position.set(origin.x, origin.y);

        const width = ROOM_ART_SIZE.x * ROOM_ART_SCALE_X;
        const height = ROOM_ART_SIZE.y * ROOM_ART_SCALE_Y;
        const centerX = ROOM_PIXEL_WIDTH / 2;
        const centerY = ROOM_PIXEL_HEIGHT / 2;
        for (const { flipX, flipY } of [
            { flipX: false, flipY: false },
            { flipX: true, flipY: false },
            { flipX: false, flipY: true },
            { flipX: true, flipY: true },
        ]) {
            const corner = new GameObject("Room Corner", SpriteRenderer);
            corner.transform.setParent(room.transform, false);
            corner.transform.position.set(flipX ? centerX : centerX - width, flipY ? centerY : centerY - height);
            corner.transform.scale.set(width, height);

            const renderer = corner.getComponent(SpriteRenderer);
            renderer.flipX = flipX;
            renderer.flipY = flipY;
            renderer.sortingLayer = SortingLayer.BACKGROUND;
            renderer.sortingOrder = 0;
            renderer.imageSmoothing = false;
            this.#roomArt.push(renderer);
        }

        loadRoomWallSprites().then(walls => {
            if (room.isDestroyed) return;
            for (const renderer of this.#roomArt) renderer.setSprite(walls[this.blueprint.wallStyle]);
        });
    }

    /** World-space top-left corner of a room tile. */
    tilePosition(x, y) {
        return ChamberManager.roomOrigin(this.position).add(new Vector2(x * TILE_WIDTH, y * TILE_WIDTH));
    }

    // One solid collider per tile of the wall ring, except where a door sits.
    #buildWallColliders() {
        const doorTiles = DIR_NAMES.filter(direction => this.blueprint.doors[direction]).map(direction => DOOR_TILES[direction]);
        for (let y = 0; y < ROOM_HEIGHT; y++) {
            for (let x = 0; x < ROOM_WIDTH; x++) {
                if (!isWallTile(x, y) || doorTiles.some(door => door.x === x && door.y === y)) continue;

                const wall = new GameObject(`Wall Tile (${x}, ${y})`, Collider);
                wall.transform.setParent(this.gameObject.transform, false);
                const position = this.tilePosition(x, y);
                wall.transform.position.set(position.x, position.y);
                wall.transform.scale.set(TILE_WIDTH, TILE_WIDTH);
            }
        }
    }

    #buildDoors() {
        for (const direction of DIR_NAMES) {
            if (!this.blueprint.doors[direction]) continue;

            const { x, y } = DOOR_TILES[direction];
            const tile = this.tilePosition(x, y);
            const door = new GameObject(`Door Tile (${direction})`, RoomDoor);
            door.transform.setParent(this.gameObject.transform, false);
            const roomDoor = door.getComponent(RoomDoor);
            roomDoor.configure(direction, this.position, tile);
            this.#doors.push(roomDoor);
            this.#buildDoorVisual(direction, tile);
        }
    }

    // The door's artwork covers its whole tile.
    #buildDoorVisual(direction, tile) {
        if (this.#doorVisuals.has(direction)) return;
        if (!this.dungeon) return;
        const { dx, dy } = DIRECTIONS[direction];
        const destination = this.dungeon.getRoom(this.position.x + dx, this.position.y + dy);
        if (!destination) {
            throw new Error(`Room at ${this.position.x},${this.position.y} has an exit "${direction}" without a destination.`);
        }
        const destinationKind = this.dungeon.rooms.get(destination.room)?.kind;
        const prefab = destinationKind === "boss" ? BossDoor : NormalDoor;
        const visual = GameObject.instantiate(prefab, this.gameObject.transform, false);
        visual.name = `${destinationKind === "boss" ? "Boss" : "Normal"} Door (${direction})`;
        visual.transform.scale.set(TILE_WIDTH, TILE_WIDTH);
        visual.transform.rotation = ({ up: 0, right: 90, down: 180, left: 270 })[direction];
        visual.transform.position.set(tile.x, tile.y);
        this.#doorVisuals.set(direction, visual.getComponent(DoorManager));
    }

    #spawnPoints(trigger) {
        for (const { x, y, index, spawn, rotation } of this.blueprint.spawnPoints(trigger)) {
            if (this.consumedSpawns.has(index)) continue;

            const gameObject = spawn.create(this.spawnCenter(x, y));
            gameObject.transform.setParent(this.gameObject.transform, true);
            gameObject.transform.worldRotation = rotation;
            const saved = this.savedState?.live.get(index);
            if (saved) restore(gameObject, saved);
            this.#spawned.push({ index, category: spawn.category, gameObject });
        }
    }

    #setLocked(locked) {
        this.#locked = locked;
        for (const door of this.#doors) door.setLocked(locked);
        for (const visual of this.#doorVisuals.values()) {
            if (locked) visual.close();
            else visual.open();
        }
    }

    #clear() {
        this.cleared = true;
        this.#setLocked(false);
        this.#spawnPoints("clear");

        const context = { chamber: this, dungeon: this.dungeon, player: GameObject.findWithTag("player") };
        for (const { action, data } of this.blueprint.clearActions) action.run?.(context, data);
        this.notify("ChamberCleared", this);
    }
}

function snapshot(gameObject) {
    const position = gameObject.transform.worldPosition;
    const state = { position: { x: position.x, y: position.y }, rotation: gameObject.transform.worldRotation };

    const enemy = gameObject.getComponent(EnemyState);
    if (enemy) state.health = enemy.health;

    for (const list of gameObject.components.values()) {
        for (const component of list) {
            if (typeof component.captureRoomState !== "function") continue;
            (state.components ??= {})[component.constructor.name] = component.captureRoomState();
        }
    }
    return state;
}

function restore(gameObject, state) {
    gameObject.transform.worldRotation = state.rotation;
    gameObject.transform.worldPosition = new Vector2(state.position.x, state.position.y);

    const enemy = gameObject.getComponent(EnemyState);
    if (enemy && state.health !== undefined) enemy.health = state.health;

    if (!state.components) return;
    for (const list of gameObject.components.values()) {
        for (const component of list) {
            const saved = state.components[component.constructor.name];
            if (saved !== undefined) component.restoreRoomState?.(saved);
        }
    }
}
