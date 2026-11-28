import Component from "../../../engine/core/Component.js";
import PlayerState from "../player/PlayerState.js";
import EnemyState from "../enemy/EnemyState.js";
import EnemySprite from "../enemy/EnemySprite.js";

// Melee: hurts the player while touching it. The player's invulnerability after a hit
// (PlayerState.damageCooldown) paces repeated hits.
export default class ContactDamage extends Component {
    damage = 0.5;
    // Off: touching does nothing (a boss turns it on only while charging, say).
    active = true;

    onCollisionStay(collision) {
        this.#touch(collision.gameObject);
    }

    onTriggerStay(collider) {
        this.#touch(collider.gameObject);
    }

    #touch(other) {
        if (!this.active || !other?.compareTag("player")) return;
        const damage = this.gameObject.getComponent(EnemyState)?.getDealtDamage(this.damage) ?? this.damage;
        const dealt = other.getComponent(PlayerState)?.takeDamage(damage, this.gameObject.transform.worldCenter);
        // Its sprite strikes (enemy/EnemySprite.js).
        if (dealt > 0) this.gameObject.getComponent(EnemySprite)?.play("attack");
    }
}
