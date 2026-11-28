import Component from "../../../../engine/core/Component.js";
import Time from "../../../../engine/core/Time.js";
import Vector2 from "../../../../engine/math/Vector2.js";
import Rigidbody from "../../../../engine/physics/Rigidbody.js";
import SolidRenderer from "../../../../engine/rendering/SolidRenderer.js";
import EnemyPrefab, { speedOf } from "../EnemyPrefab.js";
import EnemyState from "../EnemyState.js";
import EnemyAI from "../nav/EnemyAI.js";
import NavGrid from "../nav/NavGrid.js";
import { retreatDirection } from "../nav/Steering.js";
import BossPersonality from "./BossPersonality.js";
import EnemySprite from "../EnemySprite.js";
import ContactDamage from "../../combat/ContactDamage.js";
import Hazard from "../../combat/Hazard.js";
import Projectile, { ProjectilePrefab, noteSprite } from "../../combat/Projectile.js";
import DungeonManager from "../../dungeon/DungeonManager.js";
import { TILE_WIDTH, PROJECTILE_HEIGHT } from "../../Config.js";

// The phantom sings too: violet notes.
export const Ectoplasm = new ProjectilePrefab("Ectoplasm", {
    radius: 5,
    side: Projectile.ENEMY,
    sprite: noteSprite(1),
    spriteSize: new Vector2(16, 16),
    wobble: 14,
});

const COLOR = "rgba(176, 200, 220, 0.88)";
const ENRAGED_COLOR = "rgba(196, 160, 230, 0.9)";
const WINDUP_COLOR = "rgba(232, 244, 255, 0.95)";

const ATTACKS = ["laser", "burst", "charge", "spiral"];
// Below half health it can also vanish and reappear elsewhere.
const ENRAGED_ATTACKS = [...ATTACKS, "vanish"];

// Boss: Velha Lamúria, the echo of a forgotten choir. Keeps away from the player and, between
// pauses, uses one of its attacks, all doing 0.5 damage:
//   laser   a beam across the room, lined up with the player (enraged: a cross, both ways).
//   burst   rings of projectiles in every direction (enraged: three rings).
//   charge  winds up, then rushes at where the player was, hurting it on contact.
//   spiral  a turning stream of projectiles (enraged: two arms, for longer).
//   vanish  (enraged) fades out, comes back somewhere far from the player and bursts.
// Enraged, it also attacks more often.
export class GhostController extends Component {
    static requiredComponents = [Rigidbody, EnemyAI, EnemyState, ContactDamage, BossPersonality];

    speed = 0;
    damage = 0.5;
    // Backs away when the player is closer than this.
    keepAway = 160;
    // Seconds between attacks (enraged: x0.65).
    attackInterval = 2.1;

    laserWidth = 22;
    laserWarning = 0.8;
    laserTime = 0.35;

    burstCount = 12;
    burstWaves = 2;
    burstGap = 0.35;
    burstSpeed = 170;

    chargeWindup = 0.5;
    chargeSpeed = speedOf(2);
    chargeTime = 0.6;

    spiralTime = 1.6;
    spiralRate = 0.09;
    spiralTurn = 27;
    spiralSpeed = 150;

    vanishTime = 0.45;
    appearTime = 0.35;
    // Comes back at least this far from the player.
    appearDistance = 170;

    // "move" | "laser" | "burst" | "windup" | "charge" | "spiral" | "vanish" | "appear"
    phase = "move";

    #timer = 0;
    #phaseTimer = 0;
    #wave = 0;
    #spiralAngle = 0;
    #spiralTimer = 0;
    #chargeDirection = Vector2.zero();
    #lastAttack = null;

    get enraged() {
        return !!this.personality?.enraged;
    }

    start() {
        this.rb = this.gameObject.getComponent(Rigidbody);
        this.ai = this.gameObject.getComponent(EnemyAI);
        this.state = this.gameObject.getComponent(EnemyState);
        this.contact = this.gameObject.getComponent(ContactDamage);
        this.renderer = this.gameObject.getComponent(SolidRenderer);
        this.personality = this.gameObject.getComponent(BossPersonality);
        this.contact.damage = this.damage;
        this.contact.active = false;
        this.#timer = this.attackInterval;
        this.personality?.on("Enraged", () => {
            this.#timer = Math.min(this.#timer, 0.6);
            this.#paint();
        });
    }

