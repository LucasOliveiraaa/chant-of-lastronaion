import Component from "../../../engine/core/Component.js";
import Time from "../../../engine/core/Time.js";

const BASE_MAX_HEALTH = 3;
// What the stats start at; held items add to them (see recomputeStats).
const BASE_STATS = Object.freeze({ speed: 1, attack: 1, range: 1, luck: 0, damageTaken: 1 });
// Speed can't make the player crawl or fly.
const MIN_SPEED = 0.4;
const MAX_SPEED = 2;

export default class PlayerState extends Component {
    // ---- Health ----------------------------------------------------------

    health = BASE_MAX_HEALTH;
    maxHealth = BASE_MAX_HEALTH;

    // Seconds of invulnerability after taking damage.
    damageCooldown = 1;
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
    // items' stats to BASE_STATS (speed, attack = damageDealtMultiplier, range, luck,
    // damageTaken).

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

    update() {
        if (this.damageCooldownRemaining > 0) {
            this.damageCooldownRemaining = Math.max(0, this.damageCooldownRemaining - Time.deltaTime);
        }
    }

    // ---- Health ----------------------------------------------------------

    /** Back to a fresh start: base health and stats, no items or keys, controls free. */
    reset() {
        this.maxHealth = BASE_MAX_HEALTH;
        this.health = this.maxHealth;
        this.damageCooldownRemaining = 0;
        this.controlsLocked = false;
        this.keys = 0;
        this.items = [];
        this.recomputeStats();
    }

    /** Loses health even while invulnerable (an item's price, not a hit). */
    loseHealth(amount) {
        if (this.isDead || !(amount > 0)) return;
        this.health = Math.max(0, this.health - amount);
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
        const total = { ...BASE_STATS };
        const flags = { luckyFoot: 0, luckyToe: 0, magnet: 0, compass: 0 };
        for (const item of this.items) {
            for (const [stat, value] of Object.entries(item.stats ?? {})) total[stat] += value;
            for (const flag of item.flags ?? []) flags[flag] = (flags[flag] ?? 0) + 1;
        }

        this.speedMultiplier = Math.min(MAX_SPEED, Math.max(MIN_SPEED, total.speed));
        this.damageDealtMultiplier = Math.max(0.1, total.attack);
        this.rangeMultiplier = Math.max(0.25, total.range);
        this.damageTakenMultiplier = Math.max(0, total.damageTaken);
        this.luck = total.luck;
        Object.assign(this, flags);
    }

    heal(amount) {
        if (this.isDead || !(amount > 0)) return;
        this.health = Math.min(this.health + amount, this.maxHealth);
    }

    // incomingDamage is the raw damage; damageTakenMultiplier is applied here, once.
    // Returns the damage actually taken (0 while invulnerable or dead).
    takeDamage(incomingDamage) {
        if (this.isDead || this.isInvulnerable) return 0;

        const damage = this.getDamageTaken(incomingDamage);
        if (!(damage > 0)) return 0;

        this.health = Math.max(0, this.health - damage);
        this.damageCooldownRemaining = this.damageCooldown;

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
