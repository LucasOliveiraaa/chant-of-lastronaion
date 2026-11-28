import ChamberLibrary from "./ChamberLibrary.js";
import { FLOOR_COUNT } from "../../Config.js";
import { WALL_STYLES } from "../RoomVisuals.js";
import {
    Zombie, Skeleton, Ogre, Ghost, SkeletonKing,
    Heart, HalfHeart, Chest, LockedChest, RandomItem, Pillar, HalfWall, Stairs, Statue,
    GuitarPickup, DrumPickup, FlutePickup,
    DoubleHeart, Key, ItemPrefabs, WhiteSquare,
} from "../spawns/Spawns.js";

// Each definition describes one fixed 15x9 room. Walls, floor, and door openings are
// shared; these entries contain only identity, visual wall style, exits, and contents.
// A spawn's `type` (and an onClear spawn's) is a Prefab, from spawns/Spawns.js.
export const CHAMBERS = new ChamberLibrary();

// The journey's first room: the player arrives in the middle with no weapon, and picks one
// of the three (F). The others stay, so the choice can be changed.
CHAMBERS.add({
    name: "first start",
    kind: "start",
    floors: [1],
    wallStyle: WALL_STYLES.BRICKS,
    doors: { up: true, down: true, left: true, right: true },
    spawns: [
        { type: GuitarPickup, x: 4, y: 2 },
        { type: DrumPickup, x: 7, y: 2 },
        { type: FlutePickup, x: 10, y: 2 },
    ],
});

CHAMBERS.add({
    name: "start",
    kind: "start",
    wallStyle: WALL_STYLES.BRICKS,
    doors: { up: true, down: true, left: true, right: true },
});

CHAMBERS.add({
    name: "empty",
    weight: 0.3,
    wallStyle: WALL_STYLES.BRICKS,
});

CHAMBERS.add({
    name: "skirmish",
    weight: 0.35,
    wallStyle: WALL_STYLES.CRACKED_BRICKS,
    spawns: [
        { type: Zombie, x: 4, y: 2 },
        { type: Zombie, x: 10, y: 6 },
    ],
});

CHAMBERS.add({
    name: "pillars",
    weight: 0.25,
    wallStyle: WALL_STYLES.ROPES,
    spawns: [
        { type: Pillar, x: 3, y: 2 }, { type: Pillar, x: 4, y: 2 },
        { type: Pillar, x: 9, y: 2 }, { type: Pillar, x: 10, y: 2 },
        { type: Pillar, x: 3, y: 5 }, { type: Pillar, x: 4, y: 5 },
        { type: Pillar, x: 9, y: 5 }, { type: Pillar, x: 10, y: 5 },
        { type: Skeleton, x: 6, y: 4 },
        { type: Zombie, x: 11, y: 6 },
    ],
});

CHAMBERS.add({
    name: "ledges",
    weight: 0.2,
    wallStyle: WALL_STYLES.BLOODY_WALLS,
    spawns: [
        { type: HalfWall, x: 4, y: 2, rotation: 270 },
        { type: HalfWall, x: 9, y: 2 },
        { type: HalfWall, x: 4, y: 6, rotation: 180 },
        { type: HalfWall, x: 9, y: 6, rotation: 90 },
        { type: Zombie, x: 2, y: 2 },
        { type: Skeleton, x: 11, y: 6 },
    ],
});

CHAMBERS.add({
    name: "armory",
    weight: 0.1,
    kind: "treasure",
    floors: [2, 3],
    wallStyle: WALL_STYLES.CRACKED_BRICKS,
    spawns: [
        { type: Pillar, x: 4, y: 2 },
        { type: Pillar, x: 10, y: 2 },
        { type: Pillar, x: 4, y: 6 },
        { type: Pillar, x: 10, y: 6 },
        { type: Chest, x: 5.5, y: 3.5 },
        { type: LockedChest, x: 8.5, y: 4.5 },
        { type: RandomItem, x: 7, y: 6 },
    ],
});

