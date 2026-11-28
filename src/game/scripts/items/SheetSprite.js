import Component from "../../../engine/core/Component.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Sprites from "../../../engine/assets/Sprites.js";
import SpriteRenderer from "../../../engine/rendering/SpriteRenderer.js";

const loads = new Map();

/**
 * The sprite at a rect of a sheet, loading the sheet once however many objects use it.
 * The sprite is named after the rect, so it can also be drawn by name once loaded
 * (see spriteName).
 * @returns {Promise<number>} The sprite id.
 */
export function loadSheetSprite(path, position, size) {
    const name = spriteName(path, position, size);
    if (!loads.has(name)) {
        loads.set(name, (async () => {
            const sprites = Sprites.getInstance();
            const sheet = await sprites.loadSpriteSheet(path, path);
            return sprites.defineSprite(sheet, position, size, name);
        })());
    }
    return loads.get(name);
}

export function spriteName(path, position, size) {
    return `${path}@${position.x},${position.y},${size.x},${size.y}`;
}

// ---- The item sheet ----------------------------------------------------------------------
// isaac_items.png, the rect (0, 0) (640, 896) sliced in 20 columns and 28 rows of 32 px; an
// item's index counts the cells row by row from the top-left (items/sprites.txt).

const ITEM_SHEET = "assets/sprites/isaac_items.png";
const ITEM_COLUMNS = 20;
const ITEM_CELL = 32;

export function itemSpriteRect(index) {
    const column = index % ITEM_COLUMNS;
    const row = Math.floor(index / ITEM_COLUMNS);
    return {
        path: ITEM_SHEET,
        position: new Vector2(column * ITEM_CELL, row * ITEM_CELL),
        size: new Vector2(ITEM_CELL, ITEM_CELL),
    };
}

/** Loads an item's sprite; resolves to its id. */
export function loadItemSprite(index) {
    const { path, position, size } = itemSpriteRect(index);
    return loadSheetSprite(path, position, size);
}

/** The item sprite's name, drawable once loadItemSprite(index) has resolved. */
export function itemSpriteName(index) {
    const { path, position, size } = itemSpriteRect(index);
    return spriteName(path, position, size);
}

// Sets the SpriteRenderer's sprite from a rect of a sprite sheet once the sheet is loaded.
export class SheetSprite extends Component {
    path = "";
    // Rect in the sheet, in sprite pixels.
    position = Vector2.zero();
    size = Vector2.zero();

    start() {
        const renderer = this.gameObject.getComponent(SpriteRenderer);
        loadSheetSprite(this.path, this.position, this.size).then(sprite => {
            if (!this.gameObject?.isDestroyed) renderer?.setSprite(sprite);
        });
    }
}
