import GameObject from "../../../../engine/core/GameObject.js";
import Prefab from "../../../../engine/core/Prefab.js";
import Vector2 from "../../../../engine/math/Vector2.js";
import Collider from "../../../../engine/physics/Collider.js";
import Renderer from "../../../../engine/rendering/Renderer.js";
import SolidRenderer from "../../../../engine/rendering/SolidRenderer.js";
import SpriteRenderer from "../../../../engine/rendering/SpriteRenderer.js";
import EnemyState from "../../enemy/EnemyState.js";
import Interactable from "../../items/Interactable.js";
import { SheetSprite } from "../../items/SheetSprite.js";
import { RockSprite } from "./RockSprites.js";
import { instantiateCentered } from "../../items/Drops.js";
import DungeonManager from "../DungeonManager.js";
import { TILE_WIDTH } from "../../Config.js";

// Everything a chamber can place, as Prefabs. A chamber's spawns and onClear rewards give
// the Prefab itself as `type`:
//
//   import { Zombie, Heart } from "../spawns/Spawns.js";
//   spawns: [{ type: Zombie, x: 4, y: 2 }],
//   onClear: [{ action: "spawn", type: Heart, x: 7, y: 4 }],
//
// Any Prefab works, not only the ones below. When a chamber is entered, ChamberManager
// instantiates each spawn that wasn't used up in an earlier visit (an enemy killed, an item
// picked up), centered on its tile, and parents it to the chamber, so leaving the chamber
// removes it.
//
// A spawn's category decides how the chamber treats it: a Prefab with an EnemyState is an
// enemy (the doors stay shut while one lives), one with `spawnCategory = "obstacle"` blocks
// enemy navigation, anything else is an item.

export { Zombie } from "../../enemy/Zombie.js";
export { Skeleton } from "../../enemy/Skeleton.js";
export { Ogre } from "../../enemy/Ogre.js";
export { Ghost } from "../../enemy/bosses/Ghost.js";
export { SkeletonKing } from "../../enemy/bosses/SkeletonKing.js";

/** @typedef {"enemy" | "item" | "obstacle"} SpawnCategory */

/**
 * @typedef {object} SpawnDefinition
 * @property {string} name The Prefab's name, for messages.
 * @property {Prefab} prefab
 * @property {SpawnCategory} category
 * @property {(center: Vector2) => GameObject} create Instantiates it centered on `center`
 *     (world space). Destroying it marks the spawn as used up.
 */

export const SpawnCategory = Object.freeze({ ENEMY: "enemy", ITEM: "item", OBSTACLE: "obstacle" });

/** @type {WeakMap<Prefab, SpawnDefinition>} */
const definitions = new WeakMap();

/**
 * The spawn a chamber's `type` stands for, or null if it isn't a Prefab.
 * @param {unknown} type
 * @returns {SpawnDefinition | null}
 */
export function findSpawn(type) {
    if (!(type instanceof Prefab)) return null;
    if (!definitions.has(type)) {
        definitions.set(type, {
            name: type.name,
            prefab: type,
            category: categoryOf(type),
            create: center => instantiateCentered(type, center),
        });
    }
    return definitions.get(type);
}

function categoryOf(prefab) {
    if (prefab.getComponent(EnemyState)) return SpawnCategory.ENEMY;
    return prefab.spawnCategory ?? SpawnCategory.ITEM;
}

// ---- Items ----------------------------------------------------------------------------
// Pickups (hearts and keys, taken on touch), chests (opened with F; the locked one takes a
// key) and every item from the pool, by id: `{ type: ItemPrefabs.coffee, x: 7, y: 4 }`.

export { SheetSprite } from "../../items/SheetSprite.js";
export { HalfHeart, Heart, DoubleHeart, Key, CommonChest as Chest, LockedChest } from "../../items/Pickups.js";
export { ItemPrefabs, RandomItem } from "../../items/ItemPool.js";
// Weapons, taken with F (never dropped as loot).
export { GuitarPickup, DrumPickup, FlutePickup } from "../../weapons/WeaponPickups.js";

// Leads up to the next floor: a ladder rising into the dark, its shadow fading above it
// (assets/sprites/prop_ladder.png, 32 x 48 px), one tile wide. An exit chamber (kind "exit") needs one.
const LADDER_SPRITE = { path: "assets/sprites/prop_ladder.png", position: new Vector2(0, 0), size: new Vector2(32, 48) };

