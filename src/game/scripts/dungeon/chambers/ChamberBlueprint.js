import { DIR_NAMES } from "../Directions.js";
import { findSpawn } from "../spawns/Spawns.js";
import { findClearAction, clearActionNames } from "./ClearActions.js";
import { isWallStyle, WALL_STYLES } from "../RoomVisuals.js";
import {
    ROOM_WIDTH,
    ROOM_HEIGHT,
    FLOOR_COUNT,
} from "../../Config.js";

/** @typedef {import("../generation/Dung").DirName} DirName */
/** @typedef {import("../spawns/Spawns").SpawnDefinition} SpawnDefinition */
/** @typedef {import("../../../../engine/core/Prefab.js").default} Prefab */
/**
 * A spawn point in tile coordinates. Decimals place objects between tile centers.
 * @typedef {{ type: Prefab, x: number, y: number, rotation?: number }} SpawnEntry
 */
/**
 * @typedef {{ x: number, y: number, index: number, spawn: SpawnDefinition, trigger: "enter" | "clear", rotation: TileRotation }} SpawnPoint
 * @typedef {{ name: string, action: import("./ClearActions.js").ClearAction, data: unknown }} CompiledClearAction
 */
/**
 * What a chamber author writes. Room structure is shared; templates only describe contents,
 * identity, style, and exits.
 * @typedef {object} ChamberTemplate
 * @property {string} name
 * @property {SpawnEntry[]} [spawns]
 * @property {{ action: string, [key: string]: unknown }[]} [onClear]
 * @property {boolean} [dev] Only for the developer dungeon (Config.js DEV_DUNGEON), never in the temple.
 * @property {boolean} [clearReward] Drops a luck-rolled reward (Config.js ROOM_CLEAR_REWARDS) when
 *     its enemies are defeated. Default: on, unless the chamber sets its own onClear.
 * @property {number | number[]} [floors]
 * @property {number} [weight]
 * @property {string} [kind]
 * @property {string} [wallStyle]
 * @property {Record<DirName, boolean>} [doors] A fixed set of cardinal exits.
 * @property {"all" | "variants" | "dead ends" | "two doors"} [doorVariants] Variants for generated rooms.
 */

const DOOR_VARIANTS = Object.freeze({
    all: () => [doorMask(DIR_NAMES)],
    variants: () => {
        const sets = [];
        for (let mask = 1; mask < 1 << DIR_NAMES.length; mask++) {
            sets.push(doorMask(DIR_NAMES.filter((_, index) => mask & (1 << index))));
        }
        return sets;
    },
    "dead ends": () => DIR_NAMES.map(direction => doorMask([direction])),
    "two doors": () => DIR_NAMES.flatMap((direction, index) =>
        DIR_NAMES.slice(index + 1).map(other => doorMask([direction, other]))
    ),
});

function doorMask(openDirections) {
    return Object.fromEntries(DIR_NAMES.map(direction => [direction, openDirections.includes(direction)]));
}

function normalizeRotation(rotation) {
    if (!Number.isFinite(rotation) || rotation % 90 !== 0) return null;
    return ((rotation % 360) + 360) % 360;
}

function parseDoors(template) {
    if (template.doors !== undefined && template.doorVariants !== undefined) {
        throw new Error(`Chamber "${template.name}": use either fixed doors or doorVariants, not both.`);
    }
    if (template.doors === undefined) {
        const variantName = template.doorVariants ?? (template.kind === "start" ? "all" : template.kind === "exit" ? "dead ends" : "variants");
        const variants = DOOR_VARIANTS[variantName];
        if (!variants) {
            throw new Error(`Chamber "${template.name}": doorVariants must be ${Object.keys(DOOR_VARIANTS).map(name => `"${name}"`).join(", ")}.`);
        }
        return variants();
    }

    if (!template.doors || typeof template.doors !== "object" || Array.isArray(template.doors)) {
        throw new Error(`Chamber "${template.name}": doors must set up, down, left, and right to booleans.`);
    }
    for (const direction of DIR_NAMES) {
        if (typeof template.doors[direction] !== "boolean") {
            throw new Error(`Chamber "${template.name}": doors.${direction} must be a boolean.`);
        }
    }
    return [Object.fromEntries(DIR_NAMES.map(direction => [direction, template.doors[direction]]))];
}

/** One fixed-size room with a shared tile layout and chamber-specific properties. */
export default class ChamberBlueprint {
    /** @type {number} */ id;
    /** @type {string} */ name;
    /** @type {string} */ template;
    /** @type {string} */ kind;
    /** @type {number} */ weight;
    /** @type {Record<DirName, boolean>} */ doors;
    /** @type {string} */ wallStyle;
    /** @type {SpawnPoint[]} */ spawns;
    /** @type {CompiledClearAction[]} */ clearActions;
    /** @type {number[] | null} */ floors;
    /** @type {boolean} */ clearReward;
    /** @type {boolean} */ dev;

