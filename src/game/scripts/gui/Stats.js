import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Prefab from "../../../engine/core/Prefab.js";
import Vector2 from "../../../engine/math/Vector2.js";
import RectTransform from "../../../engine/ui/RectTransform.js";
import UIElement from "../../../engine/ui/UIElement.js";
import PlayerState from "../player/PlayerState.js";
import { loadSheetSprite } from "../items/SheetSprite.js";
import { PIXEL_FONT } from "../Config.js";
import { PIXEL, PANEL_BG, drawPanelFrame } from "./Minimap.js";
import { SLOT_MARGIN, SLOT_SIZE } from "./WeaponSlot.js";
import { HUD_TAG } from "./Hud.js";

const FONT = `8px ${PIXEL_FONT}`;
const KEY_FONT = `16px ${PIXEL_FONT}`;
const PADDING = 4 * PIXEL;
const ROW_HEIGHT = 5 * PIXEL;
const KEY_ROW_HEIGHT = 8 * PIXEL;
// Fits "Dano recebido  0.00" in the 8 px font.
const WIDTH = 56 * PIXEL;

const LABEL = "#8d8676";
const VALUE = "#f2ead3";
const BETTER = "#9ad37b";
const WORSE = "#e0705f";

// The key sprite at its own size, centered in its row.
const KEY_ICON = { path: "assets/sprites/key.png", position: Vector2.zero(), size: new Vector2(14, 20) };

/**
 * The rows: [label, value text, comparison with the base value (> 0 better, < 0 worse)].
 * @param {PlayerState} state
 */
function statRows(state) {
    const multiplier = (value, base = 1) => [value.toFixed(2), Math.sign(Math.round((value - base) * 100))];
    const rows = [
        ["Sorte", ...multiplier(state.luck, 0)],
        ["Velocidade", ...multiplier(state.speedMultiplier)],
        ["Ataque", ...multiplier(state.damageDealtMultiplier)],
        ["Alcance", ...multiplier(state.rangeMultiplier)],
    ];
    rows[0][1] = Number.isInteger(state.luck) ? String(state.luck) : state.luck.toFixed(1);
    // Only when an item changed it: more damage taken is worse.
    if (state.damageTakenMultiplier !== 1) {
        const [text, sign] = multiplier(state.damageTakenMultiplier);
        rows.push(["Dano recebido", text, -sign]);
    }
    return rows;
}

// Below the weapon slot: the keys held, then luck, speed, attack and range.
class StatsElement extends UIElement {
    playerState = null;
    keyIcon = null;

    get panelHeight() {
        const rows = this.playerState ? statRows(this.playerState).length : 0;
        return 2 * PADDING + KEY_ROW_HEIGHT + PIXEL + rows * ROW_HEIGHT;
    }

    render(graphics) {
        const state = this.playerState;
        if (!state) return;

        const { x, y } = this.rect;
        const w = WIDTH;
        const h = this.panelHeight;
        graphics.fillRect(x, y, w, h, PANEL_BG);

        const left = x + PADDING;
        const right = x + w - PADDING;
        let top = y + PADDING;

        // Keys: the icon and the count, bigger than the stats.
        if (this.keyIcon !== null) {
            const { x: iconW, y: iconH } = KEY_ICON.size;
            graphics.imageSmoothing = false;
            graphics.drawSprite(this.keyIcon, left, top + Math.round((KEY_ROW_HEIGHT - iconH) / 2), iconW, iconH);
        }
        graphics.drawText(`x${state.keys}`, left + 6 * PIXEL, Math.round(top + KEY_ROW_HEIGHT / 2 + PIXEL / 2), {
            font: KEY_FONT, color: VALUE, baseline: "middle",
        });
        top += KEY_ROW_HEIGHT + PIXEL;

        for (const [label, value, sign] of statRows(state)) {
            const middle = Math.round(top + ROW_HEIGHT / 2);
            graphics.drawText(label, left, middle, { font: FONT, color: LABEL, baseline: "middle" });
            graphics.drawText(value, right, middle, {
                font: FONT, color: sign > 0 ? BETTER : sign < 0 ? WORSE : VALUE, align: "right", baseline: "middle",
            });
            top += ROW_HEIGHT;
        }

        drawPanelFrame(graphics, x, y, w, h);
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