    update() {
        const dt = Time.deltaTime;
        this.#phaseTimer -= dt;

        switch (this.phase) {
            case "move": return this.#move(dt);
            case "laser":
                this.#stop();
                if (this.#phaseTimer <= 0) this.#setPhase("move");
                return;
            case "burst":
                this.#stop();
                if (this.#phaseTimer <= 0) {
                    this.#fireBurst(this.#wave * (180 / this.burstCount));
                    this.#wave++;
                    if (this.#wave >= this.burstWaves + (this.enraged ? 1 : 0)) this.#setPhase("move");
                    else this.#phaseTimer = this.burstGap;
                }
                return;
            case "spiral":
                this.#stop();
                this.#spiralTimer -= dt;
                while (this.#spiralTimer <= 0) {
                    this.#spiralTimer += this.spiralRate;
                    this.#fireSpiral();
                }
                if (this.#phaseTimer <= 0) this.#setPhase("move");
                return;
            case "windup":
                if (this.#phaseTimer > 0) {
                    this.#stop();
                    return;
                }
                this.#chargeDirection = this.ai.directionToTarget.clone();
                this.contact.active = true;
                this.#setPhase("charge", this.chargeTime);
                // Rushes off this very frame.
                this.#charge();
                return;
            case "charge":
                this.#charge();
                if (this.#phaseTimer <= 0) {
                    this.contact.active = false;
                    this.#setPhase("move");
                }
                return;
            case "vanish":
                this.#stop();
                this.personality.alpha = Math.max(0.08, this.#phaseTimer / this.vanishTime);
                if (this.#phaseTimer <= 0) {
                    this.#reappear();
                    this.#setPhase("appear", this.appearTime);
                }
                return;
            case "appear":
                this.#stop();
                this.personality.alpha = Math.min(1, 1 - this.#phaseTimer / this.appearTime);
                if (this.#phaseTimer <= 0) {
                    this.personality.alpha = 1;
                    this.#fireBurst(0);
                    this.#setPhase("move");
                }
                return;
        }
    }

    #move(dt) {
        const { ai } = this;
        const away = ai.target && ai.distance < this.keepAway;
        const direction = away ? retreatDirection(ai) : Vector2.zero();
        this.rb.velocity = direction.multiply(this.speed * this.state.speedMultiplier);

        this.#timer -= dt;
        if (this.#timer > 0 || !ai.target) return;
        this.#timer = this.attackInterval * (this.enraged ? 0.65 : 1);
        this.#attack();
    }

    #attack() {
        // Never the same attack twice in a row.
        const options = (this.enraged ? ENRAGED_ATTACKS : ATTACKS).filter(attack => attack !== this.#lastAttack);
        const attack = options[Math.floor(Math.random() * options.length)];
        this.#lastAttack = attack;
        this.personality?.chatter("attack", 0.3);

        if (attack === "laser") {
            const horizontal = this.#playerMoreToTheSide();
            this.#fireLaser(horizontal);
            if (this.enraged) this.#fireLaser(!horizontal);
            this.#setPhase("laser", this.laserWarning + this.laserTime);
        } else if (attack === "burst") {
            this.#wave = 0;
            this.#setPhase("burst", 0.3);
        } else if (attack === "spiral") {
            this.#spiralAngle = Math.random() * 360;
            this.#spiralTimer = 0;
            this.#setPhase("spiral", this.spiralTime * (this.enraged ? 1.3 : 1));
        } else if (attack === "vanish") {
            this.#setPhase("vanish", this.vanishTime);
        } else {
            this.#setPhase("windup", this.chargeWindup);
        }
    }

    #playerMoreToTheSide() {
        const toPlayer = this.ai.targetPosition.subtract(this.ai.position);
        return Math.abs(toPlayer.x) >= Math.abs(toPlayer.y);
    }

    #fireLaser(horizontal) {
        const from = this.ai.position;
        const room = DungeonManager.instance?.currentChamber?.bounds;
        const half = this.laserWidth / 2;
        // Inside the walls, which are one tile thick.
        const minX = room ? room.min.x + TILE_WIDTH : from.x - 1000;
        const maxX = room ? room.max.x - TILE_WIDTH : from.x + 1000;
        const minY = room ? room.min.y + TILE_WIDTH : from.y - 1000;
        const maxY = room ? room.max.y - TILE_WIDTH : from.y + 1000;

        Hazard.spawn({
            shape: "rect",
            min: horizontal ? new Vector2(minX, from.y - half) : new Vector2(from.x - half, minY),
            max: horizontal ? new Vector2(maxX, from.y + half) : new Vector2(from.x + half, maxY),
            telegraph: this.laserWarning,
            active: this.laserTime,
            damage: this.state.getDealtDamage(this.damage),
            activeColor: "rgba(190, 240, 255, 0.85)",
            warningColor: "rgba(190, 240, 255, 0.2)",
        });
    }

    #shoot(angleDegrees, speed) {
        const angle = angleDegrees * Math.PI / 180;
        // From its chest: the shot's collider then runs along the ground.
        Projectile.spawn(Ectoplasm, this.ai.position.subtract(new Vector2(0, PROJECTILE_HEIGHT)), {
            direction: new Vector2(Math.cos(angle), Math.sin(angle)),
            damage: this.state.getDealtDamage(this.damage),
            speed,
            lifetime: 3,
        });
    }

    #fireBurst(offsetDegrees) {
        for (let i = 0; i < this.burstCount; i++) this.#shoot(offsetDegrees + (360 * i) / this.burstCount, this.burstSpeed);
    }

    #fireSpiral() {
        this.#spiralAngle += this.spiralTurn;
        this.#shoot(this.#spiralAngle, this.spiralSpeed);
        if (this.enraged) this.#shoot(this.#spiralAngle + 180, this.spiralSpeed);
    }