CHAMBERS.add({
    name: "treasury",
    weight: 0.1,
    kind: "treasure",
    wallStyle: WALL_STYLES.BRICKS,
    spawns: [
        { type: RandomItem, x: 7, y: 3 },
        { type: Chest, x: 7, y: 5 },
    ],
});

// Every floor's boss but the last's. A boss chamber has two doors: one in, and one to the
// room behind it (the stairs up, or the statue on the last floor).
CHAMBERS.add({
    name: "boss",
    kind: "boss",
    doorVariants: "two doors",
    wallStyle: WALL_STYLES.BLOODY_WALLS,
    spawns: [
        { type: Ghost, x: 7, y: 4 },
    ],
    onClear: [
        { action: "spawn", type: Heart, x: 7, y: 4 },
    ],
});

// The floor before the last: the Skeleton King. Preferred over "boss", since it names its floor.
CHAMBERS.add({
    name: "king's crypt",
    kind: "boss",
    doorVariants: "two doors",
    floors: [FLOOR_COUNT - 1],
    wallStyle: WALL_STYLES.CRACKED_BRICKS,
    spawns: [
        { type: Pillar, x: 3, y: 2 }, { type: Pillar, x: 11, y: 2 },
        { type: Pillar, x: 3, y: 6 }, { type: Pillar, x: 11, y: 6 },
        { type: SkeletonKing, x: 7, y: 4 },
    ],
});

// The last floor: both at once, the Ghost and the Skeleton King, in an open room (pillars
// only in the corners, so the Ghost's beams have room).
CHAMBERS.add({
    name: "final boss",
    kind: "boss",
    doorVariants: "two doors",
    floors: [FLOOR_COUNT],
    wallStyle: WALL_STYLES.BLOODY_WALLS,
    spawns: [
        { type: Pillar, x: 2, y: 2 }, { type: Pillar, x: 12, y: 2 },
        { type: Pillar, x: 2, y: 6 }, { type: Pillar, x: 12, y: 6 },
        { type: Ghost, x: 5, y: 3 },
        { type: SkeletonKing, x: 9, y: 5 },
    ],
});

// Right behind the boss on every floor but the last, and nowhere else.
CHAMBERS.add({
    name: "exit",
    kind: "exit",
    doorVariants: "dead ends",
    wallStyle: WALL_STYLES.ROPES,
    spawns: [
        { type: Stairs, x: 7, y: 4 },
        { type: HalfHeart, x: 4.5, y: 4 },
    ],
});

// Right behind the boss on the last floor, and nowhere else. Touching the statue ends the game.
CHAMBERS.add({
    name: "statue",
    kind: "statue",
    doorVariants: "dead ends",
    wallStyle: WALL_STYLES.BRICKS,
    spawns: [
        { type: Statue, x: 7, y: 4 },
    ],
});

CHAMBERS.add({
    name: "hall",
    weight: 1.2,
    wallStyle: WALL_STYLES.BRICKS,
    spawns: [
        { type: Zombie, x: 4, y: 2 },
        { type: Ogre, x: 10, y: 6 },
    ],
});

CHAMBERS.add({
    name: "gallery",
    weight: 1.2,
    wallStyle: WALL_STYLES.CRACKED_BRICKS,
    spawns: [
        { type: Skeleton, x: 3, y: 3 },
        { type: Skeleton, x: 11, y: 5 },
    ],
});

CHAMBERS.add({
    name: "sanctum",
    weight: 0.8,
    wallStyle: WALL_STYLES.BLOODY_WALLS,
    spawns: [
        { type: Pillar, x: 9, y: 3 }, { type: Pillar, x: 10, y: 3 },
        { type: Pillar, x: 9, y: 5 }, { type: Pillar, x: 10, y: 5 },
        { type: Zombie, x: 3, y: 2 },
        { type: Skeleton, x: 11, y: 2 },
        { type: Ogre, x: 3, y: 6 },
        { type: Zombie, x: 11, y: 6 },
    ],
});

