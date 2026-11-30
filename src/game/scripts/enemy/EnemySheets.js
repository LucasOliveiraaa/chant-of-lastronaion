// How each enemy sprite sheet (assets/sprites, 1024 x 1024) is sliced into animations.
//
// The sheets aren't a strict grid: rows hold 2 to 8 frames spread evenly across the width, and
// some frames spill into their neighbours (a thrown bone, a laser, a slash). So each frame is
// its own rect, [x0, x1] in a row [y0, y1], optionally with `ax`: the x of the character's
// middle in the sheet when the frame's middle isn't it (an effect off to one side). A frame is
// drawn with its bottom on the enemy's feet and `ax` over its middle, at the size given by the
// sheet's `height` (see EnemySprite), so frames of any width line up.
//
// Every sheet's characters face right.

/** Frames of one row: cells as [x0, x1] or [x0, x1, ax]. */
function row(y0, y1, cells) {
    return cells.map(([x0, x1, ax]) => ({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, ax: ax ?? (x0 + x1) / 2 }));
}

// Cells of a row of n frames spread across the 1024 px width.
function even(n, pick = null) {
    const width = 1024 / n;
    const cells = Array.from({ length: n }, (_, i) => [Math.round(i * width), Math.round((i + 1) * width)]);
    return pick ? pick.map(i => cells[i]) : cells;
}

// The layout most sheets share: idle (4), walk (4), attack (4), hurt (2), death (3).
function standard(path, rows, { attack = even(4), extra = {} } = {}) {
    return {
        path,
        // Sheet pixels from the top of an idle frame to the feet: what `height` scales.
        reference: rows[0][1] - rows[0][0],
        animations: {
            idle: { frames: row(...rows[0], even(4)), fps: 5, loop: true },
            walk: { frames: row(...rows[1], even(4)), fps: 8, loop: true },
            attack: { frames: row(...rows[2], attack), fps: 10, loop: false },
            hurt: { frames: row(...rows[3], [[236, 516, 384], [516, 780, 640]]), fps: 10, loop: false },
            death: { frames: row(...rows[4], even(3)), fps: 6, loop: false },
            ...extra,
        },
    };
}

export const ENEMY_SHEETS = {
    zombie: standard("assets/sprites/enemy_zombie.png", [[24, 210], [232, 416], [416, 620], [642, 825], [841, 1021]]),

    skeleton: standard("assets/sprites/enemy_skeleton.png", [[27, 211], [211, 410], [425, 620], [633, 825], [827, 1016]], {
        // The second frame's bone flies off to the right: cut before it.
        attack: [[0, 256], [256, 480], [552, 736], [768, 1024]],
    }),

    ogre: standard("assets/sprites/enemy_ogre.png", [[22, 225], [232, 423], [432, 640], [640, 840], [850, 1019]]),

    miniSkeleton: standard("assets/sprites/enemy_mini_skeleton.png", [[50, 185], [262, 391], [451, 602], [648, 833], [864, 1014]]),

    ghost: (() => {
        const sheet = standard("assets/sprites/enemy_ghost.png", [[22, 227], [235, 415], [439, 617], [632, 831], [831, 1015]]);
        const attackRow = [439, 617];
        // Its attack row holds three poses: casting, the laser, the dash. The laser pose is cut
        // at the hand: the game draws its own beam (a hazard across the room).
        Object.assign(sheet.animations, {
            cast: { frames: row(...attackRow, [[0, 256]]), fps: 1, loop: true },
            laser: { frames: row(...attackRow, [[256, 448, 380]]), fps: 1, loop: true },
            dash: { frames: row(...attackRow, [[797, 1000]]), fps: 1, loop: true },
        });
        delete sheet.animations.attack;
        return sheet;
    })(),

    skeletonKing: (() => {
        const rows = [[12, 163], [166, 311], [311, 470], [470, 635], [643, 840], [856, 1013]];
        return {
            path: "assets/sprites/enemy_skeleton_king.png",
            reference: rows[0][1] - rows[0][0],
            animations: {
                idle: { frames: row(...rows[0], even(8)), fps: 8, loop: true },
                walk: { frames: row(...rows[1], even(8)), fps: 10, loop: true },
                // Raises his mace and calls (minions, bone rain).
                summon: { frames: row(...rows[2], even(6, [0, 1, 2])), fps: 6, loop: false },
                // Wind up, two slashes, follow through.
                swing: { frames: row(...rows[3], [[8, 167], [168, 311], [320, 560, 435], [548, 712, 625], [712, 853, 790], [853, 1010]]), fps: 10, loop: false },
                // Up into the air.
                leap: { frames: row(...rows[4], [[20, 170], [180, 320]]), fps: 4, loop: false },
                // Lands: the ground bursts, then he rises.
                slam: { frames: row(...rows[4], [[317, 530, 430], [525, 725, 625], [728, 853, 790], [853, 1010]]), fps: 8, loop: false },
                death: { frames: row(...rows[5], even(6)), fps: 6, loop: false },
            },
        };
    })(),
};

// The skeleton's bone, in its attack row: its projectile.
export const BONE_SPRITE = { path: "assets/sprites/enemy_skeleton.png", x: 482, y: 504, w: 69, h: 23 };
