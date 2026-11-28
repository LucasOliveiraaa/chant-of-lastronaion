import Component from "../../../../engine/core/Component.js";
import GameObject from "../../../../engine/core/GameObject.js";
import Prefab from "../../../../engine/core/Prefab.js";
import Vector2 from "../../../../engine/math/Vector2.js";
import Collider from "../../../../engine/physics/Collider.js";
import Renderer from "../../../../engine/rendering/Renderer.js";
import SolidRenderer from "../../../../engine/rendering/SolidRenderer.js";
import SpriteRenderer from "../../../../engine/rendering/SpriteRenderer.js";
import Sprites from "../../../../engine/assets/Sprites.js";
import EnemyState from "../../enemy/EnemyState.js";
import Interactable from "../../items/Interactable.js";
import { HeartPrefab } from "../../items/Heart.js";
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

// Instantiates the prefab so the middle of its rect lands on `center`.
function instantiateCentered(prefab, center) {
    const { scale } = prefab.transform;
    return GameObject.instantiate(prefab, new Vector2(center.x - scale.x / 2, center.y - scale.y / 2), 0);
}

// ---- Sprites --------------------------------------------------------------------------

// Sets the SpriteRenderer's sprite from a rect of a sprite sheet once the sheet is loaded.
// Sheets and sprites load once, however many objects use them.
export class SheetSprite extends Component {
    path = "";
    // Rect in the sheet, in sprite pixels.
    position = Vector2.zero();
    size = Vector2.zero();

    static #loads = new Map();

    start() {
        const key = `${this.path}@${this.position.x},${this.position.y},${this.size.x},${this.size.y}`;
        if (!SheetSprite.#loads.has(key)) {
            SheetSprite.#loads.set(key, (async () => {
                const sprites = Sprites.getInstance();
                const sheet = await sprites.loadSpriteSheet(this.path, this.path);
                return sprites.defineSprite(sheet, this.position, this.size, key);
            })());
        }

        const renderer = this.gameObject.getComponent(SpriteRenderer);
        SheetSprite.#loads.get(key).then(sprite => {
            if (!this.gameObject.isDestroyed) renderer?.setSprite(sprite);
        });
    }
}

// Same sheet and slicing as the HUD (gui/Hearts.js), so both share the sprite ids.
let heartSprites = null;
function loadHeartSprites() {
    heartSprites ??= (async () => {
        const sprites = Sprites.getInstance();
        const sheet = await sprites.loadSpriteSheet("assets/sprites/hearts.png");
        return sprites.sliceSpriteSheet(sheet, 4, 7);
    })();
    return heartSprites;
}

const HEART_SPRITE = { [HeartPrefab.FULL]: 0, [HeartPrefab.HALF]: 1 };

class HeartSprite extends Component {
    type = HeartPrefab.FULL;

    start() {
        const renderer = this.gameObject.getComponent(SpriteRenderer);
        loadHeartSprites().then(sprites => {
            if (!this.gameObject.isDestroyed) renderer.setSprite(sprites[HEART_SPRITE[this.type]]);
        });
    }
}

// ---- Items ----------------------------------------------------------------------------

const HEART_SIZE = 24;

class HeartSpawnPrefab extends HeartPrefab {
    constructor(type) {
        super(type);
        this.transform.scale.set(HEART_SIZE, HEART_SIZE);
        this.getComponent(SpriteRenderer).imageSmoothing = false;
        this.addComponent(HeartSprite).type = type;
    }
}

/** Heals a whole heart on touch. */
export const Heart = new HeartSpawnPrefab(HeartPrefab.FULL);
/** Heals half a heart on touch. */
export const HalfHeart = new HeartSpawnPrefab(HeartPrefab.HALF);

class ChestPrefab extends Prefab {
    constructor() {
        super("Chest", SolidRenderer, Interactable);
        this.transform.scale.set(20, 20);
        this.getComponent(SolidRenderer).color = "#8B5A2B";

        const interactable = this.getComponent(Interactable);
        interactable.displayName = "Baú";
        interactable.onInteract = (it) => {
            console.log(`Interagiu com ${it.label}`);
            it.gameObject.destroy();
        };
    }
}

export const Chest = new ChestPrefab();

// Leads up to the next floor. An exit chamber (kind "exit") needs one.
class StairsPrefab extends Prefab {
    constructor() {
        super("Stairs", SolidRenderer, Interactable);
        this.transform.scale.set(TILE_WIDTH, TILE_WIDTH);
        this.getComponent(SolidRenderer).color = "#8FB3D9";

        const interactable = this.getComponent(Interactable);
        interactable.displayName = "Escada";
        interactable.onInteract = () => DungeonManager.instance?.requestNextFloor();
    }
}

export const Stairs = new StairsPrefab();

// The end of the temple, behind the last boss: touching it ends the game. A statue chamber
// (kind "statue") needs one.
const STATUE_SPRITE = { path: "assets/sprites/leviathan.png", position: new Vector2(30, 11), size: new Vector2(88, 92) };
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
        super("Pillar", SolidRenderer, Collider);
        this.transform.scale.set(TILE_WIDTH - 4, TILE_WIDTH - 4);
        this.getComponent(SolidRenderer).color = "#6E5A48";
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