CHAMBERS.add({
    name: "bend",
    weight: 1,
    wallStyle: WALL_STYLES.ROPES,
    spawns: [
        { type: Pillar, x: 8, y: 4 }, { type: Pillar, x: 9, y: 4 },
        { type: Pillar, x: 8, y: 5 }, { type: Pillar, x: 9, y: 5 },
        { type: Ogre, x: 3, y: 5 },
        { type: Skeleton, x: 11, y: 6 },
        { type: Zombie, x: 6, y: 2 },
    ],
});

// ---- More rooms ---------------------------------------------------------------------------
// Entry tiles are kept free: the player arrives on (7, 1), (7, 7), (1, 4) or (13, 4).

// Skeletons in the four corners, pillars in the middle to hide behind.
CHAMBERS.add({
    name: "crossfire",
    weight: 0.9,
    wallStyle: WALL_STYLES.CRACKED_BRICKS,
    spawns: [
        { type: Pillar, x: 6, y: 3 }, { type: Pillar, x: 8, y: 3 },
        { type: Pillar, x: 6, y: 5 }, { type: Pillar, x: 8, y: 5 },
        { type: Skeleton, x: 2, y: 1 }, { type: Skeleton, x: 12, y: 1 },
        { type: Skeleton, x: 2, y: 7 }, { type: Skeleton, x: 12, y: 7 },
    ],
});

// Many zombies, nowhere to hide.
CHAMBERS.add({
    name: "horde",
    weight: 0.8,
    wallStyle: WALL_STYLES.BLOODY_WALLS,
    spawns: [
        { type: Zombie, x: 3, y: 2 }, { type: Zombie, x: 11, y: 2 },
        { type: Zombie, x: 3, y: 6 }, { type: Zombie, x: 11, y: 6 },
        { type: Zombie, x: 5, y: 4 }, { type: Zombie, x: 9, y: 4 },
    ],
});

// Two ogres with a skeleton keeping its distance behind them.
CHAMBERS.add({
    name: "brutes",
    weight: 0.6,
    wallStyle: WALL_STYLES.ROPES,
    spawns: [
        { type: Ogre, x: 4, y: 2 },
        { type: Ogre, x: 10, y: 6 },
        { type: Skeleton, x: 11, y: 2 },
    ],
});

// Rows of pillars: zombies come through the gaps, a skeleton shoots between them.
CHAMBERS.add({
    name: "colonnade",
    weight: 0.8,
    wallStyle: WALL_STYLES.BRICKS,
    spawns: [
        { type: Pillar, x: 3, y: 2 }, { type: Pillar, x: 5, y: 2 }, { type: Pillar, x: 9, y: 2 }, { type: Pillar, x: 11, y: 2 },
        { type: Pillar, x: 3, y: 6 }, { type: Pillar, x: 5, y: 6 }, { type: Pillar, x: 9, y: 6 }, { type: Pillar, x: 11, y: 6 },
        { type: Zombie, x: 4, y: 4 }, { type: Zombie, x: 10, y: 4 },
        { type: Skeleton, x: 7, y: 3 },
    ],
});

// Half walls around the middle; zombies rush in from the corners.
CHAMBERS.add({
    name: "ambush",
    weight: 0.7,
    wallStyle: WALL_STYLES.CRACKED_BRICKS,
    spawns: [
        { type: HalfWall, x: 6, y: 3 },
        { type: HalfWall, x: 8, y: 3, rotation: 90 },
        { type: HalfWall, x: 8, y: 5, rotation: 180 },
        { type: HalfWall, x: 6, y: 5, rotation: 270 },
        { type: Zombie, x: 2, y: 2 }, { type: Zombie, x: 12, y: 2 },
        { type: Zombie, x: 2, y: 6 }, { type: Zombie, x: 12, y: 6 },
    ],
});

