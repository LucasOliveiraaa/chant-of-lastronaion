import GameObject from "../../../engine/core/GameObject.js";
import Time from "../../../engine/core/Time.js";
import RectTransform from "../../../engine/ui/RectTransform.js";
import UIButton from "../../../engine/ui/UIButton.js";
import UIElement from "../../../engine/ui/UIElement.js";
import { PIXEL_FONT } from "../Config.js";

// Full-screen pages drawn over the game: the title screen and the story screens shown at
// the end of a journey (the ending and the death). GameFlow creates and removes them.

const BACKGROUND = "#000000";
const TEXT_COLOR = "#e8dcc0";
const BODY_SIZE = 12;
const BODY_LINE = 22;
const PARAGRAPH_GAP = 16;
const MAX_TEXT_WIDTH = 640;
const MARGIN = 32;
const FADE_TIME = 1;

const BUTTON_WIDTH = 300;
const BUTTON_HEIGHT = 44;

const font = size => `${size}px ${PIXEL_FONT}`;

/** Breaks `text` into lines no wider than `maxWidth`, at spaces. */
function wrap(graphics, text, fontString, maxWidth) {
    const lines = [];
    let line = "";
    for (const word of text.split(/\s+/).filter(Boolean)) {
        const candidate = line ? `${line} ${word}` : word;
        if (line && graphics.measureText(candidate, fontString) > maxWidth) {
            lines.push(line);
            line = word;
        } else {
            line = candidate;
        }
    }
    if (line) lines.push(line);
    return lines;
}

/** A full-screen GameObject under the UI canvas holding `Element`. */
function createScreen(name, Element) {
    const ui = GameObject.findWithTag("ui");
    const gameObject = new GameObject(name, RectTransform, Element);
    const rt = gameObject.transform;
    if (ui) rt.setParent(ui.transform, false);
    rt.anchorMin.set(0, 0);
    rt.anchorMax.set(1, 1);
    rt.sizeDelta.set(0, 0);
    return gameObject;
}

/** A pixel-styled button centered horizontally, `offsetY` pixels below the screen's center. */
function createButton(parent, label, onClick) {
    const gameObject = new GameObject(`Button (${label})`, RectTransform, UIButton);
    const rt = gameObject.transform;
    rt.setParent(parent.transform, false);
    rt.anchorMin.set(0.5, 0.5);
    rt.anchorMax.set(0.5, 0.5);
    rt.pivot.set(0.5, 0);
    rt.sizeDelta.set(BUTTON_WIDTH, BUTTON_HEIGHT);

    const button = gameObject.getComponent(UIButton);
    Object.assign(button, {
        label,
        fontSize: BODY_SIZE,
        fontFamily: PIXEL_FONT,
        textColor: "#1d1a14",
        normalColor: "#e8dcc0",
        hoverColor: "#fff7e3",
        pressedColor: "#9c8f72",
        borderColor: "#0a0907",
        borderWidth: 3,
        cornerRadius: 0,
        onClick,
    });
    return button;
}

// ---- Title ----------------------------------------------------------------------------

const GAME_TITLE = "The Chant of Lastronaion";
const NEW_JOURNEY = "Iniciar nova jornada";

class TitleScreenElement extends UIElement {
    raycastTarget = true;
    onStart = null;
    button = null;

    start() {
        this.button = createButton(this.gameObject, NEW_JOURNEY, () => this.onStart?.());
        this.button.rectTransform.anchoredPosition.set(0, 24);
    }

    render(graphics) {
        const { x, y, w, h } = this.rect;
        graphics.fillRect(x, y, w, h, BACKGROUND);

        // As big as fits, up to 32px, in multiples of 8 so the pixel font stays crisp.
        const size = Math.max(8, Math.min(32, Math.floor((w - 2 * MARGIN) / GAME_TITLE.length / 8) * 8));
        graphics.drawText(GAME_TITLE, Math.round(x + w / 2), Math.round(y + h / 2 - 48), {
            font: font(size), color: TEXT_COLOR, align: "center", baseline: "middle",
        });
    }
}

/** The title screen; `onStart` runs when the player starts a new journey. */
export function showTitleScreen(onStart) {
    const screen = createScreen("Title Screen", TitleScreenElement);
    screen.getComponent(TitleScreenElement).onStart = onStart;
    return screen;
}

