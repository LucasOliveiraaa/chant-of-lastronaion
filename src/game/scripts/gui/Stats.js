import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Prefab from "../../../engine/core/Prefab.js";
import Vector2 from "../../../engine/math/Vector2.js";
import RectTransform from "../../../engine/ui/RectTransform.js";
import UIElement from "../../../engine/ui/UIElement.js";
import PlayerState from "../player/PlayerState.js";
import { loadSheetSprite } from "../items/SheetSprite.js";
import { PIXEL_FONT, STATS } from "../Config.js";
import { PIXEL } from "./Minimap.js";
import { SLOT_MARGIN, SLOT_SIZE } from "./WeaponSlot.js";
import { HUD_TAG } from "./Hud.js";

// Smaller than the pixel font's 8 px grid, so not pixel-crisp; the outline keeps it legible.
const FONT = `6px ${PIXEL_FONT}`;
const KEY_FONT = `bold 16px ${PIXEL_FONT}`;
const ROW_HEIGHT = 4 * PIXEL;
const KEY_ROW_HEIGHT = 8 * PIXEL;
// Between the keys and the stats.
const KEY_GAP = 4 * PIXEL;
// Fits a 4-letter label and a 2-digit value: the values are right-aligned at this width.
const WIDTH = 16 * PIXEL;

const LABEL = "rgba(255, 255, 255, 0.6)";
const VALUE = "#ffffff";
const BETTER = "#9ad37b";
const WORSE = "#e0705f";
const MAXED = "#f0a040";
// A 1 px border around every text, so it reads on any floor.
const OUTLINE = "#000000";

// The key sprite at its own size, centered in its row.
const KEY_ICON = { path: "assets/sprites/pickup_key.png", position: Vector2.zero(), size: new Vector2(14, 20) };

/**
 * The rows: [label, points, color]. Points are the stat points (STATS in Config.js), not the
 * values they convert to.
 * @param {PlayerState} state
 */
function statRows(state) {
    const points = state.statPoints;
    const row = (label, stat, worseIsMore = false) => {
        const { base, max } = STATS[stat];
        const value = points[stat];
        const sign = Math.sign(value - base) * (worseIsMore ? -1 : 1);
        const color = value >= max ? MAXED : sign > 0 ? BETTER : sign < 0 ? WORSE : VALUE;
        return [label, String(value), color];
    };
    const rows = [
        row("Sort", "luck"),
        row("Vel", "speed"),
        row("Atq", "attack"),
        row("Alc", "range"),
    ];
    // Only when an item changed it: more damage taken is worse.
    if (points.damageTaken !== STATS.damageTaken.base) rows.push(row("Dano", "damageTaken", true));
    return rows;
}

// Below the weapon slot: the keys held, then luck, speed, attack and range.
class StatsElement extends UIElement {
    playerState = null;
    keyIcon = null;

    render(graphics) {
        const state = this.playerState;
        if (!state) return;

        const { x: left, y } = this.rect;
        const right = left + WIDTH;
        let top = y;

        // Keys: the icon and the count, bigger than the stats.
        if (this.keyIcon !== null) {
            const { x: iconW, y: iconH } = KEY_ICON.size;
            graphics.imageSmoothing = false;
            graphics.drawSprite(this.keyIcon, left, top + Math.round((KEY_ROW_HEIGHT - iconH) / 2), iconW, iconH);
        }
        graphics.drawText(String(state.keys), left + 6 * PIXEL, Math.round(top + KEY_ROW_HEIGHT / 2 + PIXEL / 2), {
            font: KEY_FONT, color: VALUE, baseline: "middle", outline: OUTLINE,
        });
        top += KEY_ROW_HEIGHT + KEY_GAP;

        for (const [label, value, color] of statRows(state)) {
            const middle = Math.round(top + ROW_HEIGHT / 2);
            graphics.drawText(label, left, middle, { font: FONT, color: LABEL, baseline: "middle", outline: OUTLINE });
            graphics.drawText(value, right, middle, {
                font: FONT, color, align: "right", baseline: "middle", outline: OUTLINE,
            });
            top += ROW_HEIGHT;
        }
    }
}

export class StatsManager extends Component {
    start() {
        const ui = GameObject.findWithTag(HUD_TAG);
        if (!ui) return;

        const gameObject = new GameObject("Stats", RectTransform, StatsElement);
        const rt = gameObject.transform;
        rt.setParent(ui.transform, false);
        rt.anchorMin.set(0, 0);
        rt.anchorMax.set(0, 0);
        rt.pivot.set(0, 0);
        rt.anchoredPosition.set(SLOT_MARGIN, SLOT_MARGIN + SLOT_SIZE + 2 * PIXEL);
        rt.sizeDelta.set(WIDTH, 0);

        this.element = gameObject.getComponent(StatsElement);
        loadSheetSprite(KEY_ICON.path, KEY_ICON.position, KEY_ICON.size).then(id => {
            if (this.element) this.element.keyIcon = id;
        });
        this.update();
    }

    update() {
        if (this.element && !this.element.playerState) {
            this.element.playerState = GameObject.findWithTag("player")?.getComponent(PlayerState) ?? null;
        }
    }
}

export class StatsPrefab extends Prefab {
    constructor() {
        super("Stats", RectTransform, StatsManager);
    }
}

export const Stats = new StatsPrefab();
