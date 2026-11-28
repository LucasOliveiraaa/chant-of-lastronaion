import Component from "../../../engine/core/Component.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import EnemyState from "./EnemyState.js";
import EnemyAI from "./nav/EnemyAI.js";
import Collider from "../../../engine/physics/Collider.js";
import ContactDamage from "../combat/ContactDamage.js";

// Walks toward the target along the EnemyAI's path. One that hurts on contact keeps pressing
// into it, so the touch lasts; any other stops `stopDistance` short of touching it.
export default class Chaser extends Component {
    static requiredComponents = [Rigidbody, EnemyAI, EnemyState];

    // Pixels per second.
    speed = 0;
    // Gap left between the two bodies when it stops.
    stopDistance = 0;
    // While true it stands still (a boss winding up an attack, say).
    paused = false;

    start() {
        this.rb = this.gameObject.getComponent(Rigidbody);
        this.ai = this.gameObject.getComponent(EnemyAI);
        this.state = this.gameObject.getComponent(EnemyState);
    }

    update() {
        const { ai } = this;
        const target = ai.target;
        const melee = this.gameObject.getComponent(ContactDamage)?.active;
        // Distances are between collider centers, so touching is the two colliders' radii (the
        // player's collider is much smaller than its sprite).
        const reach = target && !melee ? ai.bodyRadius + radiusOf(target) + this.stopDistance : 0;

        const stop = this.paused || (target && !melee && ai.inRange(reach));
        this.rb.velocity = stop ? Vector2.zero() : ai.direction.multiply(this.speed * this.state.speedMultiplier);
    }
}

function radiusOf(gameObject) {
    const collider = gameObject.getComponent(Collider);
    if (collider?.isCircle) return collider.radius;
    const size = collider ? collider.getSize(gameObject) : gameObject.transform.scale;
    return Math.max(size.x, size.y) / 2;
}
