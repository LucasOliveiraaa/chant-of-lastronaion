import Component from "../../../../engine/core/Component.js";
import GameObject from "../../../../engine/core/GameObject.js";
import Time from "../../../../engine/core/Time.js";
import Vector2 from "../../../../engine/math/Vector2.js";
import Renderer from "../../../../engine/rendering/Renderer.js";
import SortingLayer from "../../../../engine/rendering/SortingLayer.js";
import EnemyState from "../EnemyState.js";
import EnemySprite from "../EnemySprite.js";
import { PIXEL_FONT } from "../../Config.js";

// What makes a boss a character besides its sprite: the lines it says, in a bubble over its
// head, and a second phase (`enraged`) below half its health. The boss's controller reads
// `enraged`, and sets `lift` (a jump) and `alpha` (vanishing), which its EnemySprite draws.

const SPEECH_FONT = `8px ${PIXEL_FONT}`;
const SPEECH_TIME = 2.4;
// Seconds between chatty lines (intro and phase lines ignore it).
const CHATTER_COOLDOWN = 4;

export default class BossPersonality extends Component {
    static requiredComponents = [EnemyState];

    /** Shown on the intro screen. */
    bossName = "";
    bossTitle = "";
    /** "ghost" or "king": how its body is drawn. */
    style = "ghost";
    /** Its lines, by moment: intro, enraged, attack, hurt. One is picked at random. */
    lines = { intro: [], enraged: [], attack: [], hurt: [] };
    /** Below this fraction of its health it's enraged. */
    enrageAt = 0.5;

    expression = "idle";
    enraged = false;
    /** Pixels above the ground (a jump). */
    lift = 0;
    /** 0 to 1 (vanishing). */
    alpha = 1;

    /** Unit vector toward the player, for the eyes. */
    look = Vector2.zero();
    time = 0;
    hurtTime = 0;
    speech = "";
    speechTime = 0;

    #lastHealth = null;
    #chatterCooldown = 0;

    get state() {
        return this.gameObject.getComponent(EnemyState);
    }

    start() {
        const speech = new GameObject("Boss Speech", SpeechRenderer);
        speech.transform.setParent(this.gameObject.transform, false);
        const speechRenderer = speech.getComponent(SpeechRenderer);
        speechRenderer.personality = this;
        speechRenderer.sortingLayer = SortingLayer.FOREGROUND + 50;
        this.#lastHealth = this.state?.health ?? null;
        this.lateUpdate();
    }

    update() {
        const dt = Time.deltaTime;
        this.time += dt;
        this.hurtTime = Math.max(0, this.hurtTime - dt);
        this.speechTime = Math.max(0, this.speechTime - dt);
        this.#chatterCooldown = Math.max(0, this.#chatterCooldown - dt);

        const player = GameObject.findWithTag("player");
        if (player) {
            const toPlayer = player.transform.worldCenter.subtract(this.gameObject.transform.worldCenter);
            if (toPlayer.length() > 0) this.look = toPlayer.normalize();
        }

        const state = this.state;
        if (!state) return;
        if (this.#lastHealth !== null && state.health < this.#lastHealth) {
            this.hurtTime = 0.18;
            if (Math.random() < 0.12) this.chatter("hurt");
        }
        this.#lastHealth = state.health;

        if (!this.enraged && state.health <= state.maxHealth * this.enrageAt) {
            this.enraged = true;
            this.say(this.#pick("enraged"));
            this.notify("Enraged", this);
        }
    }

    // Over the sprite's head (children don't inherit scale).
    lateUpdate() {
        const { scale } = this.gameObject.transform;
        const spriteHeight = this.gameObject.getComponent(EnemySprite)?.height ?? scale.y;
        for (const child of this.gameObject.transform.children) {
            if (child.gameObject.name !== "Boss Speech") continue;
            child.scale.set(scale.x, 14);
            child.position.set(0, scale.y - spriteHeight - 14 - this.lift);
        }
    }

    /** Says `text` in a bubble above its head. */
    say(text, seconds = SPEECH_TIME) {
        if (!text) return;
        this.speech = text;
        this.speechTime = seconds;
    }

    /** Says a line of the kind now and then (not more often than CHATTER_COOLDOWN). */
    chatter(kind, chance = 1) {
        if (this.#chatterCooldown > 0 || this.speechTime > 0 || Math.random() >= chance) return;
        this.#chatterCooldown = CHATTER_COOLDOWN;
        this.say(this.#pick(kind));
    }

    /** After its intro screen. */
    introduce() {
        this.say(this.#pick("intro"), 3);
        this.#chatterCooldown = CHATTER_COOLDOWN;
    }

    #pick(kind) {
        const options = this.lines?.[kind] ?? [];
        return options[Math.floor(Math.random() * options.length)] ?? "";
    }
}

// ---- Speech -------------------------------------------------------------------------------

const DARK = "#14110e";

class SpeechRenderer extends Renderer {
    personality = null;

    render(graphics) {
        const p = this.personality;
        if (!p || p.isDestroyed || p.speechTime <= 0 || !p.speech) return;
        const { scale } = this.gameObject.transform;
        const width = Math.ceil(graphics.measureText(p.speech, SPEECH_FONT)) + 10;
        const height = 16;
        const x = Math.round(scale.x / 2 - width / 2);
        graphics.alpha = Math.min(1, p.speechTime / 0.3);
        graphics.fillRect(x, -height / 2, width, height, "#f1ead8");
        graphics.strokeRect(x, -height / 2, width, height, DARK, 2);
        graphics.fillPolygon([
            new Vector2(scale.x / 2 - 4, height / 2 - 1),
            new Vector2(scale.x / 2 + 4, height / 2 - 1),
            new Vector2(scale.x / 2, height / 2 + 6),
        ], "#f1ead8");
        graphics.drawText(p.speech, scale.x / 2, 1, { font: SPEECH_FONT, color: DARK, align: "center", baseline: "middle" });
        graphics.alpha = 1;
    }
}
