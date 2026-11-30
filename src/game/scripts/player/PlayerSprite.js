import Sprites from "../../../engine/assets/Sprites.js";
import Time from "../../../engine/core/Time.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Renderer from "../../../engine/rendering/Renderer.js";
import PlayerWeapon from "./PlayerWeapon.js";
import { PLAYER_STAND_SHEET, PLAYER_WALK_SHEETS } from "./PlayerSheets.js";

let sheetsPromise = null;
let loadedSheets = null;

/** Loads the player's standing and walking sprite sheets and registers their frames once. */
export function loadPlayerSheets() {
    sheetsPromise ??= (async () => {
        const sprites = Sprites.getInstance();

        const standSheetId = await sprites.loadSpriteSheet(PLAYER_STAND_SHEET.path, PLAYER_STAND_SHEET.path);
        const stand = {};
        for (const [weaponKey, rect] of Object.entries(PLAYER_STAND_SHEET.poses)) {
            stand[weaponKey] = sprites.defineSprite(
                standSheetId,
                new Vector2(rect.x, rect.y),
                new Vector2(rect.w, rect.h),
                `player.stand.${weaponKey}`
            );
        }

        const walk = {};
        await Promise.all(
            Object.entries(PLAYER_WALK_SHEETS).map(async ([weaponKey, definition]) => {
                const sheetId = await sprites.loadSpriteSheet(definition.path, definition.path);
                const animSprites = {};
                for (const [animName, animation] of Object.entries(definition.animations)) {
                    animSprites[animName] = animation.frames.map(({ x, y, w, h }, index) =>
                        sprites.defineSprite(
                            sheetId,
                            new Vector2(x, y),
                            new Vector2(w, h),
                            `player.${weaponKey}.${animName}.${index}`
                        )
                    );
                }
                walk[weaponKey] = animSprites;
            })
        );

        loadedSheets = { stand, walk };
        return loadedSheets;
    })();

    return sheetsPromise;
}

// Draws the player from its standing and walking sheets (PlayerSheets.js), automatically
// switching sprites to match the equipped instrument in PlayerWeapon.
export default class PlayerSprite extends Renderer {
    /** On-screen height of a reference character frame, in pixels. */
    height = 42;
    /** Pixels the feet sit below the collider body's bottom edge. */
    footOffset = 0;
    opacity = 1;

    #sheets = loadedSheets;
    #animation = "idle";
    #time = 0;
    #playerWeapon = null;

    get animation() {
        return this.#animation;
    }

    start() {
        this.#playerWeapon = this.gameObject.getComponent(PlayerWeapon);
        loadPlayerSheets().then((sheets) => {
            this.#sheets = sheets;
        });
    }

    setAnimation(animation) {
        if (this.#animation === animation) return;
        this.#animation = animation;
        this.#time = 0;
    }

    update() {
        this.#time += Time.deltaTime;
    }

    #weaponKey() {
        const name = this.#playerWeapon?.weapon?.name;
        return name && PLAYER_STAND_SHEET.poses[name] ? name : "none";
    }

    #currentFrame() {
        if (!this.#sheets) return null;
        const weaponKey = this.#weaponKey();

        if (this.#animation === "idle") {
            const rect = PLAYER_STAND_SHEET.poses[weaponKey];
            const sprite = this.#sheets.stand[weaponKey];
            if (!rect || !sprite) return null;
            return { rect, sprite, reference: PLAYER_STAND_SHEET.reference };
        }

        const sheet = PLAYER_WALK_SHEETS[weaponKey] ?? PLAYER_WALK_SHEETS.none;
        const anim = sheet.animations[this.#animation];
        const sprites = this.#sheets.walk[weaponKey]?.[this.#animation];
        if (!anim || !sprites?.length) return null;

        const step = Math.floor(this.#time * anim.fps);
        const index = anim.loop ? step % sprites.length : Math.min(step, sprites.length - 1);
        return { rect: anim.frames[index], sprite: sprites[index], reference: sheet.reference };
    }

    render(graphics) {
        const frame = this.#currentFrame();
        if (!frame || this.opacity <= 0) return;

        const { rect, sprite, reference } = frame;
        const k = this.height / reference;
        const w = rect.w * k;
        const h = rect.h * k;
        const { scale } = this.gameObject.transform;
        const left = scale.x / 2 - (rect.ax - rect.x) * k;
        const top = scale.y + this.footOffset - h;

        graphics.alpha = this.opacity;
        graphics.imageSmoothing = true;
        graphics.drawSprite(sprite, left, top, w, h);
        graphics.alpha = 1;
    }
}