class StairsPrefab extends Prefab {
    constructor() {
        super("Stairs", SpriteRenderer, SheetSprite, Interactable);
        const { size } = LADDER_SPRITE;
        this.transform.scale.set(TILE_WIDTH, Math.round(TILE_WIDTH * size.y / size.x));
        this.getComponent(SpriteRenderer).imageSmoothing = false;
        Object.assign(this.getComponent(SheetSprite), LADDER_SPRITE);

        const interactable = this.getComponent(Interactable);
        interactable.displayName = "Subir";
        interactable.onInteract = () => DungeonManager.instance?.requestNextFloor();
    }
}

export const Stairs = new StairsPrefab();

// The end of the temple, behind the last boss: touching it ends the game. A statue chamber
// (kind "statue") needs one.
const STATUE_SPRITE = { path: "assets/sprites/prop_leviathan_statue.png", position: new Vector2(30, 11), size: new Vector2(88, 92) };
const STATUE_WIDTH = 2 * TILE_WIDTH;

class StatuePrefab extends Prefab {
    constructor() {
        super("Statue", SpriteRenderer, SheetSprite, Collider, Interactable);
        const { size } = STATUE_SPRITE;
        this.transform.scale.set(STATUE_WIDTH, Math.round(STATUE_WIDTH * size.y / size.x));
        this.getComponent(SpriteRenderer).imageSmoothing = false;
        Object.assign(this.getComponent(SheetSprite), {
            path: STATUE_SPRITE.path,
            position: STATUE_SPRITE.position,
            size: STATUE_SPRITE.size,
        });

        const interactable = this.getComponent(Interactable);
        interactable.displayName = "Tocar";
        interactable.onInteract = () => DungeonManager.instance?.endGame();
    }
}

export const Statue = new StatuePrefab();

// ---- Obstacles ------------------------------------------------------------------------

class PillarPrefab extends Prefab {
    spawnCategory = SpawnCategory.OBSTACLE;

    constructor() {
        super("Pillar", SpriteRenderer, RockSprite, Collider);
        this.transform.scale.set(TILE_WIDTH, TILE_WIDTH);
        this.getComponent(SpriteRenderer).imageSmoothing = false;
        this.getComponent(Collider).size.set(TILE_WIDTH - 4, TILE_WIDTH - 4);
    }
}

export const Pillar = new PillarPrefab();

class HalfWallRenderer extends Renderer {
    render(graphics) {
        const { scale } = this.gameObject.transform;
        graphics.fillRect(0, 0, scale.x, scale.y / 2, "#6E5A48");
    }
}

// The top half of its tile; `rotation` turns which half.
class HalfWallPrefab extends Prefab {
    spawnCategory = SpawnCategory.OBSTACLE;

    constructor() {
        super("Half Wall", HalfWallRenderer, Collider);
        this.transform.scale.set(TILE_WIDTH, TILE_WIDTH);
        const collider = this.getComponent(Collider);
        collider.size.set(TILE_WIDTH, TILE_WIDTH / 2);
        collider.offset.y = -TILE_WIDTH / 4;
    }
}

export const HalfWall = new HalfWallPrefab();

// ---- Developer --------------------------------------------------------------------------

class WhiteSquareRenderer extends Renderer {
    render(graphics) {
        const { scale } = this.gameObject.transform;
        graphics.fillRect(0, 0, scale.x, scale.y, "#f4f1ea");
        graphics.strokeRect(0, 0, scale.x, scale.y, "#c9c3b4", 2);
    }
}

// A white square on the floor, 12 x 6 tiles, to lay things out on (the developer workshop).
// Only drawn: it collides with nothing and enemies walk over it.
class WhiteSquarePrefab extends Prefab {
    constructor() {
        super("White Square", WhiteSquareRenderer);
        this.transform.scale.set(12 * TILE_WIDTH, 6 * TILE_WIDTH);
        // Above the room's floor, under the shadows.
        this.getComponent(WhiteSquareRenderer).sortingLayer = -2;
    }
}

export const WhiteSquare = new WhiteSquarePrefab();
