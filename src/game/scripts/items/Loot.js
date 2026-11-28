import GameObject from "../../../engine/core/GameObject.js";
import Vector2 from "../../../engine/math/Vector2.js";
import EnemyState from "../enemy/EnemyState.js";
import PlayerState from "../player/PlayerState.js";
import {
    ROOM_CLEAR_REWARDS,
    ENEMY_DROPS,
    CHEST_DROPS,
    LOCKED_CHEST_DROPS,
    CHEST_MIN_DROPS,
    CHEST_MAX_DROPS,
    LOCKED_ROOM_REWARDS,
    LOCKED_ROOM_LUCK,
} from "../Config.js";
import { HalfHeart, Heart, DoubleHeart, Key, CommonChest, LockedChest } from "./Pickups.js";
import { rollItem } from "./ItemPool.js";
import { dropPrefab } from "./Drops.js";
import { luckRoll, pick, randomInt } from "./Luck.js";

// What rooms, enemies and chests drop. Each drop is a luck roll on one of the tables in
// Config.js (ROOM_CLEAR_REWARDS, ENEMY_DROPS, CHEST_DROPS, LOCKED_CHEST_DROPS).

function playerState() {
    return GameObject.findWithTag("player")?.getComponent(PlayerState) ?? null;
}

// A function, not a constant: the pickups module may not be loaded yet when this one is.
function rewardPrefabs() {
    return { halfHeart: HalfHeart, heart: Heart, doubleHeart: DoubleHeart, key: Key, chest: CommonChest, lockedChest: LockedChest };
}

/**
 * The prefab a reward name stands for ("nothing" and unknown names: null; "item": a rolled item).
 * @returns {import("../../../engine/core/Prefab.js").default | null}
 */
export function rewardPrefab(reward, state = playerState(), bonus = 0) {
    if (reward === "item") return rollItem(state, { bonus })?.prefab ?? null;
    return rewardPrefabs()[reward] ?? null;
}

/**
 * Rolls a table and drops the reward at `center`. `bonus` is added to the roll (and to an
 * item's rarity roll). Returns the dropped object, or null.
 */
export function dropFromTable(table, center, { state = playerState(), bonus = 0, ...options } = {}) {
    const prefab = rewardPrefab(pick(luckRoll(state, bonus), table), state, bonus);
    return prefab ? dropPrefab(prefab, center, options) : null;
}

/** A chest bursting open at `center`: 1 to 3 things (one more per Lucky Toe). */
export function openChest(center, locked, state = playerState()) {
    const count = randomInt(CHEST_MIN_DROPS, CHEST_MAX_DROPS) + (state?.luckyToe ?? 0);
    const table = locked ? LOCKED_CHEST_DROPS : CHEST_DROPS;
    const start = Math.random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
        // Fanned out evenly, so they don't land in one pile.
        const angle = start + (i / count) * Math.PI * 2;
        dropFromTable(table, center, { state, direction: new Vector2(Math.cos(angle), Math.sin(angle)) });
    }
}

/** The reward for clearing a room, dropped on `center` (it doesn't pop away); `bonus` from its enemies. */
export function dropRoomReward(center, chamber, bonus = 0) {
    return dropFromTable(ROOM_CLEAR_REWARDS, center, { chamber, bonus, pop: false });
}

/** A locked room's reward: always a chest or an item. */
export function dropLockedRoomReward(center, chamber, bonus = 0) {
    return dropFromTable(LOCKED_ROOM_REWARDS, center, { chamber, bonus: bonus + LOCKED_ROOM_LUCK, pop: false });
}

// Killed enemies: a luck roll on ENEMY_DROPS; a boss always drops an item.
EnemyState.onKilled = enemy => {
    if (enemy.loot === EnemyState.LOOT_NONE || !enemy.gameObject) return;
    const center = enemy.gameObject.transform.worldCenter;
    const state = playerState();

    if (enemy.loot === EnemyState.LOOT_BOSS) {
        const item = rollItem(state);
        if (item) dropPrefab(item.prefab, center);
        return;
    }
    dropFromTable(ENEMY_DROPS, center, { state });
};
