import Chaser from "./Chaser.js";
import EnemyPrefab, { speedOf } from "./EnemyPrefab.js";
import ContactDamage from "../combat/ContactDamage.js";

// Walks to the player and hits it in melee (0.5 damage). 85% of the player's speed, 1.5 health.
export class ZombiePrefab extends EnemyPrefab {
    constructor() {
        super("Zombie", { size: 26, color: "#4E7D3A", health: 1.5, sheet: "zombie", spriteHeight: 46 }, Chaser, ContactDamage);
        this.getComponent(Chaser).speed = speedOf(0.85);
        this.getComponent(ContactDamage).damage = 0.5;
    }
}

export const Zombie = new ZombiePrefab();
