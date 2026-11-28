// Pixel-art icons for the weapons, drawn from the maps below (one character per pixel, "."
// is transparent). Used by the weapon pickups on the floor and the HUD's weapon slot.
// To use a sprite instead, give the Weapon an `icon` (weapons/Weapon.js).

export const ICON_PIXELS = 12;

const PALETTE = {
    b: "#a0522d", // wood
    d: "#5a2e12", // dark wood
    n: "#d9b98a", // neck, light wood
    k: "#2b2420", // black
    s: "#c8c8c8", // metal
    w: "#f1ead8", // drum skin
    r: "#b3322b", // red
    y: "#e6c35c", // gold
    h: "#7a1f1a", // dark red
};

const ICONS = {
    guitar: [
        "..........kk",
        ".........knk",
        "........nnk.",
        ".......nn...",
        "......nn....",
        "..bbbnn.....",
        ".bbbbbb.....",
        "bbbkkbbb....",
        "bbbkkbbb....",
        "bbbbbbbd....",
        ".bbbbbd.....",
        "..ddd.......",
    ],
    drum: [
        "k..........k",
        ".k........k.",
        "..k......k..",
        "..wwwwwwww..",
        ".wwwwwwwwww.",
        ".rwwwwwwwwr.",
        ".rrrrrrrrrr.",
        ".ryrrryrrry.",
        ".rryryryryr.",
        ".rrryrrryrr.",
        ".hrrrrrrrrh.",
        "..hhhhhhhh..",
    ],
    flute: [
        "..........ss",
        ".........sss",
        "........sks.",
        ".......sss..",
        "......sks...",
        ".....sss....",
        "....sks.....",
        "...sss......",
        "..sks.......",
        ".sss........",
        "sss.........",
        "ss..........",
    ],
};

/** Draws the weapon's icon over the square (x, y, size). Unknown weapons get a plain mark. */
export function drawWeaponIcon(graphics, weaponName, x, y, size) {
    const rows = ICONS[weaponName];
    if (!rows) {
        graphics.fillRect(x + size / 4, y + size / 4, size / 2, size / 2, PALETTE.s);
        return;
    }
    const pixel = size / ICON_PIXELS;
    rows.forEach((row, py) => {
        for (let px = 0; px < row.length; px++) {
            const color = PALETTE[row[px]];
            if (color) graphics.fillRect(x + px * pixel, y + py * pixel, Math.ceil(pixel), Math.ceil(pixel), color);
        }
    });
}
