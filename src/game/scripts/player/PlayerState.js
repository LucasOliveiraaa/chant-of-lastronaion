import Component from "../../../engine/core/Component.js";
import Time from "../../../engine/core/Time.js";
import Vector2 from "../../../engine/math/Vector2.js";
import {
    PLAYER_HIT_INVULNERABILITY,
    PLAYER_HIT_KNOCKBACK,
    PLAYER_ROOM_ENTRY_INVULNERABILITY,
    STATS,
    DEV_DUNGEON,
} from "../Config.js";

const BASE_MAX_HEALTH = 3;
// How fast a hit's knockback fades (per second).
const KNOCKBACK_DECAY = 9;

export default class PlayerState extends Component {
    // ---- Health ----------------------------------------------------------

    health = BASE_MAX_HEALTH;
    maxHealth = BASE_MAX_HEALTH;

    // Seconds of invulnerability after taking damage.
    damageCooldown = PLAYER_HIT_INVULNERABILITY;
    damageCooldownRemaining = 0;

    // ---- Combat modifiers --------------------------------------------------
    // Plain fields so they can change at any time; read them through the getters below,
    // which ignore invalid values.

    // Scales the current weapon's range.
    rangeMultiplier = 1;
    // Scales the damage the player inflicts.
    damageDealtMultiplier = 1;
    // Scales the damage the player receives.
    damageTakenMultiplier = 1;
    // Scales the player's walking speed.
    speedMultiplier = 1;

    // ---- Stats and inventory -------------------------------------------------
    // The multipliers above and `luck` come from the held items: recomputeStats() adds the
    // items' stat points to each stat's base, caps them at its max and converts them with its
    // toValue (STATS in Config.js). `statPoints` keeps the points (speed, attack =
    // damageDealtMultiplier, range, luck, damageTaken), which the HUD shows.
    statPoints = Object.fromEntries(Object.entries(STATS).map(([stat, { base }]) => [stat, base]));

    // Raises every drop's luck roll (items/Luck.js), 0 to 10.
    luck = 0;
    keys = 0;
    /** Held items (item definitions from items/ItemPool.js), in pickup order. @type {object[]} */
    items = [];
    // How many held items have each flag (luckyFoot, luckyToe, magnet, compass).
    luckyFoot = 0;
    luckyToe = 0;
    magnet = 0;
    compass = 0;

    // ---- Exploration -------------------------------------------------------

    currentChamber = null;
    visitedChambers = new Set();
    discoveredChambers = new Set();

    // ---- Control -------------------------------------------------------------
    // While true the player can't move, attack or interact (set during room transitions).
    controlsLocked = false;

    get isDead() {
        return this.health <= 0;
    }

    /** Whether a heart would heal anything. */
    get canHeal() {
        return !this.isDead && this.health < this.maxHealth;
    }

    get isInvulnerable() {
        return this.damageCooldownRemaining > 0;
    }

    awake() {
        // Fresh per player: instantiate shares a prefab's arrays and sets with its copies.
        this.items = [];
        this.visitedChambers = new Set();
        this.discoveredChambers = new Set();
    }

    // Pushed away by the last hit; fades out quickly (PlayerMovement adds it to the walk).
    knockbackVelocity = Vector2.zero();

    update() {
        if (this.damageCooldownRemaining > 0) {
            this.damageCooldownRemaining = Math.max(0, this.damageCooldownRemaining - Time.deltaTime);
        }
        if (this.knockbackVelocity.length() > 0) {
            const left = this.knockbackVelocity.multiply(Math.exp(-KNOCKBACK_DECAY * Time.deltaTime));
            this.knockbackVelocity = left.length() < 5 ? Vector2.zero() : left;
        }
    }

    // ---- Health ----------------------------------------------------------

    /** Back to a fresh start: base health and stats, no items or keys, controls free. */
    reset() {
        this.maxHealth = BASE_MAX_HEALTH;
        this.health = this.maxHealth;
        this.damageCooldownRemaining = 0;
        this.knockbackVelocity = Vector2.zero();
        this.controlsLocked = false;
        this.keys = 0;
        this.items = [];
        this.recomputeStats();
    }

    /** Loses health even while invulnerable (an item's price, not a hit). */
    loseHealth(amount) {
        if (this.isDead || !(amount > 0)) return;
        this.health = Math.max(this.#lowestHealth, this.health - amount);
    }

    // In the developer dungeon the player can't die: health stops at half a heart.
    get #lowestHealth() {
        return DEV_DUNGEON ? Math.min(0.5, this.maxHealth) : 0;
    }

