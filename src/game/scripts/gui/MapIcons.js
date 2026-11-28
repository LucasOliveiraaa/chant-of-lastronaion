import ChamberManager from "../dungeon/chambers/ChamberManager.js";
import Pickup from "../items/Pickup.js";
import { Chest } from "../items/Pickups.js";
import { RandomItemRoll } from "../items/ItemPool.js";

// The icons the map shows on a room: a skull on the boss's, a mini chest where a chest is left,
// a heart where hearts are, a "?" for anything else left behind (items, keys, weapons).

/** Most important first: the minimap shows only the first. */
export const MAP_ICONS = ["boss", "chest", "heart", "item"];

const PALETTE = {
    w: "#efe6cf", // bone
    k: "#1a1410", // dark
    b: "#9a5f2e", // wood
    d: "#5a3418", // dark wood
    y: "#e6c35c", // gold
    r: "#d8363a", // red
    p: "#ff9aa0", // light red
};

// 7 x 7 pixels each.
const PIXELS = {
    boss: [
        ".wwwww.",
        "wwwwwww",
        "wkkwkkw",
        "wkkwkkw",
        "wwwkwww",
        ".wwwww.",
        ".w.w.w.",
    ],
    chest: [
        ".......",
        ".bbbbb.",
        "bdddddb",
        "bbbybbb",
        "bbbbbbb",
        "bdddddb",
        ".......",
    ],
    heart: [
        ".rr.rr.",
        "rprrrrr",
        "rrrrrrr",
        "rrrrrrr",
        ".rrrrr.",
        "..rrr..",
        "...r...",
    ],
    item: [
        "..yyy..",
        ".yy.yy.",
        "....yy.",
        "...yy..",
        "...yy..",
        ".......",
        "...yy..",
    ],
};

export const ICON_PIXELS = 7;

/** Draws an icon with its top-left at (x, y), each of its pixels `pixel` wide, over a dark outline. */
export function drawMapIcon(graphics, icon, x, y, pixel) {
    const rows = PIXELS[icon];
    if (!rows) return;
    for (const [dx, dy, dark] of [[1, 1, true], [0, 0, false]]) {
        rows.forEach((row, py) => {
            for (let px = 0; px < row.length; px++) {
                const color = dark ? PALETTE.k : PALETTE[row[px]];
                if (row[px] === "." || !color) continue;
                graphics.fillRect(x + (px + dx * 0.5) * pixel, y + (py + dy * 0.5) * pixel, pixel, pixel, color);
            }
        });
    }
}

/** The icon of one thing (a GameObject or a Prefab), or null for what isn't left behind. */
function iconOf(thing) {
    if (thing.getComponent(Chest)) return "chest";
    const pickup = thing.getComponent(Pickup);
    if (pickup) return pickup.mapIcon ?? "item";
    if (thing.getComponent(RandomItemRoll)) return "item";
    return null;
}

/**
 * A room's icons, in MAP_ICONS order. Its contents show once it was visited (or, with the
 * Compass, always); a boss room's skull as soon as the room is on the map.
 * @param {import("../dungeon/DungeonManager.js").default} dungeon
 */
export function roomIcons(dungeon, room, playerState) {
    const icons = new Set();
    const definition = dungeon.rooms.get(room.room);
    if (definition?.kind === "boss") icons.add("boss");

    const visited = playerState?.visitedChambers?.has(room.instance);
    if (visited || playerState?.compass) {
        const current = dungeon.currentChamber;
        const things = current && current.instance === room.instance && !current.isDestroyed
            ? current.liveObjects()
            : definition ? ChamberManager.contentsOf(definition.blueprint, dungeon.roomState(room.instance)) : [];
        for (const thing of things) {
            const icon = iconOf(thing);
            if (icon) icons.add(icon);
        }
    }
    return MAP_ICONS.filter(icon => icons.has(icon));
}
