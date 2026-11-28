import Chaser from "./Chaser.js";
import EnemyPrefab, { speedOf } from "./EnemyPrefab.js";
import ContactDamage from "../combat/ContactDamage.js";

// Walks to the player and hits it in melee (0.5 damage). 90% of the player's speed, 0.5 health.
// Only the Skeleton King summons it: chambers can't place it (`summonOnly`).
export class MiniSkeletonPrefab extends EnemyPrefab {
    summonOnly = true;

    constructor() {
        super("Mini Skeleton", { size: 18, color: "#CFC8B2", health: 0.5 }, Chaser, ContactDamage);
        this.getComponent(Chaser).speed = speedOf(0.9);
        this.getComponent(ContactDamage).damage = 0.5;
    }
}

export const MiniSkeleton = new MiniSkeletonPrefab();
