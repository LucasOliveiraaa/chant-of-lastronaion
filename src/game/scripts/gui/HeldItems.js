import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Prefab from "../../../engine/core/Prefab.js";
import Sprites from "../../../engine/assets/Sprites.js";
import RectTransform from "../../../engine/ui/RectTransform.js";
import UIElement from "../../../engine/ui/UIElement.js";
import PlayerState from "../player/PlayerState.js";
import { itemSpriteName, loadItemSprite } from "../items/SheetSprite.js";
import { PIXEL, PANEL_MARGIN, PANEL_SIZE } from "./Minimap.js";
import { HUD_TAG } from "./Hud.js";

// The held items, faint, on the right of the screen under the minimap: rows of icons in
// pickup order, right-aligned with the minimap.
const ICON_SIZE = 16 * PIXEL;
const GAP = 3 * PIXEL;
const PER_ROW = Math.max(1, Math.floor((PANEL_SIZE + GAP) / (ICON_SIZE + GAP)));
const OPACITY = 0.45;

class HeldItemsElement extends UIElement {
    playerState = null;

    render(graphics) {
        const items = this.playerState?.items ?? [];
        if (!items.length) return;

        const { x, y, w } = this.rect;
        const sprites = Sprites.getInstance();
        graphics.alpha = OPACITY;
        graphics.imageSmoothing = false;

        items.forEach((item, index) => {
            const name = itemSpriteName(item.index);
            if (!sprites.getSprite(name)) {
                loadItemSprite(item.index);
                return;
            }
            const column = index % PER_ROW;
            const row = Math.floor(index / PER_ROW);
            const iconX = x + w - (column + 1) * ICON_SIZE - column * GAP;
            const iconY = y + row * (ICON_SIZE + GAP);
            graphics.drawSprite(name, iconX, iconY, ICON_SIZE, ICON_SIZE);
        });
    }
}

export class HeldItemsManager extends Component {
    start() {
        const ui = GameObject.findWithTag(HUD_TAG);
        if (!ui) return;

        const gameObject = new GameObject("Held Items", RectTransform, HeldItemsElement);
        const rt = gameObject.transform;
        rt.setParent(ui.transform, false);
        rt.anchorMin.set(1, 0);
        rt.anchorMax.set(1, 0);
        rt.pivot.set(1, 0);
        rt.anchoredPosition.set(-PANEL_MARGIN, PANEL_MARGIN + PANEL_SIZE + 2 * PIXEL);
        rt.sizeDelta.set(PANEL_SIZE, 0);

        this.element = gameObject.getComponent(HeldItemsElement);
        this.update();
    }

    update() {
        if (this.element && !this.element.playerState) {
            this.element.playerState = GameObject.findWithTag("player")?.getComponent(PlayerState) ?? null;
        }
    }
}

export class HeldItemsPrefab extends Prefab {
    constructor() {
        super("Held Items", RectTransform, HeldItemsManager);
    }
}

export const HeldItems = new HeldItemsPrefab();