    // ---- Stats and inventory -------------------------------------------------

    /** Holds an item: its stats and flags count from now on. */
    addItem(item) {
        this.items.push(item);
        this.recomputeStats();
    }

    /** Swaps the held items for others (the Demonic Dice). */
    replaceItems(items) {
        this.items = [...items];
        this.recomputeStats();
    }

    recomputeStats() {
        const points = Object.fromEntries(Object.entries(STATS).map(([stat, { base }]) => [stat, base]));
        const flags = { luckyFoot: 0, luckyToe: 0, magnet: 0, compass: 0 };
        for (const item of this.items) {
            for (const [stat, value] of Object.entries(item.stats ?? {})) {
                if (stat in points) points[stat] += value;
            }
            for (const flag of item.flags ?? []) flags[flag] = (flags[flag] ?? 0) + 1;
        }
        for (const stat in points) points[stat] = Math.min(STATS[stat].max, points[stat]);
        this.statPoints = points;

        this.speedMultiplier = STATS.speed.toValue(points.speed);
        this.damageDealtMultiplier = STATS.attack.toValue(points.attack);
        this.rangeMultiplier = STATS.range.toValue(points.range);
        this.damageTakenMultiplier = STATS.damageTaken.toValue(points.damageTaken);
        this.luck = STATS.luck.toValue(points.luck);
        Object.assign(this, flags);
    }

    heal(amount) {
        if (this.isDead || !(amount > 0)) return;
        this.health = Math.min(this.health + amount, this.maxHealth);
    }

    // incomingDamage is the raw damage; damageTakenMultiplier is applied here, once.
    // `from` (world position of what hit) throws the player away from it.
    // Returns the damage actually taken (0 while invulnerable or dead).
    takeDamage(incomingDamage, from = null) {
        if (this.isDead || this.isInvulnerable) return 0;

        const damage = this.getDamageTaken(incomingDamage);
        if (!(damage > 0)) return 0;

        this.health = Math.max(this.#lowestHealth, this.health - damage);
        this.damageCooldownRemaining = this.damageCooldown;
        if (from && this.gameObject) {
            const away = this.gameObject.transform.worldCenter.subtract(from);
            if (away.length() > 0) this.knockbackVelocity = away.normalize().multiply(PLAYER_HIT_KNOCKBACK);
        }

        console.log("Dano: " + damage);
        if (this.isDead) {
            console.log("VOCÊ MORREU");
        }

        return damage;
    }

    // ---- Combat modifiers --------------------------------------------------

    // EffectiveRange = WeaponBaseRange × rangeMultiplier
    getEffectiveRange(baseRange) {
        return baseRange * validMultiplier(this.rangeMultiplier, "rangeMultiplier");
    }

    // DamageDealt = WeaponBaseDamage × damageDealtMultiplier
    getDamageDealt(baseDamage) {
        return baseDamage * validMultiplier(this.damageDealtMultiplier, "damageDealtMultiplier");
    }

    // DamageReceived = IncomingDamage × damageTakenMultiplier
    getDamageTaken(incomingDamage) {
        return incomingDamage * validMultiplier(this.damageTakenMultiplier, "damageTakenMultiplier");
    }

    // ---- Exploration -------------------------------------------------------

    resetExploration() {
        this.visitedChambers.clear();
        this.discoveredChambers.clear();
        this.currentChamber = null;
    }

    enterChamber(chamber) {
        this.currentChamber = chamber;
        if (!chamber) return;

        this.damageCooldownRemaining = Math.max(
            this.damageCooldownRemaining,
            PLAYER_ROOM_ENTRY_INVULNERABILITY,
        );
        this.visitedChambers.add(chamber.instance);
        this.discoveredChambers.delete(chamber.instance);
    }
}

const warnedMultipliers = new Set();

// A multiplier must be a finite number >= 0; anything else counts as 1 (warned once).
function validMultiplier(value, name) {
    if (Number.isFinite(value) && value >= 0) return value;

    if (!warnedMultipliers.has(name)) {
        warnedMultipliers.add(name);
        console.warn(`PlayerState.${name} must be a finite number >= 0 (got ${value}); using 1.`);
    }
    return 1;
}
