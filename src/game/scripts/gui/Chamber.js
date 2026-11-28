import GameObject from "../../../engine/core/GameObject.js";
import Prefab from "../../../engine/core/Prefab.js";
import Renderer from "../../../engine/rendering/Renderer.js";
import PlayerState from "../player/PlayerState.js";
import { ROOM_HEIGHT } from "../Config.js";

const CHAMBER_SIZE = ROOM_HEIGHT;
export const CHAMBER_DISCOVERED_COLOR = "#3f3e36";
export const CHAMBER_VISITED_COLOR = "#7b7b7b";
export const CHAMBER_CURRENT_COLOR = "#dddddd";
export const CHAMBER_SHADOW_COLOR = "#00000055";

export function chamberState(playerState, instance) {
    if (playerState?.visitedChambers?.has(instance)) {
        return playerState.currentChamber?.instance === instance ? "current" : "visited";
    }
    if (playerState?.discoveredChambers?.has(instance) || playerState?.compass) return "discovered";
    return "unknown";
}

export function chamberColor(state) {
    if (state === "current") return CHAMBER_CURRENT_COLOR;
    if (state === "visited") return CHAMBER_VISITED_COLOR;
    return CHAMBER_DISCOVERED_COLOR;
}

export function drawChamber(graphics, position, originX, originY, roomSize, state) {
    if (!position) return;
    const x = originX + position.x * roomSize;
    const y = originY + position.y * roomSize;
    graphics.fillRect(x, y, roomSize, roomSize, chamberColor(state));
    graphics.fillRect(x, y + roomSize - 1, roomSize, 1, CHAMBER_SHADOW_COLOR);
    graphics.fillRect(x + roomSize - 1, y, 1, roomSize, CHAMBER_SHADOW_COLOR);
}

const PIXEL_PALETTE = {
    discovered: { fill: CHAMBER_DISCOVERED_COLOR, edge: "#1a1914", shade: "#2f2e28" },
    visited: { fill: CHAMBER_VISITED_COLOR, edge: "#1a1914", shade: "#5e5e5e" },
    current: { fill: CHAMBER_CURRENT_COLOR, edge: "#ffffff", shade: "#a9a9a9" },
};

export function drawPixelChamber(graphics, cells, originX, originY, roomSize, state, pixel) {
    if (!cells?.length) return;

    const { fill, edge, shade } = PIXEL_PALETTE[state] ?? PIXEL_PALETTE.discovered;
    const occupiedCells = new Set(cells.map(cell => `${cell.position.x},${cell.position.y}`));
    const occupied = (x, y) => occupiedCells.has(`${x},${y}`);

    for (const cell of cells) {
        const { x: cx, y: cy } = cell.position;
        const hasT = occupied(cx, cy - 1);
        const hasB = occupied(cx, cy + 1);
        const hasL = occupied(cx - 1, cy);
        const hasR = occupied(cx + 1, cy);
        const left = originX + cx * roomSize;
        const top = originY + cy * roomSize;
        const right = left + roomSize;
        const bottom = top + roomSize;
        const nw = !hasL && !hasT ? pixel : 0;
        const ne = !hasR && !hasT ? pixel : 0;
        const sw = !hasL && !hasB ? pixel : 0;
        const se = !hasR && !hasB ? pixel : 0;

        if (!hasT) graphics.fillRect(left + nw, top, roomSize - nw - ne, pixel, edge);
        if (!hasB) graphics.fillRect(left + sw, bottom - pixel, roomSize - sw - se, pixel, edge);
        if (!hasL) graphics.fillRect(left, top + (hasT ? 0 : pixel), pixel, roomSize - (hasT ? 0 : pixel) - (hasB ? 0 : pixel), edge);
        if (!hasR) graphics.fillRect(right - pixel, top + (hasT ? 0 : pixel), pixel, roomSize - (hasT ? 0 : pixel) - (hasB ? 0 : pixel), edge);

        const innerLeft = left + (hasL ? 0 : pixel);
        const innerTop = top + (hasT ? 0 : pixel);
        const innerRight = right - (hasR ? 0 : pixel);
        const innerBottom = bottom - (hasB ? 0 : pixel);
        graphics.fillRect(innerLeft, innerTop, innerRight - innerLeft, innerBottom - innerTop, fill);

        if (!hasB) graphics.fillRect(innerLeft, innerBottom - pixel, innerRight - innerLeft, pixel, shade);
        if (!hasR) graphics.fillRect(innerRight - pixel, innerTop, pixel, innerBottom - innerTop, shade);

        if (hasL && hasT && !occupied(cx - 1, cy - 1)) graphics.fillRect(left, top, pixel, pixel, edge);
        if (hasR && hasT && !occupied(cx + 1, cy - 1)) graphics.fillRect(right - pixel, top, pixel, pixel, edge);
        if (hasL && hasB && !occupied(cx - 1, cy + 1)) graphics.fillRect(left, bottom - pixel, pixel, pixel, edge);
        if (hasR && hasB && !occupied(cx + 1, cy + 1)) graphics.fillRect(right - pixel, bottom - pixel, pixel, pixel, edge);
    }
}

export class ChamberRenderer extends Renderer {
    chamber = null;
    state = "discovered";

    start() {
        this.player = GameObject.findWithTag("player");
        this.playerState = this.player?.getComponent(PlayerState);
    }

    update() {
        this.gameObject.transform.scale.set(CHAMBER_SIZE, CHAMBER_SIZE);
        this.onThisChamber = this.playerState?.currentChamber?.instance === this.chamber?.instance;
    }

    render(graphics) {
        if (!this.chamber) return;
        const state = chamberState(this.playerState, this.chamber.instance);
        if (state === "unknown") return;
        drawChamber(graphics, { x: 0, y: 0 }, 0, 0, CHAMBER_SIZE, state);
    }
}

export class ChamberPrefab extends Prefab {
    constructor() {
        super("Chamber");
    }
}

export const Chamber = new ChamberPrefab();
