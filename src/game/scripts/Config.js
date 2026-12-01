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

// Developer dungeon: instead of the temple, a test room with every pickup, item and weapon
// laid out on a white square, and one door to a room with both bosses. The player can't die.
export const DEV_DUNGEON = false;

// Draws every collider and trigger (walls, doors, door barriers, player, enemies,
// projectiles, items...). Turn off for production.
export const DEBUG_VIEW = false;

// Seconds the camera takes to slide from one chamber to the next through a door.
export const ROOM_TRANSITION_DURATION = 0.45;

export const INTERACTABLE_RANGE = 50;

// The view is seen from above at an angle: a projectile flies this many pixels above the
// ground, so its collider sits that far below its sprite, on the ground, where the bodies'
// colliders (at their feet) are. Shooters fire from that height above their collider.
export const PROJECTILE_HEIGHT = 13;

// ---- Player -----------------------------------------------------------------------------

// Width and height of the player's sprite, in pixels. The collider (a circle at the feet)
// and the shadow follow it.
export const PLAYER_SIZE = 32;
// Pixels per second at speed 1 (the Speed stat multiplies it).
export const PLAYER_SPEED = 190;
// Seconds to reach full speed, and to stop. Small, but enough to feel the weight.
export const PLAYER_ACCELERATION_TIME = 0.08;
export const PLAYER_STOP_TIME = 0.06;
// Seconds of invulnerability after a hit (the player blinks).
export const PLAYER_HIT_INVULNERABILITY = 0.8;
// Seconds of invulnerability when entering a room.
export const PLAYER_ROOM_ENTRY_INVULNERABILITY = 1;
// Pixels per second the player is thrown back when hit.
export const PLAYER_HIT_KNOCKBACK = 260;

// ---- Enemies ----------------------------------------------------------------------------

// Pixels per second an enemy is thrown back by a hit (bosses don't budge).
export const ENEMY_HIT_KNOCKBACK = 170;
// Floor Difficulty Multiplier: each floor after the first multiplies the enemies' health and
// damage by it (1.3: floor 2 x1.3, floor 3 x1.69...), and their speed by a quarter of the
// increase (floor 2 x1.075). Summoned minions too.
export const FLOOR_DIFFICULTY_MULTIPLIER = 1.3;

// ---- Stats ------------------------------------------------------------------------------
// Stats are whole points: the player starts at `base`, items add or remove points (their
// `stats` in items/ItemPool.js), and points never go past `max` (the HUD paints a stat at its
// max in orange). Penalties can take a stat below its base. The HUD shows the points;
// `toValue(points)` turns them into what the game uses:
//   speed, attack, range: multipliers of walking speed, weapon damage and weapon range.
//   luck: the luck value of drop rolls (items/Luck.js), 0 to 10.
//   damageTaken: multiplier of the damage the player receives (shown only when not at base).
export const STATS = {
    luck: { base: 0, max: 10, toValue: points => Math.max(0, points) },
    speed: { base: 1, max: 6, toValue: points => Math.max(0.4, 1 + (points - 1) * 0.15) },
    attack: { base: 1, max: 10, toValue: points => Math.max(0.1, 1 + (points - 1) * 0.33) },
    range: { base: 1, max: 6, toValue: points => Math.max(0.25, 1 + (points - 1) * 0.16) },
    damageTaken: { base: 0, max: 4, toValue: points => Math.max(0, 1 + points) },
};
// Heart containers can't go past this.
export const MAX_HEART_CONTAINERS = 8;

// ---- Items on the floor -------------------------------------------------------------------

// The size of everything that lies on the floor, by name: world pixels per sprite pixel.
// Pickups and chests have their own small images; items from the item sheet are 32 px cells
// (scale 1 = one tile); weapons are 12 px icons (scale 2.5 = 30 px, about a tile).
export const ITEM_SCALES = {
    // Pickups and chests
    halfHeart: 1,
    heart: 1,
    doubleHeart: 1,
    key: 1,
    chest: 1,
    lockedChest: 1,
    // Weapons
    guitar: 2,
    drum: 2,
    flute: 2,
    // Items (items/ItemPool.js)
    luckyFoot: 1,
    luckyToe: 1,
    moreHeart: 1,
    compass: 1,
    coffee: 1,
    hourglass: 1,
    magnet: 1,
    dogfood: 1,
    demonicDice: 1,
    chalice: 1,
    luckyBlock: 1,
    diceOfOnes: 1,
    razorBlade: 1,
    devilDeal: 1,
    target: 1,
    saculHeart: 1,
    voidHole: 1,
};

