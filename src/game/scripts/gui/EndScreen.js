import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Prefab from "../../../engine/core/Prefab.js";
import RectTransform from "../../../engine/ui/RectTransform.js";
import UIElement from "../../../engine/ui/UIElement.js";
import DungeonManager from "../dungeon/DungeonManager.js";
import { PIXEL_FONT } from "../Config.js";

const TITLE = "Fim";
const SUBTITLE = "Obrigado por jogar!";
const FADE_TIME = 1.2;

// Covers the screen once the game has ended (DungeonManager.endGame: the statue was touched).
class EndScreenElement extends UIElement {
    shownAt = null;

    render(graphics) {
        if (!DungeonManager.instance?.gameEnded) {
            this.shownAt = null;
            return;
        }
        // Real time: the game is paused by then.
        this.shownAt ??= performance.now();
        const fade = Math.min(1, (performance.now() - this.shownAt) / 1000 / FADE_TIME);

        const { x, y, w, h } = this.rect;
        graphics.alpha = fade;
        graphics.fillRect(x, y, w, h, "#000000");
        graphics.drawText(TITLE, Math.round(x + w / 2), Math.round(y + h / 2 - 16), {
            font: `32px ${PIXEL_FONT}`, color: "#f2ead3", align: "center", baseline: "middle",
        });
        graphics.drawText(SUBTITLE, Math.round(x + w / 2), Math.round(y + h / 2 + 32), {
            font: `16px ${PIXEL_FONT}`, color: "#8d8676", align: "center", baseline: "middle",
        });
    }
}

export class EndScreenManager extends Component {
    start() {
        const ui = GameObject.findWithTag("ui");
        if (!ui) return;

        const gameObject = new GameObject("End Screen", RectTransform, EndScreenElement);
        const rt = gameObject.transform;
        rt.setParent(ui.transform, false);
        rt.anchorMin.set(0, 0);
        rt.anchorMax.set(1, 1);
        rt.sizeDelta.set(0, 0);
    }
}

export class EndScreenPrefab extends Prefab {
    constructor() {
        super("End Screen", RectTransform, EndScreenManager);
    }
}

export const EndScreen = new EndScreenPrefab();
