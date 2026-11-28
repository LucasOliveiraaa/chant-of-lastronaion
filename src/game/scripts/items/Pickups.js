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

// The floor's pickups (hearts and keys, taken on touch) and chests (opened with F).

// Sprite pixels to world pixels.
const PIXEL_SCALE = 1.5;

/** A prefab drawn from a whole image of `width` x `height` sprite pixels. */
function useSprite(prefab, path, width, height) {
    prefab.transform.scale.set(Math.round(width * PIXEL_SCALE), Math.round(height * PIXEL_SCALE));
    prefab.getComponent(SpriteRenderer).imageSmoothing = false;
    Object.assign(prefab.getComponent(SheetSprite), {
        path,
        position: Vector2.zero(),
        size: new Vector2(width, height),
    });
}

// ---- Hearts ----------------------------------------------------------------------------

// Taken only while it heals something: at full health it stays, and the player pushes it.
// Healing stops at the max, so a double heart with less than two hearts missing just fills up.
class HeartPickupPrefab extends Prefab {
    constructor(name, sprite, heal) {
        super(name, SpriteRenderer, SheetSprite, Rigidbody, Collider, Pickup);
        this.tag = "pickup";
        useSprite(this, ...sprite);
        ItemBody.setup(this, { mass: 0.5 });

        const pickup = this.getComponent(Pickup);
        pickup.canCollectWith = (_, playerState) => playerState.canHeal;
        pickup.onCollect = (_, playerState) => playerState.heal(heal);
    }
}

export const HalfHeart = new HeartPickupPrefab("Half Heart", ["assets/sprites/half_heart.png", 16, 14], 0.5);
export const Heart = new HeartPickupPrefab("Heart", ["assets/sprites/heart.png", 16, 13], 1);
export const DoubleHeart = new HeartPickupPrefab("Double Heart", ["assets/sprites/double_heart.png", 24, 14], 2);

// ---- Keys ------------------------------------------------------------------------------

// Opens a locked door or a locked chest.
class KeyPrefab extends Prefab {
    constructor() {
        super("Key", SpriteRenderer, SheetSprite, Rigidbody, Collider, Pickup);
        this.tag = "pickup";
        useSprite(this, "assets/sprites/key.png", 14, 20);
        ItemBody.setup(this, { mass: 0.4, radius: 10 });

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
    constructor(name, path, locked) {
        super(name, SpriteRenderer, SheetSprite, Rigidbody, Collider, Interactable, Chest);
        useSprite(this, path, 30, 23);
        // Heavy: it budges, but doesn't fly off.
        ItemBody.setup(this, { mass: 3, radius: 16 });

        this.getComponent(Chest).locked = locked;
        const interactable = this.getComponent(Interactable);
        interactable.type = Interactable.RANGED;
        interactable.displayName = "Abrir baú";
        interactable.onInteract = (it, player) => it.gameObject.getComponent(Chest)?.open(player);
    }
}

export const CommonChest = new ChestPrefab("Chest", "assets/sprites/chest.png", false);
export const LockedChest = new ChestPrefab("Locked Chest", "assets/sprites/locked_chest.png", true);
