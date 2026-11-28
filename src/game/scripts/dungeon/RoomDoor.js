import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Collider from "../../../engine/physics/Collider.js";
import DungeonManager from "./DungeonManager.js";
import PlayerState from "../player/PlayerState.js";
import { TILE_WIDTH } from "../Config.js";

// The open door's trigger is smaller than its tile, so the player steps into the doorway
// before leaving (the depth effect).
const TRIGGER_SIZE = TILE_WIDTH / 2;
// A solid strip this deep along the tile's outer edge, past the trigger, always on: keeps
// projectiles, enemies and thin hitboxes from slipping out of the room through the door.
const BARRIER_DEPTH = TILE_WIDTH / 4;

// One door tile in the room's wall ring. Locked: the whole tile is solid, like a wall.
// Open: a trigger that asks the DungeonManager to move to the room behind it.
// It is locked while its room's fight lasts, and also, when `keyLocked`, until the player
// walks into it holding a key: the key is used up and the door opens from both sides.
export default class RoomDoor extends Component {
    static requiredComponents = [Collider];

    /** "up" | "right" | "down" | "left": the side of the room the door leads out of. */
    direction = null;
    /** Dungeon grid position of the room the door belongs to. */
    roomPosition = null;
    /** Needs a key (DungeonManager decides which doors do). */
    keyLocked = false;
    barrier = null;

    #fightLocked = true;

    get locked() {
        return this.#fightLocked || this.keyLocked;
    }

    /** @param {import("../../../engine/math/Vector2.js").default} tile World-space top-left corner of the door tile. */
    configure(direction, roomPosition, tile) {
        this.direction = direction;
        this.roomPosition = roomPosition.clone();
        this.gameObject.transform.scale.set(TILE_WIDTH, TILE_WIDTH);
        this.gameObject.transform.position.set(tile.x, tile.y);
        this.#buildBarrier();
        this.setLocked(true);
    }

    /** Locks it for a fight (or frees it); a door that needs a key stays locked anyway. */
    setLocked(locked) {
        this.#fightLocked = !!locked;
        const collider = this.gameObject.getComponent(Collider);
        collider.isTrigger = !this.locked;
        // <= 0 uses the full tile.
        const size = this.locked ? -1 : TRIGGER_SIZE;
        collider.size.set(size, size);
    }

    // A GameObject has one collider, so the barrier is a child object.
    #buildBarrier() {
        this.barrier?.destroy();
        this.barrier = new GameObject(`Door Barrier (${this.direction})`, Collider);
        this.barrier.transform.setParent(this.gameObject.transform, false);

        const far = TILE_WIDTH - BARRIER_DEPTH;
        const [x, y, width, height] = {
            up: [0, 0, TILE_WIDTH, BARRIER_DEPTH],
            down: [0, far, TILE_WIDTH, BARRIER_DEPTH],
            left: [0, 0, BARRIER_DEPTH, TILE_WIDTH],
            right: [far, 0, BARRIER_DEPTH, TILE_WIDTH],
        }[this.direction];
        this.barrier.transform.position.set(x, y);
        this.barrier.transform.scale.set(width, height);
    }

    onCollisionEnter(collision) {
        if (!this.keyLocked || this.#fightLocked || !collision.gameObject?.compareTag("player")) return;
        const playerState = collision.gameObject.getComponent(PlayerState);
        if (!playerState || playerState.controlsLocked || playerState.keys < 1) return;

        playerState.keys--;
        DungeonManager.instance?.unlockDoor(this.roomPosition, this.direction);
    }

    onTriggerEnter(other) {
        if (this.locked || other.gameObject.tag !== "player") return;
        DungeonManager.instance?.requestTransition(this.roomPosition, this.direction);
    }
}
