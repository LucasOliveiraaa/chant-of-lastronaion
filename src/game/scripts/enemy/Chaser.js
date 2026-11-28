import Component from "../../../engine/core/Component.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import EnemyState from "./EnemyState.js";
import EnemyAI from "./nav/EnemyAI.js";

// Walks toward the target along the EnemyAI's path, stopping when it touches it.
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
        const reach = target
            ? ai.bodyRadius + Math.max(target.transform.scale.x, target.transform.scale.y) / 2 + this.stopDistance
            : 0;

        const stop = this.paused || ai.inRange(reach);
        this.rb.velocity = stop ? Vector2.zero() : ai.direction.multiply(this.speed * this.state.speedMultiplier);
    }
}
