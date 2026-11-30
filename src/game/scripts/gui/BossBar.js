import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Prefab from "../../../engine/core/Prefab.js";
import Time from "../../../engine/core/Time.js";
import Vector2 from "../../../engine/math/Vector2.js";
import RectTransform from "../../../engine/ui/RectTransform.js";
import UIElement from "../../../engine/ui/UIElement.js";
import EnemyState from "../enemy/EnemyState.js";
import { loadSheetSprite } from "../items/SheetSprite.js";
import { HUD_TAG } from "./Hud.js";

// The boss health bar: bottom-center, one bar per living boss, stacked upwards, no names.
//
// ui_bosshealthbar_rush.png is a 64x32 sheet; the bar is in rows 5 to 24. It's drawn in three
// slices so it can be any width: the left cap (the skull and the bar's start), one middle
// column repeated as many times as needed, and the right cap (the bar's rounded end).
const SHEET = "assets/sprites/ui_bosshealthbar_rush.png";
const SHEET_WIDTH = 64;
const TOP = 5;
const HEIGHT = 20;
const LEFT_CAP = 24;
const MIDDLE_COLUMN = 30;
const RIGHT_CAP_START = 40;
const RIGHT_CAP = SHEET_WIDTH - RIGHT_CAP_START;

// Screen pixels per sheet pixel. Whole numbers keep the pixel art crisp (the rest of the HUD
// uses 3).
const SCALE = 2;
// The whole bar is drawn this see-through.
const OPACITY = 0.8;

// The red fill, row by row in sheet pixels (rows 11 to 18 of the sheet, 2 pixels inside the
// dark bar's top and bottom). Each row starts right after the skull's edge, so the fill seems
// to come out from under the skull, and ends 2 pixels inside the bar's rounded end:
// [first x, pixels between its last x and the sheet's right edge].
const FILL_TOP = 11 - TOP;
const FILL_ROWS = [
    [23, 8],
    [23, 7],
    [23, 6],
    [23, 6],
    [23, 6],
    [23, 6],
    [22, 7],
    [21, 8],
];
const FILL_LEFT = Math.min(...FILL_ROWS.map(([start]) => start));
const FILL_RIGHT_INSET = Math.min(...FILL_ROWS.map(([, inset]) => inset));

const FILL = "#b3262b";
const FILL_LIGHT = "#e2525a";
const FILL_DARK = "#7c151b";
// Health just lost: lingers a moment, then drains to the current health.
const TRAIL = "#f2c4b8";
const TRAIL_DELAY = 0.35;
const TRAIL_SPEED = 0.6; // of the full bar per second

// The bar's width as a share of the screen width (never narrower than the sheet).
const SCREEN_SHARE = 0.4;
const BOTTOM_MARGIN = 6 * SCALE;
// Between two stacked bars (the bar body is 12 pixels tall, its shadow 2 more).
const STACK_STEP = 15 * SCALE;

class BossBarElement extends UIElement {
    /** @type {{ left: number, middle: number, right: number } | null} */
    sprites = null;
    /** Per boss: { shown, delay, last }: the trail's fraction, the time before it drains, the last health seen. */
    #trails = new WeakMap();

    render(graphics) {
        const bosses = GameObject.findGameObjectsWithTag("enemy")
            .map(enemy => enemy.getComponent(EnemyState))
            .filter(state => state && state.loot === EnemyState.LOOT_BOSS && !state.isDead);
        if (!bosses.length || !this.sprites) return;

        const { x, y, w, h } = this.rect;
        // Whole sheet pixels, so the copied middle column and the fill stay crisp.
        const width = Math.max(SHEET_WIDTH, Math.round(w * SCREEN_SHARE / SCALE));
        const left = Math.round(x + (w - width * SCALE) / 2);
        let top = y + h - BOTTOM_MARGIN - HEIGHT * SCALE;

        graphics.imageSmoothing = false;
        graphics.alpha = OPACITY;
        for (const boss of bosses) {
            this.#drawBar(graphics, boss, left, top, width);
            top -= STACK_STEP;
        }
        graphics.alpha = 1;
    }

    #drawBar(graphics, boss, left, top, width) {
        const { left: leftCap, middle, right: rightCap } = this.sprites;
        const middleWidth = width - LEFT_CAP - RIGHT_CAP;
        graphics.drawSprite(leftCap, left, top, LEFT_CAP * SCALE, HEIGHT * SCALE);
        graphics.drawSprite(middle, left + LEFT_CAP * SCALE, top, middleWidth * SCALE, HEIGHT * SCALE);
        graphics.drawSprite(rightCap, left + (width - RIGHT_CAP) * SCALE, top, RIGHT_CAP * SCALE, HEIGHT * SCALE);

        const health = Math.max(0, Math.min(1, boss.health / (boss.maxHealth || 1)));
        const trail = this.#trail(boss, health);

        // Where the health and the trail end, in sheet pixels from the bar's left (exclusive).
        const span = width - FILL_RIGHT_INSET - FILL_LEFT;
        const healthEnd = FILL_LEFT + Math.ceil(span * health);
        const trailEnd = FILL_LEFT + Math.ceil(span * trail);

        FILL_ROWS.forEach(([start, inset], i) => {
            const end = width - inset;
            const rowY = top + (FILL_TOP + i) * SCALE;
            const color = i === 0 ? FILL_LIGHT : i === FILL_ROWS.length - 1 ? FILL_DARK : FILL;
            const filled = Math.min(end, healthEnd);
            const trailed = Math.min(end, trailEnd);
            if (filled > start) graphics.fillRect(left + start * SCALE, rowY, (filled - start) * SCALE, SCALE, color);
            const from = Math.max(start, filled);
            if (trailed > from) graphics.fillRect(left + from * SCALE, rowY, (trailed - from) * SCALE, SCALE, TRAIL);
        });
    }

    // The trail behind the fill: holds after a hit, then drains down to the health.
    #trail(boss, health) {
        let trail = this.#trails.get(boss);
        if (!trail) {
            trail = { shown: health, delay: 0, last: health };
            this.#trails.set(boss, trail);
        }
        // Every new hit holds the trail again.
        if (health < trail.last) trail.delay = TRAIL_DELAY;
        trail.last = health;

        if (health >= trail.shown) {
            trail.shown = health;
        } else {
            trail.delay -= Time.deltaTime;
            if (trail.delay <= 0) trail.shown = Math.max(health, trail.shown - TRAIL_SPEED * Time.deltaTime);
        }
        return trail.shown;
    }
}

export class BossBarManager extends Component {
    start() {
        const ui = GameObject.findWithTag(HUD_TAG);
        if (!ui) return;

        const gameObject = new GameObject("Boss Bar", RectTransform, BossBarElement);
        const rt = gameObject.transform;
        rt.setParent(ui.transform, false);
        rt.anchorMin.set(0, 0);
        rt.anchorMax.set(1, 1);
        rt.pivot.set(0, 0);
        rt.sizeDelta.set(0, 0);

        const element = gameObject.getComponent(BossBarElement);
        const slice = (x, width) => loadSheetSprite(SHEET, new Vector2(x, TOP), new Vector2(width, HEIGHT));
        Promise.all([
            slice(0, LEFT_CAP),
            slice(MIDDLE_COLUMN, 1),
            slice(RIGHT_CAP_START, RIGHT_CAP),
        ]).then(([left, middle, right]) => {
            element.sprites = { left, middle, right };
        });
    }
}

export class BossBarPrefab extends Prefab {
    constructor() {
        super("Boss Bar", RectTransform, BossBarManager);
    }
}

export const BossBar = new BossBarPrefab();
