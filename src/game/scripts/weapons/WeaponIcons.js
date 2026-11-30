import Vector2 from "../../../engine/math/Vector2.js";
import Sprites from "../../../engine/assets/Sprites.js";

// Pixel-art fallback icons for the weapons, drawn from the maps below (one character per
// pixel, "." is transparent). Used when a weapon has no loaded sprite `icon`.
export const ICON_PIXELS = 12;

const WEAPON_ICON_SPRITES = {
    "guitar-icon": "assets/sprites/weapon_guitar.png",
    "drum-icon": "assets/sprites/weapon_drum.png",
    "flute-icon": "assets/sprites/weapon_flute.png",
};

/** Loads each weapon's icon image and registers its sprite under `<weapon>-icon`. */
export async function loadWeaponIconSheet() {
    const sprites = Sprites.getInstance();

    await Promise.all(
        Object.entries(WEAPON_ICON_SPRITES).map(async ([spriteName, path]) => {
            const sheetId = await sprites.loadSpriteSheet(path, path);
            const sheet = sprites.getSpriteSheet(sheetId);
            sprites.defineSprite(sheetId, Vector2.zero(), sheet.size.clone(), spriteName);
        })
    );
}



/** Draws a weapon's sprite (aspect-ratio preserved) or pixel-art fallback inside (x, y, width, height). */
export function renderWeaponIcon(graphics, weapon, x, y, width, height = width) {
    const sprite = weapon?.icon != null ? Sprites.getInstance().getSprite(weapon.icon) : null;
    if (sprite) {
        const { x: sw, y: sh } = sprite.size;
        if (sw > 0 && sh > 0) {
            const fit = Math.min(width / sw, height / sh);
            const dw = sw * fit;
            const dh = sh * fit;
            graphics.imageSmoothing = dw < sw || dh < sh;
            graphics.drawSprite(sprite, x + (width - dw) / 2, y + (height - dh) / 2, dw, dh);
            return;
        }
    }

    graphics.imageSmoothing = false;
    drawWeaponIcon(graphics, weapon?.name, x, y, Math.min(width, height));
}


