import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Prefab from "../../../engine/core/Prefab.js";
import RectTransform from "../../../engine/ui/RectTransform.js";
import UIElement from "../../../engine/ui/UIElement.js";
import DungeonManager from "../dungeon/DungeonManager.js";
import PlayerState from "../player/PlayerState.js";
import { chamberState, drawPixelChamber } from "./Chamber.js";
import { ROOM_HEIGHT, PIXEL_FONT } from "../Config.js";
import { HUD_TAG } from "./Hud.js";
import Input from "../../../engine/input/Input.js";
import { roomIcons, drawMapIcon, ICON_PIXELS } from "./MapIcons.js";

// Hold it to see the whole map, big, with every icon of every room.
const MAP_KEY = "Tab";

export const PIXEL = 3;
const ROOM_PX = ROOM_HEIGHT * PIXEL;

// Square, in the top-right corner (the held items line up below it).
export const PANEL_SIZE = 54 * PIXEL;
export const PANEL_MARGIN = 4 * PIXEL;
const PANEL_WIDTH = PANEL_SIZE;
const PANEL_HEIGHT = PANEL_SIZE;

export const PANEL_BG = "#00000066";
const FRAME_OUTER = "#0a0907";
const FRAME_INNER = "#34322a";

// The HUD panels' two-tone pixel frame, drawn inside the rect.
export function drawPanelFrame(graphics, x, y, w, h) {
    strokeRect(graphics, x, y, w, h, PIXEL, FRAME_OUTER);
    strokeRect(graphics, x + PIXEL, y + PIXEL, w - 2 * PIXEL, h - 2 * PIXEL, PIXEL, FRAME_INNER);
}

function strokeRect(graphics, x, y, w, h, t, color) {
    graphics.fillRect(x, y, w, t, color);
    graphics.fillRect(x, y + h - t, w, t, color);
    graphics.fillRect(x, y + t, t, h - 2 * t, color);
    graphics.fillRect(x + w - t, y + t, t, h - 2 * t, color);
}

class MinimapElement extends UIElement {
    state = null;

    render(graphics) {
        const { x, y, w, h } = this.rect;
        if (w <= 0 || h <= 0) return;

        graphics.fillRect(x, y, w, h, PANEL_BG);
        graphics.save();
        graphics.clip(x, y, w, h);
        this.drawMap(graphics, x, y, w, h);
        graphics.restore();

        drawPanelFrame(graphics, x, y, w, h);
    }

    // Centered on the current room; one icon per room, the most important.
    drawMap(graphics, x, y, w, h) {
        const dungeon = this.state?.dungeon;
        const playerState = this.state?.playerState;
        if (!dungeon?.result || !playerState?.currentChamber) return;

        const currentRoom = dungeon.getRoomByInstance(playerState.currentChamber.instance);
        if (!currentRoom) return;
        const originX = Math.round(x + w / 2 - (currentRoom.position.x + 0.5) * ROOM_PX);
        const originY = Math.round(y + h / 2 - (currentRoom.position.y + 0.5) * ROOM_PX);
        drawRooms(graphics, this.state, originX, originY, ROOM_PX, PIXEL, 2, 1);
    }
}

/**
 * The known rooms with their icons, at `roomPx` per room. Icons are `iconPixel` per pixel,
 * up to `maxIcons` per room (side by side, then in rows).
 */
function drawRooms(graphics, state, originX, originY, roomPx, pixel, iconPixel, maxIcons) {
    const { dungeon, playerState } = state;
    const rooms = [];
    for (const instance of state.instances) {
        const stateName = chamberState(playerState, instance);
        if (stateName === "unknown") continue;
        const room = dungeon.getRoomByInstance(instance);
        if (!room) continue;
        drawPixelChamber(graphics, [room], originX, originY, roomPx, stateName, pixel);
        rooms.push(room);
    }

    const iconSize = ICON_PIXELS * iconPixel;
    for (const room of rooms) {
        const icons = roomIcons(dungeon, room, playerState).slice(0, maxIcons);
        if (!icons.length) continue;
        const columns = Math.min(icons.length, 2);
        const rows = Math.ceil(icons.length / columns);
        const gap = iconPixel;
        const left = originX + room.position.x * roomPx + (roomPx - columns * iconSize - (columns - 1) * gap) / 2;
        const top = originY + room.position.y * roomPx + (roomPx - rows * iconSize - (rows - 1) * gap) / 2;
        icons.forEach((icon, i) => {
            drawMapIcon(graphics, icon,
                Math.round(left + (i % columns) * (iconSize + gap)),
                Math.round(top + Math.floor(i / columns) * (iconSize + gap)),
                iconPixel);
        });
    }
}

const OVERLAY_BG = "rgba(8, 6, 5, 0.86)";
const LEGEND = [["boss", "Chefe"], ["chest", "Baú"], ["heart", "Coração"], ["item", "Algo deixado"]];

// The whole known map, as big as fits, while MAP_KEY is held.
class MapOverlayElement extends UIElement {
    manager = null;

