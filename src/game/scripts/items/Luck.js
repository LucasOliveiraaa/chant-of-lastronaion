// The luck roll behind every drop, after The Binding of Isaac's room clear reward:
//
//   roll = random * luck * 0.1 + pickupPercent      (random, pickupPercent: 0 to 1)
//
// Luck is clamped to 0..10, so without luck the roll is 0 to 1 and each point of luck can
// push it up to 0.1 higher. Lucky Foot and Lucky Toe raise the low end:
//   - Lucky Foot: pickupPercent * 0.9 + 0.1.
//   - Lucky Toe: the roll * 0.9 + 0.1; with Lucky Foot too and luck above 0, * 0.98 + 0.02.

/**
 * @param {import("../player/PlayerState.js").default | null} playerState
 * @param {number} [bonus] Added to the roll (a harder or locked room).
 */
export function luckRoll(playerState, bonus = 0) {
    const luck = Math.min(10, Math.max(0, playerState?.luck ?? 0));
    const luckyFoot = (playerState?.luckyFoot ?? 0) > 0;
    const luckyToe = (playerState?.luckyToe ?? 0) > 0;

    let pickupPercent = Math.random();
    if (luckyFoot) pickupPercent = pickupPercent * 0.9 + 0.1;

    let roll = Math.random() * luck * 0.1 + pickupPercent;
    if (luckyToe) roll = luckyFoot && luck > 0 ? roll * 0.98 + 0.02 : roll * 0.9 + 0.1;
    return roll + bonus;
}

/**
 * The entry of a [from, reward] table the roll lands on: the last `from` it reaches.
 * @template T
 * @param {number} roll
 * @param {[number, T][]} table
 * @returns {T}
 */
export function pick(roll, table) {
    let result = table[0][1];
    for (const [from, reward] of table) {
        if (roll >= from) result = reward;
    }
    return result;
}

/** A whole number from min to max, both included. */
export function randomInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
}
