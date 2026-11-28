// The current run's numbers, shown on the pause screen. GameFlow resets them when a journey
// starts and counts the time; the game counts the rest as it happens.

// Points for each thing done in a run.
export const SCORE = {
    kill: 10,
    boss: 500,
    room: 25,
    item: 20,
    // Each floor climbed past the first.
    floor: 250,
};

export const RunStats = {
    /** Seconds played (not paused, not on a screen). */
    time: 0,
    kills: 0,
    bosses: 0,
    rooms: 0,
    items: 0,
    /** Highest floor reached. */
    floor: 1,

    reset() {
        Object.assign(this, { time: 0, kills: 0, bosses: 0, rooms: 0, items: 0, floor: 1 });
    },

    get score() {
        return this.kills * SCORE.kill
            + this.bosses * SCORE.boss
            + this.rooms * SCORE.room
            + this.items * SCORE.item
            + (this.floor - 1) * SCORE.floor;
    },
};

/** "m:ss", or "h:mm:ss" past an hour. */
export function formatDuration(seconds) {
    const total = Math.floor(seconds);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = String(total % 60).padStart(2, "0");
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
