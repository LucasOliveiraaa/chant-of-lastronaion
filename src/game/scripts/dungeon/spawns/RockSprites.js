import Component from "../../../../engine/core/Component.js";
import Sprites from "../../../../engine/assets/Sprites.js";
import Vector2 from "../../../../engine/math/Vector2.js";
import SpriteRenderer from "../../../../engine/rendering/SpriteRenderer.js";

export const ROCK_SHEET_PATH = "assets/sprites/rocks_basement.png";
const CELL_SIZE = 32;

// Common brown rock cells [col, row] in rocks_basement.png (256x256, 32x32 grid):
// - Singles (1x1): three common boulders in row 0
// - Horizontal pair (2x1): connected left/right boulders in row 7
// - Vertical pair (1x2): connected top/bottom boulders in rows 5-6
// - Square block (2x2): connected 4-tile boulder cluster in rows 3-4
const SINGLE_CELLS = [
    [0, 0],
    [1, 0],
    [2, 0],
];
const PAIR_H_CELLS = [[0, 7], [1, 7]];
const PAIR_V_CELLS = [[0, 5], [0, 6]];
const BLOCK_2X2_CELLS = {
    tl: [0, 3],
    tr: [1, 3],
    bl: [0, 4],
    br: [1, 4],
};

const ALL_COMMON_CELLS = [
    ...SINGLE_CELLS,
    ...PAIR_H_CELLS,
    ...PAIR_V_CELLS,
    ...Object.values(BLOCK_2X2_CELLS),
];

let rockSpritesPromise = null;
let loadedRockSprites = null;

function cellKey(col, row) {
    return `${col},${row}`;
}

/** Loads rocks_basement.png and defines sprites for every common rock tile once. */
export function loadRockSprites() {
    rockSpritesPromise ??= (async () => {
        const sprites = Sprites.getInstance();
        const sheet = await sprites.loadSpriteSheet(ROCK_SHEET_PATH, ROCK_SHEET_PATH);
        const size = new Vector2(CELL_SIZE, CELL_SIZE);
        const map = new Map();

        for (const [col, row] of ALL_COMMON_CELLS) {
            const key = cellKey(col, row);
            const id = sprites.defineSprite(
                sheet,
                new Vector2(col * CELL_SIZE, row * CELL_SIZE),
                size,
                `rock:${key}`
            );
            map.set(key, id);
        }

        loadedRockSprites = map;
        return map;
    })();

    return rockSpritesPromise;
}

/**
 * Given rock spawn points `{ x, y, index }`, picks a `[col, row]` cell in
 * `rocks_basement.png` for each `index` so adjacent rocks form 2x2 blocks,
 * 2x1 horizontal pairs, or 1x2 vertical pairs before falling back to 1x1 singles.
 * @returns {Map<number, [number, number]>}
 */
export function resolveRockLayout(points) {
    const result = new Map();
    if (!points.length) return result;

    // Only integer-aligned tile coordinates participate in seamless adjacency;
    // off-grid placements stay isolated 1x1 rocks.
    const byTile = new Map();
    const coords = [];

    for (const point of points) {
        const tx = Math.round(point.x);
        const ty = Math.round(point.y);
        if (Math.abs(point.x - tx) > 1e-3 || Math.abs(point.y - ty) > 1e-3) {
            result.set(point.index, pickSingleCell(tx, ty));
            continue;
        }
        const key = cellKey(tx, ty);
        if (!byTile.has(key)) {
            byTile.set(key, { index: point.index, x: tx, y: ty });
            coords.push({ x: tx, y: ty, key });
        } else {
            result.set(point.index, pickSingleCell(tx, ty));
        }
    }

    coords.sort((a, b) => a.y - b.y || a.x - b.x);
    const taken = new Set();

    // 1. Match 2x2 clusters first.
    for (const { x, y, key } of coords) {
        if (taken.has(key)) continue;
        const kTR = cellKey(x + 1, y);
        const kBL = cellKey(x, y + 1);
        const kBR = cellKey(x + 1, y + 1);
        if (
            byTile.has(kTR) && !taken.has(kTR) &&
            byTile.has(kBL) && !taken.has(kBL) &&
            byTile.has(kBR) && !taken.has(kBR)
        ) {
            result.set(byTile.get(key).index, BLOCK_2X2_CELLS.tl);
            result.set(byTile.get(kTR).index, BLOCK_2X2_CELLS.tr);
            result.set(byTile.get(kBL).index, BLOCK_2X2_CELLS.bl);
            result.set(byTile.get(kBR).index, BLOCK_2X2_CELLS.br);
            taken.add(key);
            taken.add(kTR);
            taken.add(kBL);
            taken.add(kBR);
        }
    }

    // 2. Match 2x1 horizontal and 1x2 vertical pairs.
    for (const { x, y, key } of coords) {
        if (taken.has(key)) continue;
        const kRight = cellKey(x + 1, y);
        if (byTile.has(kRight) && !taken.has(kRight)) {
            result.set(byTile.get(key).index, PAIR_H_CELLS[0]);
            result.set(byTile.get(kRight).index, PAIR_H_CELLS[1]);
            taken.add(key);
            taken.add(kRight);
            continue;
        }
        const kDown = cellKey(x, y + 1);
        if (byTile.has(kDown) && !taken.has(kDown)) {
            result.set(byTile.get(key).index, PAIR_V_CELLS[0]);
            result.set(byTile.get(kDown).index, PAIR_V_CELLS[1]);
            taken.add(key);
            taken.add(kDown);
        }
    }

    // 3. Remaining isolated rocks get deterministic single common boulders.
    for (const { x, y, key } of coords) {
        if (taken.has(key)) continue;
        result.set(byTile.get(key).index, pickSingleCell(x, y));
    }

    return result;
}

function pickSingleCell(x, y) {
    const hash = Math.abs(x * 7 + y * 13);
    return SINGLE_CELLS[hash % SINGLE_CELLS.length];
}

// Assigns a common rock sprite cell from rocks_basement.png to this object's SpriteRenderer.
export class RockSprite extends Component {
    col = 0;
    row = 0;

    start() {
        this.#apply();
    }

    setCell(col, row) {
        this.col = col;
        this.row = row;
        this.#apply();
    }

    #apply() {
        const renderer = this.gameObject?.getComponent(SpriteRenderer);
        if (!renderer) return;

        const key = cellKey(this.col, this.row);
        const spriteId = loadedRockSprites?.get(key);
        if (spriteId !== undefined) {
            renderer.setSprite(spriteId);
            return;
        }

        loadRockSprites().then((map) => {
            if (this.gameObject?.isDestroyed) return;
            const currentKey = cellKey(this.col, this.row);
            const id = map.get(currentKey);
            if (id !== undefined) renderer.setSprite(id);
        });
    }
}
