/** @typedef {import("./generation/Dung").DirName} DirName */

/** @type {Readonly<Record<DirName, { dx: number, dy: number, opposite: DirName }>>} */
export const DIRECTIONS = Object.freeze({
    up: { dx: 0, dy: -1, opposite: "down" },
    right: { dx: 1, dy: 0, opposite: "left" },
    down: { dx: 0, dy: 1, opposite: "up" },
    left: { dx: -1, dy: 0, opposite: "right" },
});

export const DIR_NAMES = /** @type {DirName[]} */ (Object.keys(DIRECTIONS));
