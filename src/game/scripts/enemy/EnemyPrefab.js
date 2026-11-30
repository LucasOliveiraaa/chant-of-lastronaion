import Prefab from "../../../engine/core/Prefab.js";
import Collider from "../../../engine/physics/Collider.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import Vector2 from "../../../engine/math/Vector2.js";
import SolidRenderer from "../../../engine/rendering/SolidRenderer.js";
import EnemyState from "./EnemyState.js";
import EnemyAI from "./nav/EnemyAI.js";
import EnemySprite from "./EnemySprite.js";
import EnemyHitboxSetup from "./EnemyHitbox.js";
import Shadow from "../items/Shadow.js";
import { SPEED as PLAYER_SPEED } from "../player/PlayerMovement.js";

/** Pixels per second for a fraction of the player's speed (0.85 = 85%). */
export function speedOf(fraction) {
    return PLAYER_SPEED * fraction;
}

/**
 * The body every enemy shares: a square that moves with a Rigidbody, finds its way with
 * EnemyAI and has an EnemyState (health). `components` add the behaviour.
 * Any Prefab with an EnemyState counts as an enemy in a chamber's spawns.
 *
 * `size` is the body; its feet-circle is solid, and a square trigger preserves the old hit area.
 * `sheet` (a key of enemy/EnemySheets.js) draws it with its animations, `spriteHeight` pixels
 * tall, standing on the body; without one it's a square of `color`.
 */
export default class EnemyPrefab extends Prefab {
    constructor(name, { size, color, health, sheet = null, spriteHeight = size }, ...components) {
        super(name, sheet ? EnemySprite : SolidRenderer, Rigidbody, Collider, EnemyState, EnemyAI, Shadow, EnemyHitboxSetup, ...components);
        this.tag = "enemy";
        this.transform.scale.set(size, size);
        const collider = this.getComponent(Collider);
        collider.type = Collider.CIRCLE;
        collider.radius = size / 4;
        collider.offset = new Vector2(0, size / 4);
        if (sheet) Object.assign(this.getComponent(EnemySprite), { sheet, height: spriteHeight });
        else this.getComponent(SolidRenderer).color = color;
        this.getComponent(EnemyState).health = health;
        Object.assign(this.getComponent(Shadow), { width: 0.9, height: Math.max(5, size / 4), lift: 1 });

        const rb = this.getComponent(Rigidbody);
        rb.gravityScale = 0;
        rb.freezeRotation = true;
    }
}
