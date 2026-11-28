import Component from "../../../../engine/core/Component.js";
import Time from "../../../../engine/core/Time.js";
import Vector2 from "../../../../engine/math/Vector2.js";
import Rigidbody from "../../../../engine/physics/Rigidbody.js";
import SolidRenderer from "../../../../engine/rendering/SolidRenderer.js";
import EnemyPrefab, { speedOf } from "../EnemyPrefab.js";
import EnemyState from "../EnemyState.js";
import EnemyAI from "../nav/EnemyAI.js";
import { retreatDirection } from "../nav/Steering.js";
import ContactDamage from "../../combat/ContactDamage.js";
import Hazard from "../../combat/Hazard.js";
import Projectile, { ProjectilePrefab } from "../../combat/Projectile.js";
import DungeonManager from "../../dungeon/DungeonManager.js";
import { TILE_WIDTH } from "../../Config.js";

export const Ectoplasm = new ProjectilePrefab("Ectoplasm", { color: "#B8F2E6", radius: 5, side: Projectile.ENEMY });

const COLOR = "#9FB4C8";
const WINDUP_COLOR = "#E8F4FF";

const ATTACKS = ["laser", "burst", "charge"];

// Boss. Keeps away from the player and, between pauses, uses one of three attacks, all
// doing 0.5 damage:
//   laser   a beam across the whole room, horizontal or vertical (whichever lines up
//           with the player), after a warning.
//   burst   projectiles in every direction, in two waves.
//   charge  winds up, then rushes at where the player was, hurting it on contact.
export class GhostController extends Component {
    static requiredComponents = [Rigidbody, EnemyAI, EnemyState, ContactDamage];

    speed = 0;
    damage = 0.5;
    // Backs away when the player is closer than this.
    keepAway = 160;
    // Seconds between attacks.
    attackInterval = 2.2;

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

    // "move" | "laser" | "burst" | "windup" | "charge"
    phase = "move";

    #timer = 0;
    #phaseTimer = 0;
    #wave = 0;
    #chargeDirection = Vector2.zero();
    #lastAttack = null;

    start() {
        this.rb = this.gameObject.getComponent(Rigidbody);
        this.ai = this.gameObject.getComponent(EnemyAI);
        this.state = this.gameObject.getComponent(EnemyState);
        this.contact = this.gameObject.getComponent(ContactDamage);
        this.renderer = this.gameObject.getComponent(SolidRenderer);
        this.contact.damage = this.damage;
        this.contact.active = false;
        this.#timer = this.attackInterval;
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
                    if (this.#wave >= this.burstWaves) this.#setPhase("move");
                    else this.#phaseTimer = this.burstGap;
                }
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
        }
    }

    #move(dt) {
        const { ai } = this;
        const away = ai.target && ai.distance < this.keepAway;
        const direction = away ? retreatDirection(ai) : Vector2.zero();
        this.rb.velocity = direction.multiply(this.speed * this.state.speedMultiplier);

        this.#timer -= dt;
        if (this.#timer > 0 || !ai.target) return;
        this.#timer = this.attackInterval;
        this.#attack();
    }

    #attack() {
        // Never the same attack twice in a row.
        const options = ATTACKS.filter(attack => attack !== this.#lastAttack);
        const attack = options[Math.floor(Math.random() * options.length)];
        this.#lastAttack = attack;

        if (attack === "laser") {
            this.#fireLaser();
            this.#setPhase("laser", this.laserWarning + this.laserTime);
        } else if (attack === "burst") {
            this.#wave = 0;
            this.#setPhase("burst", 0.3);
        } else {
            this.#setPhase("windup", this.chargeWindup);
        }
    }

    #fireLaser() {
        const { ai } = this;
        const from = ai.position;
        const toPlayer = ai.targetPosition.subtract(from);
        // Along the axis the player is closest to lining up with: a horizontal beam when it's
        // more to the side than above or below.
        const horizontal = Math.abs(toPlayer.x) >= Math.abs(toPlayer.y);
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

    #fireBurst(offsetDegrees) {
        const center = this.ai.position;
        for (let i = 0; i < this.burstCount; i++) {
            const angle = (offsetDegrees + (360 * i) / this.burstCount) * Math.PI / 180;
            Projectile.spawn(Ectoplasm, center, {
                direction: new Vector2(Math.cos(angle), Math.sin(angle)),
                damage: this.state.getDealtDamage(this.damage),
                speed: this.burstSpeed,
                lifetime: 3,
            });
        }
    }

    #setPhase(phase, seconds = 0) {
        this.phase = phase;
        this.#phaseTimer = seconds;
        if (this.renderer) this.renderer.color = phase === "windup" ? WINDUP_COLOR : COLOR;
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
        super("Ghost", { size: 40, color: COLOR, health: 15 }, ContactDamage, GhostController);
        this.getComponent(EnemyState).loot = EnemyState.LOOT_BOSS;
        this.getComponent(GhostController).speed = speedOf(0.5);
    }
}

export const Ghost = new GhostPrefab();
