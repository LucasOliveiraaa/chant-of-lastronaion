import Component from "../../../engine/core/Component.js";
import Time from "../../../engine/core/Time.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import SolidRenderer from "../../../engine/rendering/SolidRenderer.js";
import { ENEMY_HIT_KNOCKBACK } from "../Config.js";
import { RunStats } from "../RunStats.js";

const FLASH_TIME = 0.08;
const FLASH_COLOR = "#FFFFFF";
// How fast a hit's knockback fades (per second).
const KNOCKBACK_DECAY = 10;

export default class EnemyState extends Component {
    static LOOT_ENEMY = "enemy";
    static LOOT_BOSS = "boss";
    static LOOT_NONE = "none";

    /** Scales every enemy's speed and their projectiles' (the Hourglass sets it below 1). */
    static slowFactor = 1;
    /** (enemy) => void, called when an enemy is killed (not when its chamber unloads). Set by items/Loot.js. */
    static onKilled = null;
    /** The current floor's difficulty (DungeonManager sets it: FLOOR_DIFFICULTY_MULTIPLIER ^ (floor - 1)). */
    static difficulty = 1;

    health = 3;
    /** Health after the floor's difficulty, before any damage. */
    maxHealth = 3;

    #speedMultiplier = 1;
    damageTakenMultiplier = 1;
    damageDealtMultiplier = 1;

    /** Scales the knockback hits give it: 0 for bosses, which don't budge. */
    knockbackScale = 1;

    #knockback = Vector2.zero();
    #scaled = false;
    #flash = 0;
    #color = null;

    /** What it drops when killed: LOOT_ENEMY (a luck roll), LOOT_BOSS (an item) or LOOT_NONE. */
    loot = EnemyState.LOOT_ENEMY;

    /** Its own multiplier times the global slowFactor. */
    get speedMultiplier() {
        return this.#speedMultiplier * EnemyState.slowFactor;
    }

    set speedMultiplier(value) {
        this.#speedMultiplier = value;
    }

    /**
     * Scales health and damage by the floor's difficulty, and speed by a quarter of it. Once:
     * a chamber does it as it spawns its enemies (before restoring a saved health); anything
     * else (summons) gets it as it starts.
     */
    applyDifficulty(difficulty = EnemyState.difficulty) {
        if (this.#scaled) return;
        this.#scaled = true;
        this.health *= difficulty;
        this.maxHealth = this.health;
        this.damageDealtMultiplier *= difficulty;
        this.#speedMultiplier *= 1 + (difficulty - 1) / 4;
    }

    start() {
        this.applyDifficulty();
    }

    /** Briefly true after a hit (the sprite blinks). */
    get flashing() {
        return this.#flash > 0;
    }

    get isDead() {
        return this.health <= 0;
    }

    // Returns the damage actually taken. `direction`: where the hit pushes it.
    takeDamage(amount, direction = null) {
        if (this.isDead || !(amount > 0)) return 0;
        amount *= this.damageTakenMultiplier;

        this.health = Math.max(0, this.health - amount);
        this.#hitFeedback(direction);
        console.log("Dano: " + amount);

        if (this.isDead) {
            console.log("INIMIGO MORTO");
            EnemyState.onKilled?.(this);
            if (this.loot === EnemyState.LOOT_BOSS) RunStats.bosses++;
            else RunStats.kills++;
            this.#tell("onKilled");
            this.gameObject.destroy();
        }

        return amount;
    }

    // After the controllers set their velocity (update), so the push isn't overwritten.
    lateUpdate() {
        const rb = this.gameObject.getComponent(Rigidbody);
        if (rb && this.#knockback.length() > 0) {
            rb.velocity = rb.velocity.add(this.#knockback);
            const left = this.#knockback.multiply(Math.exp(-KNOCKBACK_DECAY * Time.deltaTime));
            this.#knockback = left.length() < 5 ? Vector2.zero() : left;
        }

        if (this.#flash > 0) {
            this.#flash -= Time.deltaTime;
            if (this.#flash <= 0) this.#setFlash(false);
        }
    }

    // Lets the other components react (the sprite plays its hurt or leaves a corpse).
    #tell(message) {
        for (const list of this.gameObject.components.values()) {
            for (const component of list) if (component !== this) component[message]?.();
        }
    }

    #hitFeedback(direction) {
        if (!this.isDead) this.#tell("onHit");
        if (direction && direction.length() > 0 && this.knockbackScale > 0) {
            this.#knockback = direction.normalize().multiply(ENEMY_HIT_KNOCKBACK * this.knockbackScale);
        }
        this.#flash = FLASH_TIME;
        this.#setFlash(true);
    }

    #setFlash(on) {
        const renderer = this.gameObject?.getComponent(SolidRenderer);
        if (!renderer) return;
        if (on) {
            if (this.#color === null) this.#color = renderer.color;
            renderer.color = FLASH_COLOR;
        } else if (this.#color !== null) {
            // Unless the enemy changed its color meanwhile (a boss winding up).
            if (renderer.color === FLASH_COLOR) renderer.color = this.#color;
            this.#color = null;
        }
    }

    getDealtDamage(amount) {
        amount *= this.damageDealtMultiplier;
        return amount;
    }
}
