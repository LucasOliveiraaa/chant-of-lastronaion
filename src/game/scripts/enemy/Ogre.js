import Chaser from "./Chaser.js";
import EnemyPrefab, { speedOf } from "./EnemyPrefab.js";
import ContactDamage from "../combat/ContactDamage.js";

// Walks to the player and hits it in melee (0.5 damage). Big and slow: 70% of the player's
// speed, 3 health.
export class OgrePrefab extends EnemyPrefab {
    constructor() {
        super("Ogre", { size: 36, color: "#6B4E2E", health: 3, sheet: "ogre", spriteHeight: 60 }, Chaser, ContactDamage);
        this.getComponent(Chaser).speed = speedOf(0.7);
        this.getComponent(ContactDamage).damage = 0.5;
    }
}

export const Ogre = new OgrePrefab();