// A breather: nothing but pillars.
CHAMBERS.add({
    name: "quiet",
    weight: 0.25,
    wallStyle: WALL_STYLES.ROPES,
    spawns: [
        { type: Pillar, x: 4, y: 3 }, { type: Pillar, x: 10, y: 3 },
        { type: Pillar, x: 4, y: 5 }, { type: Pillar, x: 10, y: 5 },
    ],
});

// Deeper floors only.

CHAMBERS.add({
    name: "ossuary",
    weight: 1,
    floors: [2, 3],
    wallStyle: WALL_STYLES.BLOODY_WALLS,
    spawns: [
        { type: Skeleton, x: 3, y: 2 }, { type: Skeleton, x: 11, y: 2 },
        { type: Ogre, x: 7, y: 4 },
        { type: Zombie, x: 3, y: 6 }, { type: Zombie, x: 11, y: 6 },
    ],
});

CHAMBERS.add({
    name: "gauntlet",
    weight: 0.8,
    floors: [2, 3],
    wallStyle: WALL_STYLES.CRACKED_BRICKS,
    spawns: [
        { type: Pillar, x: 5, y: 1 }, { type: Pillar, x: 5, y: 2 }, { type: Pillar, x: 5, y: 3 },
        { type: Pillar, x: 9, y: 5 }, { type: Pillar, x: 9, y: 6 }, { type: Pillar, x: 9, y: 7 },
        { type: Ogre, x: 3, y: 6 }, { type: Ogre, x: 11, y: 2 },
        { type: Skeleton, x: 7, y: 4 },
    ],
});

CHAMBERS.add({
    name: "catacomb",
    weight: 0.8,
    floors: [2, 3],
    wallStyle: WALL_STYLES.ROPES,
    spawns: [
        { type: HalfWall, x: 4, y: 2, rotation: 180 }, { type: HalfWall, x: 10, y: 2, rotation: 180 },
        { type: HalfWall, x: 4, y: 6 }, { type: HalfWall, x: 10, y: 6 },
        { type: Skeleton, x: 4, y: 1 }, { type: Skeleton, x: 10, y: 7 },
        { type: Zombie, x: 3, y: 3 }, { type: Zombie, x: 11, y: 5 }, { type: Zombie, x: 7, y: 2 },
    ],
});

// ---- Developer dungeon (Config.js DEV_DUNGEON) ---------------------------------------------
// Never in the temple. The workshop has every weapon, pickup, chest and item on a white
// square (the middle row is left free to walk); its one door leads to the arena.

const ITEM_IDS = Object.keys(ItemPrefabs);

CHAMBERS.add({
    name: "dev workshop",
    kind: "dev",
    dev: true,
    wallStyle: WALL_STYLES.BRICKS,
    doors: { up: false, down: false, left: false, right: true },
    spawns: [
        { type: WhiteSquare, x: 7, y: 4 },
        { type: GuitarPickup, x: 2, y: 2 }, { type: DrumPickup, x: 3, y: 2 }, { type: FlutePickup, x: 4, y: 2 },
        { type: HalfHeart, x: 6, y: 2 }, { type: Heart, x: 7, y: 2 }, { type: DoubleHeart, x: 8, y: 2 },
        { type: Key, x: 10, y: 2 }, { type: Key, x: 11, y: 2 }, { type: Key, x: 12, y: 2 },
        { type: Chest, x: 3, y: 3 }, { type: LockedChest, x: 5, y: 3 }, { type: RandomItem, x: 9, y: 3 },
        // Every item, two rows from the bottom-left.
        ...ITEM_IDS.map((id, index) => ({ type: ItemPrefabs[id], x: 2 + (index % 9), y: 5 + Math.floor(index / 9) })),
    ],
});

CHAMBERS.add({
    name: "dev arena",
    kind: "boss",
    dev: true,
    wallStyle: WALL_STYLES.BLOODY_WALLS,
    doors: { up: false, down: false, left: true, right: false },
    clearReward: false,
    spawns: [
        { type: Ghost, x: 5, y: 3 },
        { type: SkeletonKing, x: 10, y: 5 },
    ],
});
