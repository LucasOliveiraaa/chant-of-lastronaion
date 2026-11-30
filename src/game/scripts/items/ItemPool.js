import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Prefab from "../../../engine/core/Prefab.js";
import Collider from "../../../engine/physics/Collider.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import SpriteRenderer from "../../../engine/rendering/SpriteRenderer.js";
import DungeonManager from "../dungeon/DungeonManager.js";
import PlayerState from "../player/PlayerState.js";
import { ITEM_RARITY_LUCK, ITEM_SCALES, MAX_HEART_CONTAINERS } from "../Config.js";
import Interactable from "./Interactable.js";
import ItemBody from "./ItemBody.js";
import Pickup from "./Pickup.js";
import { SheetSprite, itemSpriteRect } from "./SheetSprite.js";
import { dropPrefab } from "./Drops.js";
import { luckRoll } from "./Luck.js";
import { slowEnemies } from "./Slowdown.js";
import { announce } from "../gui/Notices.js";
import { RunStats } from "../RunStats.js";

// Every item (items/sprites.txt). An item is taken by walking into it, except demonic items:
// those are taken with F in their range, and the player pushes them around until then.
//
// A held item stays in the inventory (shown on the right of the screen): its `stats` are whole
// points added to the player's (speed, attack, range, luck, damageTaken; STATS in Config.js,
// PlayerState.recomputeStats) and its `flags` turn on what other code checks (luckyFoot, luckyToe, magnet, compass). An item that
// isn't held only does its `onPickup` and is gone.
//
// rarity: how lucky a roll must be for the item to drop (ITEM_RARITY_LUCK in Config.js).

export const RARITY = Object.freeze({
    COMMON: "common",
    UNCOMMON: "uncommon",
    RARE: "rare",
    DEMONIC: "demonic",
});

/**
 * @typedef {object} ItemContext
 * @property {import("../player/PlayerState.js").default} playerState
 * @property {import("../../../engine/core/GameObject.js").default | null} player
 * @property {import("../../../engine/math/Vector2.js").default} position Where it was taken, world space.
 */
/**
 * @typedef {object} Item
 * @property {string} id
 * @property {string} name Shown to the player.
 * @property {string} description What it does, shown under the name when taken.
 * @property {number} index Cell in the item sheet.
 * @property {string} rarity
 * @property {boolean} held
 * @property {boolean} demonic
 * @property {Partial<Record<"speed" | "attack" | "range" | "luck" | "damageTaken", number>>} [stats]
 * @property {string[]} [flags]
 * @property {(context: ItemContext) => void} [onPickup]
 * @property {Prefab} prefab
 */

const ALL_STATS = n => ({ speed: n, attack: n, range: n, luck: n });

