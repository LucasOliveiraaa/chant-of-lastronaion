import Component from "../../../engine/core/Component.js";
import Prefab from "../../../engine/core/Prefab.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Collider from "../../../engine/physics/Collider.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import SpriteRenderer from "../../../engine/rendering/SpriteRenderer.js";
import PlayerState from "../player/PlayerState.js";
import Interactable from "./Interactable.js";
import ItemBody from "./ItemBody.js";
import Pickup from "./Pickup.js";
import { SheetSprite } from "./SheetSprite.js";
import { openChest } from "./Loot.js";
import { ITEM_SCALES } from "../Config.js";

// The floor's pickups (hearts and keys, taken on touch) and chests (opened with F).

/** World pixels per sprite pixel for the thing named `key` in Config.js ITEM_SCALES. */
export function itemScale(key) {
    const scale = ITEM_SCALES[key];
    return Number.isFinite(scale) && scale > 0 ? scale : 1;
}

/**
 * A prefab drawn from the `width` x `height` rect at (x, y) of an image (the whole image by
 * default), scaled by ITEM_SCALES[key].
 */
function useSprite(prefab, key, path, width, height, x = 0, y = 0) {
    const scale = itemScale(key);
    prefab.transform.scale.set(Math.round(width * scale), Math.round(height * scale));
    prefab.getComponent(SpriteRenderer).imageSmoothing = false;
    Object.assign(prefab.getComponent(SheetSprite), {
        path,
        position: new Vector2(x, y),
        size: new Vector2(width, height),
    });
}

// ---- Hearts ----------------------------------------------------------------------------

// Taken only while it heals something: at full health it stays, and the player pushes it.
// Healing stops at the max, so a double heart with less than two hearts missing just fills up.
class HeartPickupPrefab extends Prefab {
    constructor(name, key, sprite, heal) {
        super(name, SpriteRenderer, SheetSprite, Rigidbody, Collider, Pickup);
        this.tag = "pickup";
        useSprite(this, key, ...sprite);
        ItemBody.setup(this, { mass: 0.5 });

        const pickup = this.getComponent(Pickup);
        // Shown as a heart on the map (gui/MapIcons.js).
        pickup.mapIcon = "heart";
        pickup.canCollectWith = (_, playerState) => playerState.canHeal;
        pickup.onCollect = (_, playerState) => playerState.heal(heal);
    }
}

// pickup_hearts.png: 3 columns and 6 rows of 32 px cells, counted row by row; the full heart
// is cell 0, the half heart cell 1 and the double heart cell 8. Each rect is cropped to the
// heart inside its cell.
const HEART_SHEET = "assets/sprites/pickup_hearts.png";
const HEART_CELL = 32;
const HEART_COLUMNS = 3;

/** The sprite args for the `width` x `height` heart at (x, y) inside cell `index`. */
function heartSprite(index, x, y, width, height) {
    const cellX = (index % HEART_COLUMNS) * HEART_CELL;
    const cellY = Math.floor(index / HEART_COLUMNS) * HEART_CELL;
    return [HEART_SHEET, width, height, cellX + x, cellY + y];
}

export const HalfHeart = new HeartPickupPrefab("Half Heart", "halfHeart", heartSprite(1, 7, 8, 16, 14), 0.5);
export const Heart = new HeartPickupPrefab("Heart", "heart", heartSprite(0, 7, 9, 16, 13), 1);
export const DoubleHeart = new HeartPickupPrefab("Double Heart", "doubleHeart", heartSprite(8, 4, 8, 24, 14), 2);

// ---- Keys ------------------------------------------------------------------------------

// Opens a locked door or a locked chest.
class KeyPrefab extends Prefab {
    constructor() {
        super("Key", SpriteRenderer, SheetSprite, Rigidbody, Collider, Pickup);
        this.tag = "pickup";
        useSprite(this, "key", "assets/sprites/pickup_key.png", 14, 20);
        ItemBody.setup(this, { mass: 0.4, radius: Math.min(this.transform.scale.x, this.transform.scale.y) / 2 });

        this.getComponent(Pickup).onCollect = (_, playerState) => { playerState.keys++; };
    }
}

export const Key = new KeyPrefab();

// ---- Chests ----------------------------------------------------------------------------

// Opened with F, it bursts into 1 to 3 things (more with the Lucky Toe; items/Loot.js). A
// locked chest takes a key, and holds items more often.
export class Chest extends Component {
    locked = false;

    get playerState() {
        return this.gameObject.getComponent(Interactable)?.player?.getComponent(PlayerState) ?? null;
    }

    update() {
        const interactable = this.gameObject.getComponent(Interactable);
        if (!interactable) return;
        if (!this.locked) interactable.displayName = "Abrir baú";
        else interactable.displayName = (this.playerState?.keys ?? 0) > 0 ? "Abrir baú (1 chave)" : "Baú trancado (sem chave)";
    }

    /** Opens it, if it isn't locked or the player has a key. Returns whether it opened. */
    open(player) {
        if (this.isDestroyed) return false;
        const playerState = player?.getComponent(PlayerState) ?? null;
        if (this.locked) {
            if (!playerState || playerState.keys < 1) return false;
            playerState.keys--;
        }

        openChest(this.gameObject.transform.worldCenter, this.locked, playerState);
        this.gameObject.destroy();
        return true;
    }
}

class ChestPrefab extends Prefab {
    constructor(name, key, path, locked) {
        super(name, SpriteRenderer, SheetSprite, Rigidbody, Collider, Interactable, Chest);
        useSprite(this, key, path, 30, 23);
        // Heavy: it budges, but doesn't fly off.
        ItemBody.setup(this, { mass: 3, radius: Math.round(this.transform.scale.y * 0.45) });

        this.getComponent(Chest).locked = locked;
        const interactable = this.getComponent(Interactable);
        interactable.type = Interactable.RANGED;
        interactable.displayName = "Abrir baú";
        interactable.onInteract = (it, player) => it.gameObject.getComponent(Chest)?.open(player);
    }
}

export const CommonChest = new ChestPrefab("Chest", "chest", "assets/sprites/pickup_chest.png", false);
export const LockedChest = new ChestPrefab("Locked Chest", "lockedChest", "assets/sprites/pickup_chest_locked.png", true);