    render(graphics) {
        const state = this.manager?.element?.state;
        if (!Input.getKey(MAP_KEY) || !state?.dungeon?.result || !state.playerState) return;
        const { x, y, w, h } = this.rect;
        graphics.fillRect(x, y, w, h, OVERLAY_BG);

        graphics.drawText("Mapa", Math.round(x + w / 2), y + 40, {
            font: `16px ${PIXEL_FONT}`, color: "#e8dcc0", align: "center", baseline: "middle",
        });

        const known = state.instances.map(instance => state.dungeon.getRoomByInstance(instance))
            .filter(room => room && chamberState(state.playerState, room.instance) !== "unknown");
        if (known.length) {
            const xs = known.map(room => room.position.x);
            const ys = known.map(room => room.position.y);
            const minX = Math.min(...xs), maxX = Math.max(...xs);
            const minY = Math.min(...ys), maxY = Math.max(...ys);
            const cols = maxX - minX + 1;
            const rows = maxY - minY + 1;
            const areaW = w - 80;
            const areaH = h - 160;
            // Whole pixels of 4 per room pixel at most, so it stays crisp.
            const pixel = 4;
            const roomPx = Math.max(pixel * 8, Math.min(18 * pixel, Math.floor(Math.min(areaW / cols, areaH / rows) / pixel) * pixel));
            const originX = Math.round(x + w / 2 - (minX + cols / 2) * roomPx);
            const originY = Math.round(y + 70 + (areaH - rows * roomPx) / 2 - minY * roomPx);
            const iconPixel = Math.max(2, Math.floor(roomPx / (ICON_PIXELS * 2 + 3)));
            drawRooms(graphics, state, originX, originY, roomPx, pixel, iconPixel, 4);
        }

        // Legend along the bottom.
        const font = `8px ${PIXEL_FONT}`;
        const entries = LEGEND.map(([icon, label]) => ({ icon, label, width: 2 * ICON_PIXELS + 8 + graphics.measureText(label, font) }));
        const total = entries.reduce((sum, entry) => sum + entry.width, 0) + 32 * (entries.length - 1);
        let left = Math.round(x + (w - total) / 2);
        const middle = y + h - 40;
        for (const entry of entries) {
            drawMapIcon(graphics, entry.icon, left, middle - ICON_PIXELS, 2);
            graphics.drawText(entry.label, left + 2 * ICON_PIXELS + 8, middle, { font, color: "#b9b09a", baseline: "middle" });
            left += entry.width + 32;
        }
    }
}

export class MinimapManager extends Component {
    start() {
        this.ui = GameObject.findWithTag(HUD_TAG);
        this.player = GameObject.findWithTag("player");
        this.playerState = this.player?.getComponent(PlayerState) ?? null;
        this.dungeon = DungeonManager.instance;
        this.element = null;
        this.lastInstance = undefined;
        this.createElement();
    }

    update() {
        if (!this.playerState) {
            this.player = GameObject.findWithTag("player");
            this.playerState = this.player?.getComponent(PlayerState) ?? null;
        }
        this.dungeon = DungeonManager.instance;

        // Over the rest of the HUD: the last child draws last.
        if (Input.getKeyDown(MAP_KEY) && this.overlay && this.ui) this.overlay.transform.setParent(this.ui.transform, false);

        // A new floor is a new dungeon, even if the instance number is the same.
        const instance = this.playerState?.currentChamber?.instance ?? null;
        const result = this.dungeon?.result ?? null;
        const compass = this.playerState?.compass ?? 0;
        if (instance !== this.lastInstance || result !== this.lastResult || compass !== this.lastCompass) {
            this.lastInstance = instance;
            this.lastResult = result;
            this.lastCompass = compass;
            this.refresh();
        }
    }

    createElement() {
        if (!this.ui) return;

        const gameObject = new GameObject("Minimap", RectTransform, MinimapElement);
        const rt = gameObject.transform;
        rt.setParent(this.ui.transform, false);
        rt.anchorMin.set(1, 0);
        rt.anchorMax.set(1, 0);
        rt.pivot.set(1, 0);
        rt.anchoredPosition.set(-PANEL_MARGIN, PANEL_MARGIN);
        rt.sizeDelta.set(PANEL_WIDTH, PANEL_HEIGHT);

        this.element = gameObject.getComponent(MinimapElement);

        const overlay = new GameObject("Map Overlay", RectTransform, MapOverlayElement);
        const overlayRt = overlay.transform;
        overlayRt.setParent(this.ui.transform, false);
        overlayRt.anchorMin.set(0, 0);
        overlayRt.anchorMax.set(1, 1);
        overlayRt.sizeDelta.set(0, 0);
        overlay.getComponent(MapOverlayElement).manager = this;
        this.overlay = overlay;
        this.refresh();
    }

    refresh() {
        if (this.element) {
            const instances = [];
            if (this.playerState) {
                for (const instance of this.playerState.visitedChambers) instances.push(instance);
                for (const instance of this.playerState.discoveredChambers) instances.push(instance);
                // The Compass shows the whole floor.
                if (this.playerState.compass) {
                    for (const room of this.dungeon?.result?.rooms ?? []) {
                        if (!instances.includes(room.instance)) instances.push(room.instance);
                    }
                }
            }
            this.element.state = {
                dungeon: this.dungeon,
                playerState: this.playerState,
                instances,
            };
        }
    }
}

export class MinimapPrefab extends Prefab {
    constructor() {
        super("Minimap", RectTransform, MinimapManager);
    }
}

export const Minimap = new MinimapPrefab();