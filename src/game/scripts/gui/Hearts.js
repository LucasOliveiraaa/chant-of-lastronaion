import Sprites from "../../../engine/assets/Sprites.js";
import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Prefab from "../../../engine/core/Prefab.js";
import RectTransform from "../../../engine/ui/RectTransform.js";
import PlayerState from "../player/PlayerState.js";
import UISprite from "../../../engine/ui/UISprite.js";
import { HUD_TAG } from "./Hud.js";
import { PIXEL } from "./Minimap.js";
import { SLOT_MARGIN, SLOT_SIZE } from "./WeaponSlot.js";

// One sprite pixel per HUD pixel (the sheet's hearts are 16 px).
const HEART_SIZE = 16 * PIXEL;
const HEARTS_PER_ROW = 8;
// Right of the weapon slot, centered on it while they fit in its height.
const START_X = SLOT_MARGIN + SLOT_SIZE + 2 * PIXEL;

function createHeart() {
    return new GameObject("Heart", RectTransform, UISprite);
}

export class HeartsManager extends Component {
    async start() {
        const sprites = Sprites.getInstance();
        const sheet = await sprites.loadSpriteSheet("assets/sprites/ui_hearts.png");
        const sps = sprites.sliceSpriteSheet(sheet, 4, 7);

        this.full = sps[0];
        this.half = sps[1];
        this.empty = sps[2];

        this.player = GameObject.findWithTag("player");
        this.ui = GameObject.findWithTag(HUD_TAG);
        this.playerState = this.player.getComponent(PlayerState);

        this.hearts = [];
    
        this.setHeartState();
    }

    update() {
        this.setHeartState();
    }

    setHeartState() {
        if (!this.playerState) return;

        // Damage multipliers can leave any fraction; show it as the next half heart, so a
        // living player never shows zero hearts. Display only: health itself is untouched.
        const health = Math.ceil(this.playerState.health * 2) / 2;

        this.heartState = [];

        let currVal = health;
        while (currVal > 0) {
            if (currVal >= 1) {
                this.heartState.push(1);
                currVal -= 1;
            }else {
                this.heartState.push(0.5);
                currVal -= 0.5;
            }
        }

        const taken = this.playerState.maxHealth - Math.ceil(health);
        for (let i = 0; i < taken; i++) {
            this.heartState.push(0);
        }

        if (this.previousHealth !== health || this.previousMax !== this.playerState.maxHealth) {
            this.previousHealth = health;
            this.previousMax = this.playerState.maxHealth;
            this.updateHearts();
        }
    }

    updateHearts() {
        if (!this.ui) return;

        for (const heart of this.hearts) {
            heart.destroy();
        }

        const rows = Math.max(1, Math.ceil(this.heartState.length / HEARTS_PER_ROW));
        const startY = SLOT_MARGIN + Math.max(0, Math.round((SLOT_SIZE - rows * HEART_SIZE) / 2));

        this.hearts = [];
        this.heartState.forEach((state, index) => {
            const heart = createHeart();
            const rt = heart.transform;
            rt.setParent(this.ui.transform, false);
            rt.anchorMin.set(0, 0);
            rt.anchorMax.set(0, 0);
            rt.pivot.set(0, 0);
            rt.anchoredPosition.set(
                START_X + (index % HEARTS_PER_ROW) * HEART_SIZE,
                startY + Math.floor(index / HEARTS_PER_ROW) * HEART_SIZE
            );
            rt.sizeDelta.set(HEART_SIZE, HEART_SIZE);
            const sprite = heart.getComponent(UISprite);
            sprite.setSprite(state === 1 ? this.full : state === 0.5 ? this.half : this.empty);
            this.hearts.push(heart);
        });
    }
}

export class HeartsPrefab extends Prefab {
    constructor() {
        super("Hearts", RectTransform, HeartsManager);
    }
}

export const Hearts = new HeartsPrefab();