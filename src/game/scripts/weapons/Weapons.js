import Weapon from "./Weapon.js";
import { PlayerProjectile } from "../combat/Projectile.js";

// The three weapons, offered in the first room (weapons/WeaponPickups.js). A volley hurts each
// enemy once and every projectile that touches an enemy is spent, so coverage matters more
// than count: few projectiles, spaced out (coverageSpacing), over a modest range.

// Balanced: a short fan in front.
export const Guitar = new Weapon({
    name: "guitar",
    displayName: "Violão",
    description: "Um leque de notas à frente",
    icon: "guitar-icon",
    damage: 1,
    range: 105,
    shape: { n: 1, ne: 0.75, e: 0.3, w: 0.3, nw: 0.75 },
    projectile: PlayerProjectile,
    projectileSpeed: 340,
    cooldown: 0.65,
    coverageSpacing: 28,
    maxProjectiles: 7,
});

// Close quarters: a weak pulse all around, slow to repeat.
export const Drum = new Weapon({
    name: "drum",
    displayName: "Tambor",
    description: "Um pulso ao seu redor",
    icon: "drum-icon",
    damage: 0.75,
    range: 68,
    shape: { n: 1, ne: 1, e: 1, se: 1, s: 1, sw: 1, w: 1, nw: 1 },
    projectile: PlayerProjectile,
    projectileSpeed: 280,
    cooldown: 0.25,
    coverageSpacing: 34,
    maxProjectiles: 12,
});

// Reach: a narrow, hard-hitting thrust that must be aimed.
export const Flute = new Weapon({
    name: "flute",
    displayName: "Flauta",
    description: "Um sopro longo e certeiro",
    icon: "flute-icon",
    damage: 1.25,
    range: 170,
    shape: { n: 1, ne: 0.1, nw: 0.1 },
    projectile: PlayerProjectile,
    projectileSpeed: 440,
    cooldown: 0.75,
    coverageSpacing: 16,
    maxProjectiles: 3,
});
