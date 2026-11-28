import ChamberBlueprint from "./ChamberBlueprint.js";
import { Stairs, Statue } from "../spawns/Spawns.js";
import { ROOM_REPEAT_PENALTY } from "../../Config.js";

export const EXIT_KIND = "exit";
export const STATUE_KIND = "statue";

// Rooms placed only right behind a boss, as dead ends: what each must contain.
const EXIT_KINDS = Object.freeze({
    [EXIT_KIND]: { prefab: Stairs, what: "stairs" },
    [STATUE_KIND]: { prefab: Statue, what: "statue" },
});

// Turns authored chamber properties into the directional room variants consumed by Dung.
export default class ChamberLibrary {
    /** @type {ChamberBlueprint[]} */
    blueprints = [];
    /** @type {Map<number, { id: number, doors: Record<string, boolean>, weight: number, kind: string, priority?: number, blueprint: ChamberBlueprint }>} */
    rooms = new Map();
    /** @type {ChamberBlueprint[]} */
    starts = [];

    #floorRooms = new Map();

    /** Rooms available on a floor; a floor's own boss and start rooms are preferred by Dung. */
    roomsForFloor(floor) {
        if (!this.#floorRooms.has(floor)) {
            const rooms = new Map();
            for (const room of this.rooms.values()) {
                const { blueprint } = room;
                if (!blueprint.allowsFloor(floor) || blueprint.dev) continue;
                // A boss or start room made for a floor replaces the general ones there; other
                // rooms made for a floor only join the pool, for variety.
                const replaces = blueprint.floors && (blueprint.kind === "boss" || blueprint.kind === "start");
                rooms.set(room.id, { ...room, priority: replaces ? 1 : 0 });
            }
            this.#floorRooms.set(floor, rooms);
        }
        return this.#floorRooms.get(floor);
    }

    /**
     * What Dung generates a floor from. Behind the boss, every floor but the last gets a
     * `boss.exit` room (the stairs up) and the last floor a `boss.finalExit` room (the
     * statue). Both kinds only ever appear there: the one that isn't this floor's is left
     * out of the floor's rooms, and Dung never places the other anywhere but behind a boss.
     * @returns {{ rooms: Map<number, object>, config: import("../generation/Dung").DungeonConfig }}
     */
    floorPlan(floor, config, floorCount) {
        if (!config.boss) return { rooms: this.roomsForFloor(floor), config };

        const { finalExit, ...boss } = config.boss;
        const exit = floor >= floorCount ? finalExit : boss.exit;
        const exitKinds = [boss.exit, finalExit].filter(Boolean);
        const rooms = new Map([...this.roomsForFloor(floor)].filter(([, room]) =>
            !exitKinds.includes(room.kind) || room.kind === exit
        ));
        return { rooms, config: { ...config, boss: { ...boss, exit }, weightModifier: this.#variety(config.weightModifier) } };
    }

    // Each room of a chamber already on the floor makes another of it ROOM_REPEAT_PENALTY times
    // as likely, whatever its doors: more different rooms per floor.
    #variety(inner) {
        return context => {
            const template = this.rooms.get(context.room)?.blueprint.template;
            let repeats = 0;
            for (const [id, count] of context.placed) {
                if (this.rooms.get(id)?.blueprint.template === template) repeats += count;
            }
            return Math.pow(ROOM_REPEAT_PENALTY, repeats) * (inner?.(context) ?? 1);
        };
    }

    startRoomFor(floor) {
        const own = this.starts.filter(blueprint => blueprint.floors?.includes(floor));
        const pool = own.length ? own : this.starts.filter(blueprint => blueprint.floors === null);
        if (pool.length === 0) {
            throw new Error(`Floor ${floor} has no start chamber: add one with kind: "start" (and no floors, or floors including ${floor}).`);
        }
        return pool[Math.floor(Math.random() * pool.length)].id;
    }

    checkFloor(floor, config) {
        this.startRoomFor(floor);
        if (!config.boss) return;

        const blueprints = [...new Set([...this.roomsForFloor(floor).values()].map(room => room.blueprint))];
        const where = `(and no floors, or floors including ${floor})`;
        const bosses = blueprints.filter(blueprint => blueprint.kind === "boss");
        if (bosses.length === 0) {
            throw new Error(`Floor ${floor} has no boss chamber: add one with kind: "boss" ${where}.`);
        }

        const exit = config.boss.exit;
        if (!exit) return;
        if (!blueprints.some(blueprint => blueprint.kind === exit)) {
            throw new Error(`Floor ${floor} has no chamber to put behind the boss: add one with kind: "${exit}" ${where}.`);
        }
        if (!bosses.some(blueprint => blueprint.doorCount === 2)) {
            throw new Error(`Floor ${floor} needs a boss chamber with two exits, one in and one to the exit chamber.`);
        }
    }

    /** @param {import("./ChamberBlueprint.js").ChamberTemplate} template */
    add(template) {
        if (!template?.name) throw new Error("Every chamber needs a name.");
        if (this.blueprints.some(blueprint => blueprint.template === template.name)) {
            throw new Error(`There already is a chamber named "${template.name}".`);
        }
        if ("tiles" in template) {
            throw new Error(`Chamber "${template.name}": structural tiles are shared; define contents and exits instead.`);
        }

        const variants = ChamberBlueprint.doorVariantsFor(template);
        const added = variants.map(doors => {
            const blueprint = new ChamberBlueprint(this.blueprints.length, template, doors);
            this.blueprints.push(blueprint);
            this.rooms.set(blueprint.id, {
                id: blueprint.id,
                doors: blueprint.doors,
                weight: blueprint.weight,
                kind: blueprint.kind,
                blueprint,
            });
            return blueprint;
        });

        const exitKind = EXIT_KINDS[template.kind];
        if (exitKind) {
            if (added.some(blueprint => blueprint.doorCount !== 1)) {
                throw new Error(`Chamber "${template.name}": a "${template.kind}" chamber has exactly one door (doorVariants: "dead ends").`);
            }
            if (!added[0].spawns.some(point => point.trigger === "enter" && point.spawn.prefab === exitKind.prefab)) {
                throw new Error(`Chamber "${template.name}": a "${template.kind}" chamber needs a ${exitKind.what} spawn.`);
            }
        }

        if (template.kind === "start" && !template.dev) {
            if (added.length !== 1) {
                throw new Error(`Chamber "${template.name}": a start chamber needs exactly one fixed door set.`);
            }
            this.starts.push(added[0]);
        }
        this.#floorRooms.clear();
        return added;
    }

    /** The room id of a developer chamber, by its name. */
    devRoom(name) {
        const blueprint = this.blueprints.find(candidate => candidate.dev && candidate.template === name);
        if (!blueprint) throw new Error(`There's no developer chamber named "${name}".`);
        return blueprint.id;
    }

    blueprintOf(roomId) {
        return this.rooms.get(roomId)?.blueprint ?? null;
    }
}
