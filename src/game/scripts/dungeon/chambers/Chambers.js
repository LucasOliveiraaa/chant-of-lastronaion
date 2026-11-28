import ChamberLibrary from "./ChamberLibrary.js";
import { FLOOR_COUNT } from "../../Config.js";
import { WALL_STYLES } from "../RoomVisuals.js";
import {
    Zombie, Skeleton, Ogre, Ghost, SkeletonKing,
    Heart, HalfHeart, Chest, LockedChest, RandomItem, Pillar, HalfWall, Stairs, Statue,
} from "../spawns/Spawns.js";

// Each definition describes one fixed 15x9 room. Walls, floor, and door openings are
// shared; these entries contain only identity, visual wall style, exits, and contents.
// A spawn's `type` (and an onClear spawn's) is a Prefab, from spawns/Spawns.js.
export const CHAMBERS = new ChamberLibrary();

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
        { type: HalfHeart, x: 11, y: 6 },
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
    onClear: [
        { action: "spawn", type: Heart, x: 7, y: 4 },
    ],
});

CHAMBERS.add({
    name: "armory",
    weight: 0.1,
    kind: "treasure",
    floors: [2],
    wallStyle: WALL_STYLES.CRACKED_BRICKS,
    spawns: [
        { type: Pillar, x: 4, y: 2 },
        { type: Pillar, x: 10, y: 2 },
        { type: Pillar, x: 4, y: 6 },
        { type: Pillar, x: 10, y: 6 },
        { type: Chest, x: 5.5, y: 3.5 },
        { type: LockedChest, x: 8.5, y: 4.5 },
        { type: Heart, x: 7, y: 1.5 },
        { type: RandomItem, x: 7, y: 6 },
    ],
});

CHAMBERS.add({
    name: "treasury",
    weight: 0.1,
    kind: "treasure",
    wallStyle: WALL_STYLES.BRICKS,
    spawns: [
        { type: HalfHeart, x: 4, y: 4 },
        { type: RandomItem, x: 7, y: 3 },
        { type: Chest, x: 7, y: 5 },
        { type: HalfHeart, x: 10, y: 4 },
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

// Preferred on the last floor over "boss", since it names that floor.
CHAMBERS.add({
    name: "final boss",
    kind: "boss",
    doorVariants: "two doors",
    floors: [FLOOR_COUNT],
    wallStyle: WALL_STYLES.CRACKED_BRICKS,
    spawns: [
        { type: Pillar, x: 3, y: 2 }, { type: Pillar, x: 11, y: 2 },
        { type: Pillar, x: 3, y: 6 }, { type: Pillar, x: 11, y: 6 },
        { type: SkeletonKing, x: 7, y: 4 },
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
        { type: HalfHeart, x: 9.5, y: 4 },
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
        { type: Heart, x: 7, y: 4 },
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
        { type: Heart, x: 7, y: 6 },
    ],
});
