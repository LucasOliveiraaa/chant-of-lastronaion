import Component from "../../../engine/core/Component.js";
import Time from "../../../engine/core/Time.js";
import EnemyState from "../enemy/EnemyState.js";

let remaining = 0;

/** Slows every enemy and enemy projectile to `factor` of their speed for `seconds` (the Hourglass). */
export function slowEnemies(seconds, factor = 0.5) {
    remaining = Math.max(remaining, seconds);
    EnemyState.slowFactor = factor;
}

export function clearSlowdown() {
    remaining = 0;
    EnemyState.slowFactor = 1;
}

/** Seconds of slowdown left. */
export function slowdownRemaining() {
    return remaining;
}

// Counts the slowdown down in game time (paused with the game). On the player.
export class Slowdown extends Component {
    update() {
        if (remaining <= 0) return;
        remaining -= Time.deltaTime;
        if (remaining <= 0) clearSlowdown();
    }
}
