import Component from "../../../engine/core/Component.js";

export default class EnemyState extends Component {
    static LOOT_ENEMY = "enemy";
    static LOOT_BOSS = "boss";
    static LOOT_NONE = "none";

    /** Scales every enemy's speed and their projectiles' (the Hourglass sets it below 1). */
    static slowFactor = 1;
    /** (enemy) => void, called when an enemy is killed (not when its chamber unloads). Set by items/Loot.js. */
    static onKilled = null;

    health = 3;

    #speedMultiplier = 1;
    damageTakenMultiplier = 1;
    damageDealtMultiplier = 1;

    /** What it drops when killed: LOOT_ENEMY (a luck roll), LOOT_BOSS (an item) or LOOT_NONE. */
    loot = EnemyState.LOOT_ENEMY;

    /** Its own multiplier times the global slowFactor. */
    get speedMultiplier() {
        return this.#speedMultiplier * EnemyState.slowFactor;
    }

    set speedMultiplier(value) {
        this.#speedMultiplier = value;
    }

    get isDead() {
        return this.health <= 0;
    }

    // Returns the damage actually taken.
    takeDamage(amount) {
        if (this.isDead || !(amount > 0)) return 0;
        amount *= this.damageTakenMultiplier;

        this.health = Math.max(0, this.health - amount);
        console.log("Dano: " + amount);

        if (this.isDead) {
            console.log("INIMIGO MORTO");
            EnemyState.onKilled?.(this);
            this.gameObject.destroy();
        }

        return amount;
    }

    getDealtDamage(amount) {
        amount *= this.damageDealtMultiplier;
        return amount;
    }
}