/** @type {Omit<Item, "prefab" | "held" | "demonic">[] & object[]} */
const DEFINITIONS = [
    { id: "luckyFoot", name: "Pé da Sorte", description: "Sorte +1",
        index: 44, rarity: RARITY.COMMON, held: true,
        stats: { luck: 1 }, flags: ["luckyFoot"] },
    { id: "luckyToe", name: "Dedo da Sorte", description: "Sorte +1, baús dão mais",
        index: 462, rarity: RARITY.UNCOMMON, held: true,
        // The flag also adds one thing to every chest.
        stats: { luck: 1 }, flags: ["luckyToe"] },
    { id: "moreHealth", name: "Mais Vida", description: "+1 coração",
        index: 271, rarity: RARITY.RARE, held: true,
        onPickup: ({ playerState }) => {
            // Up to MAX_HEART_CONTAINERS; past it, it only heals.
            playerState.maxHealth = Math.min(MAX_HEART_CONTAINERS, playerState.maxHealth + 1);
            playerState.heal(1);
        } },
    { id: "compass", name: "Bússola", description: "Revela o mapa de cada andar",
        index: 20, rarity: RARITY.UNCOMMON, held: true,
        // The minimap shows every room, on this floor and the next.
        flags: ["compass"] },
    { id: "coffee", name: "Café", description: "Velocidade +1",
        index: 65, rarity: RARITY.COMMON, held: true,
        stats: { speed: 1 } },
    { id: "hourglass", name: "Ampulheta", description: "Os inimigos desaceleram",
        index: 62, rarity: RARITY.UNCOMMON, held: false,
        onPickup: () => slowEnemies(10) },
    { id: "magnet", name: "Ímã", description: "Atrai os coletáveis",
        index: 51, rarity: RARITY.COMMON, held: true,
        // Pickups the player can take slide toward them (items/ItemBody.js).
        flags: ["magnet"] },
    { id: "dogfood", name: "Ração", description: "Ataque +2",
        index: 23, rarity: RARITY.RARE, held: true,
        stats: { attack: 2 } },
    { id: "demonicDice", name: "Dado Demoníaco", description: "Re-rola todos os itens que você tem",
        index: 162, rarity: RARITY.DEMONIC, held: false,
        onPickup: context => rerollHeldItems(context) },
    { id: "chalice", name: "Cálice", description: "Todos os atributos +1",
        index: 180, rarity: RARITY.RARE, held: true,
        stats: ALL_STATS(1) },
    { id: "luckyBlock", name: "Bloco da Sorte", description: "Um item surpresa",
        index: 409, rarity: RARITY.UNCOMMON, held: false,
        onPickup: ({ playerState, position }) => {
            const item = rollItem(playerState, { exclude: ["luckyBlock"] });
            if (item) dropPrefab(item.prefab, position);
        } },
    { id: "diceOfOnes", name: "Dado de Uns", description: "Não faz nada",
        index: 471, rarity: RARITY.COMMON, held: true },
    { id: "razorBlade", name: "Lâmina", description: "Ataque +1, ao preço de sangue",
        index: 182, rarity: RARITY.UNCOMMON, held: true,
        stats: { attack: 1 },
        onPickup: ({ playerState }) => playerState.loseHealth(0.5) },
    { id: "devilDeal", name: "Pacto com Luiznaion", description: "Tudo +2, resta um só coração",
        index: 226, rarity: RARITY.DEMONIC, held: true,
        stats: ALL_STATS(2),
        onPickup: ({ playerState }) => {
            playerState.maxHealth = 1;
            playerState.health = Math.min(playerState.health, 1);
        } },
    { id: "target", name: "Alvo", description: "Alcance +2, velocidade -1",
        index: 368, rarity: RARITY.UNCOMMON, held: true,
        stats: { range: 2, speed: -1 } },
    { id: "saculHeart", name: "Coração de Sacul", description: "Ataque +1, dano recebido +1",
        index: 114, rarity: RARITY.DEMONIC, held: true,
        stats: { attack: 1, damageTaken: 1 } },
    { id: "voidHole", name: "Buraco do Vazio", description: "Leva a uma sala qualquer",
        index: 507, rarity: RARITY.DEMONIC, held: false,
        // To a random standard room the player can reach without keys.
        onPickup: () => DungeonManager.instance?.teleportToRandomRoom() },
];

class ItemPrefab extends Prefab {
    /** @param {Item} item */
    constructor(item) {
        super(`Item (${item.name})`, SpriteRenderer, SheetSprite, Rigidbody, Collider, Pickup,
            ...(item.demonic ? [Interactable] : []));
        this.tag = "item";

        const { path, position, size } = itemSpriteRect(item.index);
        // Config.js ITEM_SCALES: 1 is the sheet's 32 px cell.
        const scale = Number.isFinite(ITEM_SCALES[item.id]) && ITEM_SCALES[item.id] > 0 ? ITEM_SCALES[item.id] : 1;
        this.transform.scale.set(Math.round(size.x * scale), Math.round(size.y * scale));
        this.getComponent(SpriteRenderer).imageSmoothing = false;
        Object.assign(this.getComponent(SheetSprite), { path, position, size });
        // The art fills about two thirds of its cell.
        ItemBody.setup(this, { mass: 0.6, radius: Math.round(size.x * scale * 0.35) });

        const pickup = this.getComponent(Pickup);
        pickup.item = item;
        pickup.contact = !item.demonic;
        pickup.onCollect = (it, playerState, player) =>
            obtainItem(it.item, { playerState, player, position: it.gameObject.transform.worldCenter });

        if (item.demonic) {
            const interactable = this.getComponent(Interactable);
            interactable.type = Interactable.RANGED;
            interactable.displayName = item.name;
            interactable.onInteract = (it, player) => it.gameObject.getComponent(Pickup)?.collect(player);
        }
    }
}

