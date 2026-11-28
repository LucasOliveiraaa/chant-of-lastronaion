export const TILE_WIDTH = 32;

// In tiles, walls included: the outer ring of tiles is the wall, and each door is the
// middle tile of its side. Odd sizes keep the one-tile doors centered.
export const ROOM_WIDTH = 15;
export const ROOM_HEIGHT = 9;
export const DOOR_WIDTH = 1;

// Multiply the room artwork's own pixel width and height, to line it up with the tile
// grid. The art stays centered on the room; it only draws, the tiles do all the collision.
export const ROOM_ART_SCALE_X = 1.13;
export const ROOM_ART_SCALE_Y = 1.08;

// Draws every collider and trigger (walls, doors, door barriers, player, enemies,
// projectiles, items...). Turn off for production.
export const DEBUG_VIEW = true;

// Seconds the camera takes to slide from one chamber to the next through a door.
export const ROOM_TRANSITION_DURATION = 0.45;

export const INTERACTABLE_RANGE = 50;

// Crisp at multiples of 8px.
export const PIXEL_FONT = '"Press Start 2P", monospace';

// How many floors the temple has. Each floor is a new dungeon; the stairs lead up to the
// next one. Chambers can be limited to some floors with `floors` (dungeon/chambers/Chambers.js).
export const FLOOR_COUNT = 2;

/** How Dung lays out each dungeon (each floor). Chambers come from dungeon/chambers/Chambers.js. */
/** @type {import("./dungeon/generation/Dung").DungeonConfig} */
export const DUNGEON_CONFIG = {
    // aim: below 1 because every open door must still get a room, which overshoots.
    size: { target: 12, tolerance: 0.35, aim: 0.65 },
    // exit: the kind of room placed right behind the boss, the way up (stairs). It never
    // appears anywhere else. finalExit: the same on the last floor, instead of exit (the statue).
    boss: { distance: 4, exit: "exit", finalExit: "statue" },
    // spread: against tightly packed dungeons, steers growth away from built-up spots and
    // toward the outside. loopBias < 1: fewer extra connections between rooms.
    layout: { spread: 3, loopBias: 0.2 },
    kinds: {
        treasure: { max: 1 },
    },
};
