import Vector2 from "../../../../engine/math/Vector2.js";
import Rigidbody from "../../../../engine/physics/Rigidbody.js";
import DungeonManager from "../../dungeon/DungeonManager.js";
import NavGrid from "./NavGrid.js";

const DIRECTIONS = 16;

/**
 * The direction that takes an enemy farthest from its target without walking into a wall
 * or an obstacle within `lookAhead` pixels. Cornered, it slides along the wall instead of
 * pressing into it. Zero when every way is blocked or there is no target.
 * @param {import("./EnemyAI.js").default} ai
 */
export function retreatDirection(ai, lookAhead = 48) {
    const threat = ai.targetPosition;
    if (!threat) return Vector2.zero();

    const position = ai.position;
    const grid = NavGrid.forChamber(DungeonManager.instance?.currentChamber);
    const required = grid?.requiredClearance(ai.bodyRadius + ai.clearanceMargin) ?? 0;

    const velocity = ai.gameObject.getComponent(Rigidbody)?.velocity ?? Vector2.zero();
    const speed = velocity.length();
    const heading = speed > 0 ? velocity.divide(speed) : Vector2.zero();

    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; i < DIRECTIONS; i++) {
        const angle = (i / DIRECTIONS) * Math.PI * 2;
        const direction = new Vector2(Math.cos(angle), Math.sin(angle));
        const point = position.add(direction.multiply(lookAhead));
        if (grid && (!grid.contains(point) || !grid.lineClear(position, point, required))) continue;

        // Farther from the threat; a little preference for the way it already moves keeps it smooth.
        const score = point.distanceTo(threat) + 8 * (direction.x * heading.x + direction.y * heading.y);
        if (score > bestScore) {
            bestScore = score;
            best = direction;
        }
    }
    return best ?? Vector2.zero();
}