    // Somewhere open in the room, far from the player.
    #reappear() {
        const chamber = DungeonManager.instance?.currentChamber;
        const room = chamber?.bounds;
        if (!room) return;
        const grid = NavGrid.forChamber(chamber);
        const { scale } = this.gameObject.transform;
        const required = grid?.requiredClearance(Math.max(scale.x, scale.y) / 2) ?? 0;
        const margin = TILE_WIDTH + Math.max(scale.x, scale.y) / 2;

        let best = null;
        for (let i = 0; i < 16; i++) {
            let point = new Vector2(
                room.min.x + margin + Math.random() * (room.max.x - room.min.x - 2 * margin),
                room.min.y + margin + Math.random() * (room.max.y - room.min.y - 2 * margin),
            );
            if (grid) {
                const cell = grid.nearestPassable(grid.cellX(point.x), grid.cellY(point.y), required);
                if (!cell) continue;
                point = grid.cellCenter(cell.gx, cell.gy);
            }
            const distance = this.ai.target ? point.subtract(this.ai.targetPosition).length() : Infinity;
            if (!best || distance > best.distance) best = { point, distance };
            if (distance >= this.appearDistance) break;
        }
        if (best) this.gameObject.transform.worldPosition = best.point.subtract(scale.divide(2));
    }

    #setPhase(phase, seconds = 0) {
        this.phase = phase;
        this.#phaseTimer = seconds;
        // Its sprite's pose for the phase: casting for shots, the beam pose, the dash.
        const sprite = this.gameObject.getComponent(EnemySprite);
        const pose = { windup: "cast", burst: "cast", spiral: "cast", laser: "laser", charge: "dash" }[phase];
        if (pose) sprite?.hold(pose);
        else sprite?.release();
        if (this.personality) {
            this.personality.expression =
                phase === "windup" || phase === "laser" ? "windup" :
                phase === "charge" || phase === "burst" || phase === "spiral" ? "attack" : "idle";
        }
        this.#paint();
    }

    #paint() {
        if (!this.renderer) return;
        this.renderer.color = this.phase === "windup" ? WINDUP_COLOR : this.enraged ? ENRAGED_COLOR : COLOR;
    }

    #charge() {
        this.rb.velocity = this.#chargeDirection.multiply(this.chargeSpeed * this.state.speedMultiplier);
    }

    #stop() {
        this.rb.velocity = Vector2.zero();
    }
}

// 50% of the player's speed, 15 health.
export class GhostPrefab extends EnemyPrefab {
    constructor() {
        super("Ghost", { size: 40, color: COLOR, health: 15, sheet: "ghost", spriteHeight: 72 }, ContactDamage, BossPersonality, GhostController);
        this.getComponent(EnemyState).loot = EnemyState.LOOT_BOSS;
        this.getComponent(EnemyState).knockbackScale = 0;
        this.getComponent(GhostController).speed = speedOf(0.5);
        Object.assign(this.getComponent(BossPersonality), {
            bossName: "Velha Lamúria",
            bossTitle: "Eco do coro esquecido",
            style: "ghost",
            lines: {
                intro: ["Mais um peregrino... cante comigo.", "Shhh... ouça o coro."],
                enraged: ["Vocês todos desafinam!", "SILÊNCIO!"],
                attack: ["Lá-lá-lááá...", "Ouça...", "Mais alto!", "Uuuuuh..."],
                hurt: ["Fora do tom!", "Ai..."],
            },
        });
    }
}

export const Ghost = new GhostPrefab();
