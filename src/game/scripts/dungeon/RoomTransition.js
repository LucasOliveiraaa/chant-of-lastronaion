import Vector2 from "../../../engine/math/Vector2.js";

// One slide through a door, from the chamber the player leaves to the one behind the door.
// The DungeonManager creates it and advances it with real (unscaled) time while gameplay is
// paused; the CameraController reads `eased` to pan from the old framing to the new one.
//
// Chambers sit at their dungeon grid positions in world space, so the destination already
// lies on the door's side of the outgoing chamber: panning the camera between the two
// framings slides the view in the door's direction, and the player is carried from the
// doorway to the entrance on the other side along the same line.
export default class RoomTransition {
    /** "up" | "right" | "down" | "left": the exit direction from the outgoing room. */
    direction;
    /** The ChamberManager being left (destroyed when the slide ends). */
    from;
    /** The ChamberManager being entered. */
    to;
    /** Player's center when the slide started. */
    playerFrom;
    /** Player's center at the destination's entrance, where the slide leaves it. */
    playerTo;
    /** Seconds. */
    duration;
    elapsed = 0;

    /**
     * @param {{ direction: string, from: object, to: object, playerFrom: Vector2, playerTo: Vector2, duration: number }} options
     */
    constructor({ direction, from, to, playerFrom, playerTo, duration }) {
        Object.assign(this, { direction, from, to, playerFrom, playerTo });
        this.duration = Math.max(0, duration);
    }

    /** Ease in and out, 0 to 1. */
    static ease(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
    }

    /** Linear progress, 0 to 1. */
    get progress() {
        return this.duration > 0 ? Math.min(1, this.elapsed / this.duration) : 1;
    }

    /** Eased progress, 0 to 1: what positions are interpolated with. */
    get eased() {
        return RoomTransition.ease(this.progress);
    }

    get done() {
        return this.progress >= 1;
    }

    /** Moves the slide on by `seconds`. */
    advance(seconds) {
        this.elapsed = Math.min(this.duration, this.elapsed + Math.max(0, seconds || 0));
    }

    /** Where the player's center is now. */
    get playerPosition() {
        return lerp(this.playerFrom, this.playerTo, this.eased);
    }
}

export function lerp(a, b, t) {
    return new Vector2(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
}