// ---- Story screens --------------------------------------------------------------------

class StoryScreenElement extends UIElement {
    raycastTarget = true;

    /** Drawn big above the text, or null. */
    heading = null;
    headingColor = TEXT_COLOR;
    /** @type {string[]} */
    paragraphs = [];
    /** Drawn big after the text ("Fim"), or null. */
    closing = null;
    /** true: the text rolls up from the bottom and stops when it's over; false: it fades in. */
    rolling = false;
    /** Pixels per second while rolling. */
    speed = 36;

    buttonLabel = "";
    onButton = null;

    #elapsed = 0;
    #layout = null;
    #layoutWidth = -1;
    #buttonY = null;
    #button = null;

    update() {
        // Real time: the game is paused under these screens.
        this.#elapsed += Time.unscaledDeltaTime;
        if (this.#buttonY === null) return;

        this.#button ??= createButton(this.gameObject, this.buttonLabel, () => this.onButton?.());
        const { y, h } = this.rect;
        this.#button.rectTransform.anchoredPosition.set(0, Math.round(this.#buttonY - (y + h / 2)));
    }

    // Lines with their height, top to bottom, wrapped to the screen's width.
    #lines(graphics, width) {
        if (this.#layout && this.#layoutWidth === width) return this.#layout;

        const maxWidth = Math.min(MAX_TEXT_WIDTH, width - 2 * MARGIN);
        const lines = [];
        const big = (text, size, color, gapAfter) => lines.push({ text, font: font(size), color, height: size + gapAfter });

        if (this.heading) big(this.heading, 24, this.headingColor, 32);
        this.paragraphs.forEach((paragraph, index) => {
            for (const text of wrap(graphics, paragraph, font(BODY_SIZE), maxWidth)) {
                lines.push({ text, font: font(BODY_SIZE), color: TEXT_COLOR, height: BODY_LINE });
            }
            if (index < this.paragraphs.length - 1) lines.push({ text: "", height: PARAGRAPH_GAP });
        });
        if (this.closing) {
            lines.push({ text: "", height: BODY_LINE * 2 });
            big(this.closing, 24, TEXT_COLOR, 0);
        }

        this.#layout = lines;
        this.#layoutWidth = width;
        return lines;
    }

    render(graphics) {
        const { x, y, w, h } = this.rect;
        const fade = Math.min(1, this.#elapsed / FADE_TIME);
        graphics.alpha = fade;
        graphics.fillRect(x, y, w, h, BACKGROUND);

        const lines = this.#lines(graphics, w);
        const total = lines.reduce((sum, line) => sum + line.height, 0);
        const centerY = y + h / 2;

        let top;
        let done;
        if (this.rolling) {
            // Starts below the screen and rolls up until the last line reaches the center.
            const last = lines[lines.length - 1];
            const stopAt = centerY - (total - last.height / 2);
            const start = y + h;
            top = Math.max(stopAt, start - Math.max(0, this.#elapsed - FADE_TIME) * this.speed);
            done = top === stopAt;
        } else {
            graphics.alpha = Math.min(1, Math.max(0, (this.#elapsed - FADE_TIME / 2) / FADE_TIME));
            top = centerY - (total + BUTTON_HEIGHT + 32) / 2;
            done = this.#elapsed >= FADE_TIME * 2;
        }

        let lineY = top;
        for (const line of lines) {
            if (line.text && lineY + line.height > y && lineY < y + h) {
                graphics.drawText(line.text, Math.round(x + w / 2), Math.round(lineY + line.height / 2), {
                    font: line.font, color: line.color, align: "center", baseline: "middle",
                });
            }
            lineY += line.height;
        }

        if (done) this.#buttonY = Math.round(lineY + 32);
    }
}

/**
 * A story screen with a button at the end.
 * @param {{ heading?: string, headingColor?: string, paragraphs: string[], closing?: string,
 *     rolling?: boolean, buttonLabel: string, onButton: () => void }} options
 */
export function showStoryScreen(name, options) {
    const screen = createScreen(name, StoryScreenElement);
    Object.assign(screen.getComponent(StoryScreenElement), options);
    return screen;
}