// A class, not a plain object: instantiate deep-copies plain objects it finds in fields, and
// an item must stay the same object everywhere (the inventory compares them).
class ItemDefinition {
    constructor(definition) {
        Object.assign(this, { stats: {}, flags: [], ...definition });
        this.demonic = this.rarity === RARITY.DEMONIC;
        this.prefab = new ItemPrefab(this);
        Object.freeze(this);
    }
}

/** @type {Item[]} */
export const ITEMS = DEFINITIONS.map(definition => new ItemDefinition(definition));

/** Each item's prefab by id, for chambers: `{ type: ItemPrefabs.coffee, x: 7, y: 4 }`. */
export const ItemPrefabs = Object.freeze(Object.fromEntries(ITEMS.map(item => [item.id, item.prefab])));

export function findItem(id) {
    return ITEMS.find(item => item.id === id) ?? null;
}

const DEMONIC_COLOR = "#e0705f";

/** Takes an item: held ones go to the inventory, then its pickup effect runs. */
export function obtainItem(item, context) {
    announce(item.name, item.description, item.demonic ? DEMONIC_COLOR : undefined);
    RunStats.items++;
    if (item.held) context.playerState.addItem(item);
    item.onPickup?.(context);
}

// Items already rolled this journey: rolls prefer the others.
const seen = new Set();

/** Forgets what was rolled (a new journey). */
export function resetItemPool() {
    seen.clear();
}

/**
 * An item from the pool. A luck roll (items/Luck.js) picks the rarest tier it reaches, then a
 * random item of that tier, preferring items not rolled yet this journey and not held. When
 * the tier has none, the next commoner one is tried, then any tier.
 * @param {import("../player/PlayerState.js").default | null} playerState
 * @param {{ exclude?: string[], heldOnly?: boolean, bonus?: number }} [options] exclude: item ids
 *     never picked; bonus: added to the rarity roll.
 * @returns {Item | null}
 */
export function rollItem(playerState, { exclude = [], heldOnly = false, bonus = 0 } = {}) {
    const roll = luckRoll(playerState, bonus);
    // Rarest first.
    const tiers = Object.entries(ITEM_RARITY_LUCK).sort((a, b) => b[1] - a[1]).map(([rarity]) => rarity);
    const reached = Math.max(0, tiers.findIndex(rarity => roll >= ITEM_RARITY_LUCK[rarity]));

    const usable = ITEMS.filter(item => !exclude.includes(item.id) && (!heldOnly || item.held));
    const held = new Set(playerState?.items ?? []);
    const fresh = usable.filter(item => !seen.has(item.id) && !held.has(item));

    for (const pool of [fresh, usable]) {
        for (const rarity of [...tiers.slice(reached), ...tiers.slice(0, reached).reverse()]) {
            const candidates = pool.filter(item => item.rarity === rarity);
            if (candidates.length === 0) continue;
            const item = candidates[Math.floor(Math.random() * candidates.length)];
            seen.add(item.id);
            return item;
        }
    }
    return null;
}

// The Demonic Dice: every held item becomes another held item, which takes effect as if just
// picked up. What the old ones did once (a heart container) stays.
function rerollHeldItems(context) {
    const { playerState } = context;
    const rerolled = playerState.items.map(old => rollItem(playerState, { heldOnly: true, exclude: [old.id] }) ?? old);
    const changed = rerolled.filter((item, index) => item !== playerState.items[index]);
    playerState.replaceItems(rerolled);
    for (const item of changed) item.onPickup?.(context);
}

// A chamber spawn that becomes an item from the pool the first time its room is entered
// (a luck roll, like any drop). The item then belongs to the room, so it stays the same.
export class RandomItemRoll extends Component {
    start() {
        const center = this.gameObject.transform.worldCenter;
        const playerState = GameObject.findWithTag("player")?.getComponent(PlayerState) ?? null;
        const item = rollItem(playerState);
        if (item) dropPrefab(item.prefab, center, { pop: false });
        this.gameObject.destroy();
    }
}

class RandomItemPrefab extends Prefab {
    constructor() {
        super("Random Item", RandomItemRoll);
        this.transform.scale.set(32, 32);
    }
}

export const RandomItem = new RandomItemPrefab();
