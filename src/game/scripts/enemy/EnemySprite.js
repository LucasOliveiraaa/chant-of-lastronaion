import GameObject from "../../../engine/core/GameObject.js";
import Time from "../../../engine/core/Time.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Sprites from "../../../engine/assets/Sprites.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import Renderer from "../../../engine/rendering/Renderer.js";
import EnemyState from "./EnemyState.js";
import BossPersonality from "./bosses/BossPersonality.js";
import { ENEMY_SHEETS } from "./EnemySheets.js";

// Seconds a corpse lies there before fading, and how long the fade takes.
const CORPSE_TIME = 1.2;
const CORPSE_FADE = 0.6;
// Moving slower than this (pixels per second) shows the idle animation.
const WALK_THRESHOLD = 8;

const loads = new Map();

/** The sheet's sprites, by animation name: arrays of sprite ids. Loaded once per sheet. */
function loadSheet(key) {
    if (!loads.has(key)) {
        loads.set(key, (async () => {
            const definition = ENEMY_SHEETS[key];
            const sprites = Sprites.getInstance();
            const sheet = await sprites.loadSpriteSheet(definition.path, definition.path);
            const result = {};
            for (const [name, animation] of Object.entries(definition.animations)) {
                result[name] = animation.frames.map(({ x, y, w, h }, index) =>
                    sprites.defineSprite(sheet, new Vector2(x, y), new Vector2(w, h), `${key}.${name}.${index}`));
            }
            return result;
        })());
    }
    return loads.get(key);
}

// Draws an enemy from its sprite sheet (enemy/EnemySheets.js) and plays its animations. The
// sprite is drawn bigger than the body (the collider): `height` is the on-screen size of an
// idle frame, its feet on the body's bottom edge.
//
// By itself it walks or idles with the body's velocity and faces where it's going (or the
// player, standing still). play(name) runs another animation once (attack, hurt...) and then
// goes back to that; hold(name) keeps one on until release().
export default class EnemySprite extends Renderer {
    /** A key of ENEMY_SHEETS. */
    sheet = "";
    /** On-screen height of an idle frame, in pixels. */
    height = 40;
    /** Pixels the feet sit below the body's bottom edge. */
    footOffset = 2;
    /** A dead enemy's sprite: plays its death and fades away, without a body. */
    corpse = false;

    #sprites = null;
    #animation = "idle";
    #time = 0;
    #action = null;
    #held = null;
    #facingLeft = false;
    #age = 0;
    // Overrides the playing action's frame rate (play with a duration).
    #fps = null;

    get definition() {
        return ENEMY_SHEETS[this.sheet] ?? null;
    }

    get animation() {
        return this.#held ?? this.#action ?? this.#animation;
    }

    start() {
        loadSheet(this.sheet).then(sprites => { this.#sprites = sprites; });
        if (this.corpse) this.#time = 0;
    }

    /** Plays an animation once (over `duration` seconds, or at its own pace), then goes back to walking or idling. */
    play(name, duration = null) {
        const animation = this.definition?.animations[name];
        if (!animation) return;
        this.#action = name;
        this.#time = 0;
        this.#fps = duration > 0 ? animation.frames.length / duration : null;
    }

    /** Keeps an animation on (looping or on its last frame) until release(). */
    hold(name) {
        if (!this.definition?.animations[name] || this.#held === name) return;
        this.#held = name;
        this.#time = 0;
    }

    release() {
        if (this.#held === null) return;
        this.#held = null;
        this.#time = 0;
    }

    update() {
        const dt = Time.deltaTime;
        this.#time += dt;

        if (this.corpse) {
            this.#age += dt;
            if (this.#age >= CORPSE_TIME + CORPSE_FADE) this.gameObject.destroy();
            return;
        }

        const animation = this.definition?.animations[this.#action];
        if (animation && !animation.loop && this.#time >= animation.frames.length / (this.#fps ?? animation.fps)) {
            this.#action = null;
            this.#fps = null;
            this.#time = 0;
        }

        const velocity = this.gameObject.getComponent(Rigidbody)?.velocity ?? Vector2.zero();
        const walking = velocity.length() > WALK_THRESHOLD;
        const next = walking ? "walk" : "idle";
        if (next !== this.#animation && !this.#action && !this.#held) this.#time = 0;
        this.#animation = next;

        // Faces where it walks; standing, it faces the player.
        if (Math.abs(velocity.x) > 2) this.#facingLeft = velocity.x < 0;
        else {
            const player = GameObject.findWithTag("player");
            if (player) this.#facingLeft = player.transform.worldCenter.x < this.gameObject.transform.worldCenter.x;
        }
    }

    /** Flinches (bosses have no hurt animation and don't). */
    onHit() {
        if (this.definition?.animations.hurt && !this.#held) this.play("hurt");
    }

    /** Leaves its body playing the death animation where it fell. */
    onKilled() {
        if (!this.definition?.animations.death) return;
        const corpse = new GameObject(`${this.gameObject.name} (corpse)`, EnemySprite);
        const sprite = corpse.getComponent(EnemySprite);
        Object.assign(sprite, { sheet: this.sheet, height: this.height, footOffset: this.footOffset, corpse: true });
        sprite.#facingLeft = this.#facingLeft;
        sprite.#animation = "death";
        corpse.transform.worldPosition = this.gameObject.transform.worldPosition;
        corpse.transform.scale.set(this.gameObject.transform.scale.x, this.gameObject.transform.scale.y);
        // Under the living.
        sprite.sortingOrder = -1;
        const parent = this.gameObject.transform.parent;
        if (parent) corpse.transform.setParent(parent, true);
    }

    #frame() {
        const animation = this.definition?.animations[this.animation];
        const sprites = this.#sprites?.[this.animation];
        if (!animation || !sprites?.length) return null;
        const fps = this.animation === this.#action && !this.#held ? this.#fps ?? animation.fps : animation.fps;
        const step = Math.floor(this.#time * fps);
        const index = animation.loop ? step % sprites.length : Math.min(step, sprites.length - 1);
        return { rect: animation.frames[index], sprite: sprites[index] };
    }

    render(graphics) {
        const frame = this.#frame();
        const definition = this.definition;
        if (!frame || !definition) return;

        const personality = this.gameObject.getComponent(BossPersonality);
        const state = this.gameObject.getComponent(EnemyState);
        let alpha = personality ? personality.alpha : 1;
        if (state?.flashing) alpha *= 0.45;
        if (this.corpse) alpha *= Math.max(0, Math.min(1, 1 - (this.#age - CORPSE_TIME) / CORPSE_FADE));
        if (alpha <= 0) return;

        const { rect, sprite } = frame;
        const k = this.height / definition.reference;
        const w = rect.w * k;
        const h = rect.h * k;
        const { scale } = this.gameObject.transform;
        const center = scale.x / 2;
        const bottom = scale.y + this.footOffset - (personality?.lift ?? 0);
        // The character's middle (ax) over the body's middle, mirrored when facing left.
        const left = this.#facingLeft ? center - (rect.x + rect.w - rect.ax) * k : center - (rect.ax - rect.x) * k;

        graphics.alpha = alpha;
        graphics.imageSmoothing = true;
        graphics.drawSprite(sprite, left, bottom - h, w, h, this.#facingLeft);
        graphics.alpha = 1;
    }
}
