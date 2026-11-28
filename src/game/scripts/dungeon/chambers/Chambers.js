import ChamberLibrary from "./ChamberLibrary.js";
import { FLOOR_COUNT } from "../../Config.js";
import { WALL_STYLES } from "../RoomVisuals.js";

// Each definition describes one fixed 15x9 room. Walls, floor, and door openings are
// shared; these entries contain only identity, visual wall style, exits, and contents.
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
        { type: "enemy", x: 4, y: 2 },
        { type: "enemy", x: 10, y: 6 },
    ],
});

CHAMBERS.add({
    name: "pillars",
    weight: 0.25,
    wallStyle: WALL_STYLES.ROPES,
    spawns: [
        { type: "pillar", x: 3, y: 2 }, { type: "pillar", x: 4, y: 2 },
        { type: "pillar", x: 9, y: 2 }, { type: "pillar", x: 10, y: 2 },
        { type: "pillar", x: 3, y: 5 }, { type: "pillar", x: 4, y: 5 },
        { type: "pillar", x: 9, y: 5 }, { type: "pillar", x: 10, y: 5 },
        { type: "enemy", x: 6, y: 4 },
        { type: "half heart", x: 11, y: 6 },
    ],
});

CHAMBERS.add({
    name: "ledges",
    weight: 0.2,
    wallStyle: WALL_STYLES.BLOODY_WALLS,
    spawns: [
        { type: "half wall", x: 4, y: 2, rotation: 270 },
        { type: "half wall", x: 9, y: 2 },
        { type: "half wall", x: 4, y: 6, rotation: 180 },
        { type: "half wall", x: 9, y: 6, rotation: 90 },
        { type: "enemy", x: 2, y: 2 },
        { type: "enemy", x: 11, y: 6 },
    ],
    onClear: [
        { action: "spawn", type: "heart", x: 7, y: 4 },
    ],
});

CHAMBERS.add({
    name: "armory",
    weight: 0.1,
    kind: "treasure",
    floors: [2],
    wallStyle: WALL_STYLES.CRACKED_BRICKS,
    spawns: [
        { type: "pillar", x: 4, y: 2 },
        { type: "pillar", x: 10, y: 2 },
        { type: "pillar", x: 4, y: 6 },
        { type: "pillar", x: 10, y: 6 },
        { type: "chest", x: 5.5, y: 3.5 },
        { type: "chest", x: 8.5, y: 4.5 },
        { type: "heart", x: 7, y: 1.5 },
    ],
});

CHAMBERS.add({
    name: "treasury",
    weight: 0.1,
    kind: "treasure",
    wallStyle: WALL_STYLES.BRICKS,
    spawns: [
        { type: "half heart", x: 4, y: 4 },
        { type: "chest", x: 7, y: 4 },
        { type: "half heart", x: 10, y: 4 },
    ],
});

CHAMBERS.add({
    name: "boss",
    kind: "boss",
    doorVariants: "two doors",
    wallStyle: WALL_STYLES.BLOODY_WALLS,
    spawns: [
        { type: "enemy", x: 3, y: 2 },
        { type: "enemy", x: 11, y: 2 },
        { type: "enemy", x: 7, y: 6 },
    ],
    onClear: [
        { action: "spawn", type: "heart", x: 7, y: 4 },
    ],
});

CHAMBERS.add({
    name: "final boss",
    kind: "boss",
    doorVariants: "dead ends",
    floors: [FLOOR_COUNT],
    wallStyle: WALL_STYLES.CRACKED_BRICKS,
    spawns: [
        { type: "pillar", x: 3, y: 2 }, { type: "pillar", x: 11, y: 2 },
        { type: "pillar", x: 3, y: 6 }, { type: "pillar", x: 11, y: 6 },
        { type: "enemy", x: 4.5, y: 2.5 },
        { type: "enemy", x: 9.5, y: 2.5 },
        { type: "enemy", x: 4.5, y: 5.5 },
        { type: "enemy", x: 9.5, y: 5.5 },
        { type: "enemy", x: 7, y: 4 },
    ],
});

CHAMBERS.add({
    name: "exit",
    kind: "exit",
    doorVariants: "dead ends",
    wallStyle: WALL_STYLES.ROPES,
    spawns: [
        { type: "stairs", x: 7, y: 4 },
        { type: "half heart", x: 4.5, y: 4 },
        { type: "half heart", x: 9.5, y: 4 },
    ],
});

CHAMBERS.add({
    name: "hall",
    weight: 1.2,
    wallStyle: WALL_STYLES.BRICKS,
    spawns: [
        { type: "enemy", x: 4, y: 2 },
        { type: "enemy", x: 10, y: 6 },
    ],
});

CHAMBERS.add({
    name: "gallery",
    weight: 1.2,
    wallStyle: WALL_STYLES.CRACKED_BRICKS,
    spawns: [
        { type: "enemy", x: 3, y: 3 },
        { type: "enemy", x: 11, y: 5 },
    ],
});

CHAMBERS.add({
    name: "sanctum",
    weight: 0.8,
    wallStyle: WALL_STYLES.BLOODY_WALLS,
    spawns: [
        { type: "pillar", x: 9, y: 3 }, { type: "pillar", x: 10, y: 3 },
        { type: "pillar", x: 9, y: 5 }, { type: "pillar", x: 10, y: 5 },
        { type: "enemy", x: 3, y: 2 },
        { type: "enemy", x: 11, y: 2 },
        { type: "heart", x: 7, y: 4 },
        { type: "enemy", x: 3, y: 6 },
        { type: "enemy", x: 11, y: 6 },
    ],
});

CHAMBERS.add({
    name: "bend",
    weight: 1,
    wallStyle: WALL_STYLES.ROPES,
    spawns: [
        { type: "pillar", x: 8, y: 4 }, { type: "pillar", x: 9, y: 4 },
        { type: "pillar", x: 8, y: 5 }, { type: "pillar", x: 9, y: 5 },
        { type: "enemy", x: 3, y: 5 },
        { type: "enemy", x: 11, y: 6 },
        { type: "heart", x: 7, y: 6 },
    ],
});
