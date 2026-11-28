import Prefab from "../../../engine/core/Prefab.js";
import Collider from "../../../engine/physics/Collider.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import SolidRenderer from "../../../engine/rendering/SolidRenderer.js";
import EnemyState from "./EnemyState.js";
import EnemyAI from "./nav/EnemyAI.js";
import { SPEED as PLAYER_SPEED } from "../player/PlayerMovement.js";

/** Pixels per second for a fraction of the player's speed (0.85 = 85%). */
export function speedOf(fraction) {
    return PLAYER_SPEED * fraction;
}

/**
 * The body every enemy shares: a square that moves with a Rigidbody, finds its way with
 * EnemyAI and has an EnemyState (health). `components` add the behaviour.
 * Any Prefab with an EnemyState counts as an enemy in a chamber's spawns.
 */
export default class EnemyPrefab extends Prefab {
    constructor(name, { size, color, health }, ...components) {
        super(name, SolidRenderer, Rigidbody, Collider, EnemyState, EnemyAI, ...components);
        this.tag = "enemy";
        this.transform.scale.set(size, size);
        this.getComponent(SolidRenderer).color = color;
        this.getComponent(EnemyState).health = health;

        const rb = this.getComponent(Rigidbody);
        rb.gravityScale = 0;
        rb.freezeRotation = true;
    }
}
