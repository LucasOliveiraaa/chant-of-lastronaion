import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Prefab from "../../../engine/core/Prefab.js";
import Time from "../../../engine/core/Time.js";
import RectTransform from "../../../engine/ui/RectTransform.js";
import UIElement from "../../../engine/ui/UIElement.js";
import { PIXEL_FONT } from "../Config.js";
import { PIXEL, PANEL_BG, drawPanelFrame } from "./Minimap.js";
import { HUD_TAG } from "./Hud.js";

// The names of what the player just took, at the top of the screen. Several at once stack
// downward, newest at the bottom; each stays a moment, then fades.

const TITLE_FONT = `16px ${PIXEL_FONT}`;
const TEXT_FONT = `8px ${PIXEL_FONT}`;
const SHOW_TIME = 2.6;
const FADE_TIME = 0.5;
const MAX_NOTICES = 5;
const PADDING = 4 * PIXEL;
const GAP = 2 * PIXEL;
const TOP = 4 * PIXEL;
const TITLE_HEIGHT = 16;
const TEXT_HEIGHT = 8;
const LINE_GAP = 2 * PIXEL;

const TITLE_COLOR = "#f2ead3";
const TEXT_COLOR = "#b9b09a";

/** @type {{ title: string, text: string, color: string, age: number }[]} */
const notices = [];

/** Shows `title` (with `text` below it, if any) at the top of the screen. */
export function announce(title, text = "", color = TITLE_COLOR) {
    notices.push({ title, text, color, age: 0 });
    while (notices.length > MAX_NOTICES) notices.shift();
}

export function clearNotices() {
    notices.length = 0;
}

class NoticesElement extends UIElement {
    render(graphics) {
        if (!notices.length) return;
        const { x, w } = this.rect;
        let y = this.rect.y + TOP;

        for (const notice of notices) {
            const width = Math.ceil(Math.max(
                graphics.measureText(notice.title, TITLE_FONT),
                notice.text ? graphics.measureText(notice.text, TEXT_FONT) : 0,
            )) + 2 * PADDING;
            const height = 2 * PADDING + TITLE_HEIGHT + (notice.text ? LINE_GAP + TEXT_HEIGHT : 0);
            const left = Math.round(x + (w - width) / 2);

            // Fades in quickly, out at the end.
            const fadeIn = Math.min(1, notice.age / 0.15);
            const fadeOut = Math.min(1, (SHOW_TIME - notice.age) / FADE_TIME);
            graphics.alpha = Math.max(0, Math.min(fadeIn, fadeOut));

            graphics.fillRect(left, y, width, height, PANEL_BG);
            drawPanelFrame(graphics, left, y, width, height);
            const center = Math.round(left + width / 2);
            graphics.drawText(notice.title, center, y + PADDING + TITLE_HEIGHT / 2 + 1, {
                font: TITLE_FONT, color: notice.color, align: "center", baseline: "middle",
            });
            if (notice.text) {
                graphics.drawText(notice.text, center, y + PADDING + TITLE_HEIGHT + LINE_GAP + TEXT_HEIGHT / 2, {
                    font: TEXT_FONT, color: TEXT_COLOR, align: "center", baseline: "middle",
                });
            }
            y += height + GAP;
        }
        graphics.alpha = 1;
    }
}

export class NoticesManager extends Component {
    start() {
        const ui = GameObject.findWithTag(HUD_TAG);
        if (!ui) return;
        const gameObject = new GameObject("Notices", RectTransform, NoticesElement);
        const rt = gameObject.transform;
        rt.setParent(ui.transform, false);
        rt.anchorMin.set(0, 0);
        rt.anchorMax.set(1, 0);
        rt.pivot.set(0, 0);
        rt.anchoredPosition.set(0, 0);
        rt.sizeDelta.set(0, 0);
    }

    // Real time, so they also fade while a screen pauses the game.
    update() {
        for (const notice of notices) notice.age += Time.unscaledDeltaTime;
        while (notices.length && notices[0].age >= SHOW_TIME) notices.shift();
    }
}

export class NoticesPrefab extends Prefab {
    constructor() {
        super("Notices", RectTransform, NoticesManager);
    }
}

export const Notices = new NoticesPrefab();