// Velocity an item loses per second while sliding: higher stops it sooner.
export const ITEM_FRICTION = 8;
// Speed a projectile's hit gives an item of mass 1 (lighter ones fly further).
export const ITEM_PUSH_SPEED = 70;

// Crisp at multiples of 8px.
export const PIXEL_FONT = '"Press Start 2P", monospace';

// How many floors the temple has. Each floor is a new dungeon; the stairs lead up to the
// next one. Chambers can be limited to some floors with `floors` (dungeon/chambers/Chambers.js).
export const FLOOR_COUNT = 3;

/** How Dung lays out each dungeon (each floor). Chambers come from dungeon/chambers/Chambers.js. */
/** @type {import("./dungeon/generation/Dung").DungeonConfig} */
export const DUNGEON_CONFIG = {
    // aim: below 1 because every open door must still get a room, which overshoots.
    size: { target: 16, tolerance: 0.3, aim: 0.65 },
    // exit: the kind of room placed right behind the boss, the way up (stairs). It never
    // appears anywhere else. finalExit: the same on the last floor, instead of exit (the statue).
    boss: { distance: 5, exit: "exit", finalExit: "statue" },
    // spread: against tightly packed dungeons, steers growth away from built-up spots and
    // toward the outside. loopBias < 1: fewer extra connections between rooms.
    layout: { spread: 4, loopBias: 0.2 },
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
    [0.32, "item"],
    [0.37, "halfHeart"],
    [0.47, "heart"],
    [0.51, "key"],
    [0.73, "nothing"],
    [0.95, "chest"],
    [1.10, "lockedChest"],
];

// Killing an enemy (bosses always drop an item; summoned minions drop nothing).
export const ENEMY_DROPS = [
    [0, "nothing"],
    [0.88, "halfHeart"],
    [0.92, "key"],
    [0.975, "heart"],
    [0.99, "item"],
];

// One roll per thing inside a chest. A chest holds 1 to 3 (+1 per Lucky Toe).
export const CHEST_DROPS = [
    [0, "key"],
    [0.35, "halfHeart"],
    [0.65, "heart"],
    [0.80, "key"],
    [0.93, "item"],
];
export const LOCKED_CHEST_DROPS = [
    [0, "key"],
    [0.25, "heart"],
    [0.40, "item"],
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

// Each room of a chamber already on a floor makes another of the same chamber this many times
// as likely (any doors): 0.1 = a second is a tenth as likely, a third a hundredth.
export const ROOM_REPEAT_PENALTY = 0.1;

// Doors that need a key. Never on the way from the start to the boss, nor on the boss's own
// doors. Every door into a treasure room is locked. Off that way, a door into a dead end (a
// room with one door) is locked with LOCKED_DEAD_END_CHANCE, any other with LOCKED_DOOR_CHANCE,
// so locked rooms are mostly closed rooms.
export const LOCKED_DEAD_END_CHANCE = 0.4;
export const LOCKED_DOOR_CHANCE = 0.05;

// A locked room (behind a key door; not treasure rooms, which have their own loot) always pays
// the key back once its enemies are gone, or on entering if it has none: a chest or an item.
export const LOCKED_ROOM_REWARDS = [
    [0, "chest"],
    [0.5, "item"],
    [0.95, "lockedChest"],
];
// Added to a locked room's reward roll (and to its item's rarity roll).
export const LOCKED_ROOM_LUCK = 0.3;
// Added to a room's reward roll per point of its enemies' total health: a harder room
// rewards better (0.02 x 9 health = +0.18).
export const ROOM_REWARD_HEALTH_LUCK = 0.02;