    /**
     * @param {number} id
     * @param {ChamberTemplate} template
     * @param {Record<DirName, boolean>} doors
     */
    constructor(id, template, doors) {
        this.id = id;
        this.template = template.name;
        this.kind = template.kind ?? "normal";
        this.dev = template.dev === true;
        this.weight = template.weight ?? 1;
        this.floors = parseFloors(template);
        this.wallStyle = template.wallStyle ?? WALL_STYLES.BRICKS;
        if (!isWallStyle(this.wallStyle)) {
            throw new Error(`Chamber "${template.name}": wallStyle must be one of ${Object.values(WALL_STYLES).map(style => `"${style}"`).join(", ")}.`);
        }

        this.doors = doors;
        this.name = `${template.name} [${DIR_NAMES.filter(direction => doors[direction]).join(" ") || "no doors"}]`;
        this.spawns = this.#buildSpawns(template);
        this.clearActions = this.#buildClearActions(template);
        this.clearReward = template.clearReward ?? this.clearActions.length === 0;
        if (typeof this.clearReward !== "boolean") {
            throw new Error(`Chamber "${template.name}": clearReward must be true or false.`);
        }
    }

    static doorVariantsFor(template) {
        return parseDoors(template);
    }

    get width() {
        return ROOM_WIDTH;
    }

    get height() {
        return ROOM_HEIGHT;
    }

    get doorCount() {
        return DIR_NAMES.filter(direction => this.doors[direction]).length;
    }

    get hasEnemies() {
        return this.spawns.some(point => point.trigger === "enter" && point.spawn.category === "enemy");
    }

    allowsFloor(floor) {
        return this.floors === null || this.floors.includes(floor);
    }

    /** @param {"enter" | "clear"} [trigger] */
    spawnPoints(trigger) {
        return trigger ? this.spawns.filter(point => point.trigger === trigger) : this.spawns;
    }

    #buildSpawns(template) {
        return (template.spawns ?? []).map((entry, index) =>
            this.#spawnPoint(entry, index, "enter", message => {
                throw new Error(`Chamber "${template.name}", spawn ${index + 1}: ${message}`);
            })
        );
    }

    #spawnPoint(entry, index, trigger, fail) {
        const { type, x, y, rotation = 0 } = entry ?? {};
        const spawn = findSpawn(type);
        if (!spawn) fail(`unknown type ${describe(type)}: type must be a Prefab, like Zombie or Heart (import them from dungeon/spawns/Spawns.js).`);
        if (spawn.prefab.summonOnly) fail(`"${spawn.name}" can't be placed in a chamber; only summoned.`);
        if (!Number.isFinite(x) || !Number.isFinite(y)) fail(`x and y must be numbers (got x: ${x}, y: ${y}).`);
        const normalizedRotation = normalizeRotation(rotation);
        if (normalizedRotation === null) fail(`rotation ${JSON.stringify(rotation)} must be 0, 90, 180, or 270 degrees clockwise.`);

        // The outer ring of tiles is the wall; decimals may sit between interior tiles.
        if (x < 1 || x > ROOM_WIDTH - 2 || y < 1 || y > ROOM_HEIGHT - 2) {
            fail(`"${spawn.name}" at column ${x}, row ${y} is on a room wall; it needs room interior.`);
        }
        return { x, y, index, spawn, trigger, rotation: normalizedRotation };
    }

    #buildClearActions(template) {
        const entries = template.onClear ?? [];
        if (!Array.isArray(entries)) {
            throw new Error(`Chamber "${template.name}": onClear must be a list, like [{ action: "spawn", type: Chest, x: 7, y: 4 }].`);
        }

        return entries.map((entry, index) => {
            const fail = message => { throw new Error(`Chamber "${template.name}", onClear ${index + 1}: ${message}`); };
            const action = findClearAction(entry?.action);
            if (!action) fail(`unknown action ${JSON.stringify(entry?.action)}. Use one of: ${clearActionNames().map(name => `"${name}"`).join(", ")}.`);

            const spawnPoint = spawnEntry => {
                const point = this.#spawnPoint(spawnEntry, this.spawns.length, "clear", fail);
                this.spawns.push(point);
                return point.index;
            };
            return { name: entry.action, action, data: action.compile?.(entry, { fail, spawnPoint }) };
        });
    }
}

function describe(value) {
    return typeof value === "string" ? `"${value}"` : String(value?.name ?? value);
}

function parseFloors(template) {
    if (template.floors === undefined) return null;
    const floors = Array.isArray(template.floors) ? template.floors : [template.floors];
    if (floors.length === 0) throw new Error(`Chamber "${template.name}": floors is empty. Leave it out to allow every floor.`);
    for (const floor of floors) {
        if (!Number.isInteger(floor) || floor < 1) {
            throw new Error(`Chamber "${template.name}": floors must be whole numbers from 1 (got ${JSON.stringify(floor)}).`);
        }
    }
    const beyond = floors.filter(floor => floor > FLOOR_COUNT);
    if (beyond.length) {
        console.warn(`Chamber "${template.name}": the temple has ${FLOOR_COUNT} floors, so floor ${beyond.join(", ")} never happens.`);
    }
    return [...new Set(floors)].sort((a, b) => a - b);
}
