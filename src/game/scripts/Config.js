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

// ---- Loot -------------------------------------------------------------------------------
// Every drop (room clear, enemy kill, chest, item) rolls one luck value, like The Binding of
// Isaac's room reward:
//
//   roll = random * luck * 0.1 + pickupPercent      (random, pickupPercent: 0 to 1)
//
// with luck clamped to 0..10. Lucky Foot and Lucky Toe raise the low end (items/Luck.js).
// Each table below is a list of [from, reward], read top to bottom: the last `from` the roll
// reaches wins. Rewards: "nothing", "item" (from the item pool, by rarity), "halfHeart",
// "heart", "doubleHeart", "key", "chest", "lockedChest".

// Clearing a room that had enemies (chambers with `clearReward`, on unless they set onClear).
export const ROOM_CLEAR_REWARDS = [
    [0, "nothing"],
    [0.22, "item"],
    [0.30, "halfHeart"],
    [0.45, "heart"],
    [0.60, "key"],
    [0.80, "halfHeart"],
    [0.93, "doubleHeart"],
    [0.95, "chest"],
    [1.10, "lockedChest"],
];

// Killing an enemy (bosses always drop an item; summoned minions drop nothing).
export const ENEMY_DROPS = [
    [0, "nothing"],
    [0.78, "halfHeart"],
    [0.88, "key"],
    [0.94, "heart"],
    [0.985, "item"],
];

// One roll per thing inside a chest. A chest holds 1 to 3 (+1 per Lucky Toe).
export const CHEST_DROPS = [
    [0, "halfHeart"],
    [0.35, "heart"],
    [0.60, "key"],
    [0.85, "doubleHeart"],
    [0.92, "item"],
];
export const LOCKED_CHEST_DROPS = [
    [0, "heart"],
    [0.25, "key"],
    [0.45, "item"],
];
export const CHEST_MIN_DROPS = 1;
export const CHEST_MAX_DROPS = 3;

// The roll an item's rarity needs: an item roll picks the rarest tier it reaches, then an
// item of that tier. With no luck: 50% common, 30% uncommon, 15% rare, 5% demonic.
export const ITEM_RARITY_LUCK = {
    common: 0,
    uncommon: 0.5,
    rare: 0.8,
    demonic: 0.95,
};

// Doors that need a key. Never on the way from the start to the boss, nor on the boss's own
// doors. Every door into a treasure room is locked; any other door off that way is locked
// with this chance.
export const LOCKED_DOOR_CHANCE = 0.15;
