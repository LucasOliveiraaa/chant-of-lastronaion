// What a chamber does once its enemies are all defeated: its `onClear` list (Chambers.js).
//
//   onClear: [
//       { action: "spawn", type: "chest", x: 6, y: 4 },
//   ]
//
// Each entry names an action registered here. An action has two halves:
//
//   compile(entry, helpers)  At load time, once per chamber. Checks the entry (throw through
//                            helpers.fail for a plain-language error) and returns what the
//                            action needs at run time. helpers.spawnPoint(entry) declares a
//                            reward spawn point, checked like the chamber's own spawns.
//   run(context, compiled)   When the chamber is cleared, only the first time. context is
//                            { chamber, dungeon, player }.
//
// Reward spawn points are owned by the chamber, not by run(): ChamberManager spawns them
// when the chamber is cleared and again on every later visit, minus the ones used up
// (picked up, opened), exactly like the chamber's own spawns. So rewards appear once and
// survive leaving and coming back; run() is for one-off effects.

/**
 * @typedef {object} ClearActionHelpers
 * @property {(message: string) => never} fail
 * @property {(entry: { type: unknown, x: unknown, y: unknown }) => number} spawnPoint
 *     Declares a reward spawn point and returns its index in blueprint.spawns.
 */

/**
 * @typedef {object} ClearAction
 * @property {(entry: object, helpers: ClearActionHelpers) => unknown} [compile]
 * @property {(context: { chamber: object, dungeon: object | null, player: object | null }, compiled: unknown) => void} [run]
 */

/** @type {Map<string, ClearAction>} */
const actions = new Map();

/**
 * Registers an action chambers can use in `onClear`.
 * @param {string} name
 * @param {ClearAction} action
 */
export function addClearAction(name, action) {
    const key = normalize(name);
    if (actions.has(key)) throw new Error(`There already is a clear action named "${name}".`);
    actions.set(key, action);
}

/** @returns {ClearAction | null} */
export function findClearAction(name) {
    return typeof name === "string" ? actions.get(normalize(name)) ?? null : null;
}

export function clearActionNames() {
    return [...actions.keys()];
}

function normalize(name) {
    return String(name).trim().toLowerCase();
}

// ---- Built-in actions -----------------------------------------------------------------

// Spawns a reward: `type` and `x`/`y` work like a chamber's spawns.
addClearAction("spawn", {
    compile: (entry, { spawnPoint }) => spawnPoint(entry),
});
