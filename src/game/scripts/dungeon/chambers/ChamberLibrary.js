import ChamberBlueprint from "./ChamberBlueprint.js";
import { Stairs } from "../spawns/Spawns.js";

export const EXIT_KIND = "exit";

// Turns authored chamber properties into the directional room variants consumed by Dung.
export default class ChamberLibrary {
    /** @type {ChamberBlueprint[]} */
    blueprints = [];
    /** @type {Map<number, { id: number, doors: Record<string, boolean>, weight: number, kind: string, priority?: number, blueprint: ChamberBlueprint }>} */
    rooms = new Map();
    /** @type {ChamberBlueprint[]} */
    starts = [];

    #floorRooms = new Map();

    /** Rooms available on a floor; floor-specific chambers are preferred by Dung. */
    roomsForFloor(floor) {
        if (!this.#floorRooms.has(floor)) {
            const rooms = new Map();
            for (const room of this.rooms.values()) {
                const { blueprint } = room;
                if (!blueprint.allowsFloor(floor)) continue;
                rooms.set(room.id, { ...room, priority: blueprint.floors ? 1 : 0 });
            }
            this.#floorRooms.set(floor, rooms);
        }
        return this.#floorRooms.get(floor);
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
            throw new Error(`Floor ${floor} has no exit chamber: add one with kind: "${exit}" ${where}.`);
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

        if (template.kind === EXIT_KIND) {
            if (added.some(blueprint => blueprint.doorCount !== 1)) {
                throw new Error(`Chamber "${template.name}": an exit chamber has exactly one door (doorVariants: "dead ends").`);
            }
            if (!added[0].spawns.some(point => point.trigger === "enter" && point.spawn.prefab === Stairs)) {
                throw new Error(`Chamber "${template.name}": an exit chamber needs a stairs spawn.`);
            }
        }

        if (template.kind === "start") {
            if (added.length !== 1) {
                throw new Error(`Chamber "${template.name}": a start chamber needs exactly one fixed door set.`);
            }
            this.starts.push(added[0]);
        }
        this.#floorRooms.clear();
        return added;
    }

    blueprintOf(roomId) {
        return this.rooms.get(roomId)?.blueprint ?? null;
    }
}
