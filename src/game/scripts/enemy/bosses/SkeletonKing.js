import Component from "../../../../engine/core/Component.js";
import GameObject from "../../../../engine/core/GameObject.js";
import Time from "../../../../engine/core/Time.js";
import Vector2 from "../../../../engine/math/Vector2.js";
import SolidRenderer from "../../../../engine/rendering/SolidRenderer.js";
import Chaser from "../Chaser.js";
import EnemyPrefab, { speedOf } from "../EnemyPrefab.js";
import EnemyState from "../EnemyState.js";
import EnemyAI from "../nav/EnemyAI.js";
import NavGrid from "../nav/NavGrid.js";
import { MiniSkeleton } from "../MiniSkeleton.js";
import BossPersonality from "./BossPersonality.js";
import EnemySprite from "../EnemySprite.js";
import ContactDamage from "../../combat/ContactDamage.js";
import Hazard from "../../combat/Hazard.js";
import DungeonManager from "../../dungeon/DungeonManager.js";

const COLOR = "#E0D6B0";
const ENRAGED_COLOR = "#E8C9A0";
const WINDUP_COLOR = "#FFF4C8";

// Boss: Rei Ossuário, lord of the crypts. Walks toward the player and stops to attack, all
// attacks doing 0.5 damage:
//   summon     calls mini skeletons around himself (enraged: one more).
//   swing      an arc in front of him toward the player (enraged: a second, wider swing).
//   slam       hits the ground, hurting everything around him.
//   bone rain  bones fall on the player and around them, one after another.
//   leap       (enraged) jumps and lands on where the player was, a slam where he lands.
// Enraged, he also attacks more often and recovers faster.
export class SkeletonKingController extends Component {
    static requiredComponents = [Chaser, EnemyAI, EnemyState, BossPersonality];

    damage = 0.5;
    // Seconds between attacks (enraged: x0.65).
    attackInterval = 2.3;
    // Seconds he stays still after an attack lands.
    recovery = 0.35;

    summonCount = 3;
    // No new summon while this many of his minis are alive.
    maxMinions = 4;
    summonTime = 0.7;

    swingRadius = 80;
    swingSweep = 140;
    swingWarning = 0.5;
    swingReach = 110;

    slamRadius = 95;
    slamWarning = 0.8;
    slamReach = 120;

    rainCount = 5;
    rainRadius = 28;
    rainSpread = 95;
    rainWarning = 0.9;
    rainStagger = 0.14;
    rainWindup = 0.45;

    leapRadius = 75;
    leapTime = 0.95;
    leapHeight = 70;
    // Only jumps at players farther than this.
    leapMinDistance = 100;

    hitTime = 0.2;

    /** @type {GameObject[]} */
    minions = [];
    attacking = false;

    #timer = 0;
    #attackTimer = 0;
    #pendingSummon = false;
    /** @type {{ target: Vector2, elapsed: number } | null} */
    #leap = null;
    /** Things to do a moment into the attack (the sprite's next pose): { at, run }. */
    #cues = [];

    get enraged() {
        return !!this.personality?.enraged;
    }

    start() {
        this.chaser = this.gameObject.getComponent(Chaser);
        this.ai = this.gameObject.getComponent(EnemyAI);
        this.state = this.gameObject.getComponent(EnemyState);
        this.renderer = this.gameObject.getComponent(SolidRenderer);
        this.personality = this.gameObject.getComponent(BossPersonality);
        this.sprite = this.gameObject.getComponent(EnemySprite);
        this.contact = this.gameObject.getComponent(ContactDamage);
        // Its own list: a clone would share the prefab's array.
        this.minions = [];
        this.#timer = this.attackInterval * 0.6;
        this.personality?.on("Enraged", () => {
            this.#paint(false);
            // Answers his own call right away.
            if (!this.attacking) this.#timer = 0.3;
        });
    }

    update() {
        const dt = Time.deltaTime;
        this.minions = this.minions.filter(minion => !minion.isDestroyed);

        if (this.attacking) {
            this.#attackTimer -= dt;
            for (const cue of this.#cues) cue.at -= dt;
            for (const cue of this.#cues.filter(cue => cue.at <= 0)) cue.run();
            this.#cues = this.#cues.filter(cue => cue.at > 0);
            if (this.#leap) this.#updateLeap(dt);
            if (this.#pendingSummon && this.#attackTimer <= this.recovery) {
                this.#pendingSummon = false;
                this.#summon();
            }
            if (this.#attackTimer <= 0) this.#endAttack();
            return;
        }

        this.#timer -= dt;
        if (this.#timer <= 0 && this.ai.target) this.#attack();
    }

    // His summons go with him.
    onDestroy() {
        for (const minion of this.minions) if (!minion.isDestroyed) minion.destroy();
    }

    #attack() {
        const { ai } = this;
        const options = ["rain"];
        if (this.minions.length < this.maxMinions) options.push("summon");
        if (ai.inRange(this.swingReach)) options.push("swing", "swing");
        if (ai.inRange(this.slamReach)) options.push("slam");
        if (this.enraged && !ai.inRange(this.leapMinDistance)) options.push("leap", "leap");

        const attack = options[Math.floor(Math.random() * options.length)];
        const damage = this.state.getDealtDamage(this.damage);
        let duration;
        if (attack === "summon") {
            duration = this.summonTime + this.recovery;
            this.#pendingSummon = true;
            this.sprite?.play("summon", this.summonTime + 0.2);
            this.personality?.say(this.enraged ? "A mim, meus súditos!" : "Levantem-se!", 1.4);
        } else if (attack === "swing") {
            this.#swing(this.swingRadius, this.swingWarning, damage);
            // The slash frames (the third on) come as the swing lands.
            this.sprite?.play("swing", this.swingWarning * 3);
            duration = this.swingWarning + this.hitTime + this.recovery;
            if (this.enraged) {
                // A second, wider swing right after the first.
                this.#swing(this.swingRadius * 1.3, this.swingWarning + 0.35, damage);
                duration += 0.35;
            }
        } else if (attack === "slam") {
            Hazard.spawn({ shape: "circle", center: ai.position, radius: this.slamRadius, telegraph: this.slamWarning, active: this.hitTime, damage });
            // Raises the mace, then strikes the ground as the slam lands.
            this.sprite?.hold("leap");
            this.#cues.push({ at: this.slamWarning, run: () => { this.sprite?.release(); this.sprite?.play("slam", 0.6); } });
            duration = this.slamWarning + this.hitTime + this.recovery;
        } else if (attack === "rain") {
            this.#boneRain(damage);
            this.sprite?.play("summon", this.rainWindup + 0.2);
            duration = this.rainWindup + this.recovery;
        } else {
            this.#startLeap(damage);
            this.sprite?.hold("leap");
            duration = this.leapTime + this.hitTime + this.recovery;
            this.personality?.say("Sinta o peso da coroa!", 1.5);
        }
        if (attack !== "summon" && attack !== "leap") this.personality?.chatter("attack", 0.3);

        this.attacking = true;
        this.chaser.paused = true;
        this.#attackTimer = duration * (this.enraged ? 0.85 : 1);
        this.#attackTimer = Math.max(this.#attackTimer, this.#leap ? this.leapTime + this.hitTime : 0);
        this.#paint(true);
    }

    #swing(radius, telegraph, damage) {
        Hazard.spawn({
            shape: "arc",
            center: this.ai.position,
            radius,
            direction: this.ai.directionToTarget.clone(),
            sweep: this.swingSweep,
            telegraph,
            active: this.hitTime,
            damage,
        });
    }

    // Bones fall on the player and around them, one after another.
    #boneRain(damage) {
        const count = this.rainCount + (this.enraged ? 2 : 0);
        const target = this.ai.targetPosition ?? this.ai.position;
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const distance = i === 0 ? 0 : this.rainSpread * Math.sqrt(Math.random());
            Hazard.spawn({
                shape: "circle",
                center: target.add(new Vector2(Math.cos(angle), Math.sin(angle)).multiply(distance)),
                radius: this.rainRadius,
                telegraph: this.rainWarning + i * this.rainStagger,
                active: this.hitTime,
                damage,
                warningColor: "rgba(230, 220, 190, 0.22)",
                activeColor: "rgba(240, 230, 200, 0.8)",
            });
        }
    }

    #startLeap(damage) {
        const target = this.#openPoint(this.ai.targetPosition ?? this.ai.position);
        Hazard.spawn({ shape: "circle", center: target, radius: this.leapRadius, telegraph: this.leapTime, active: this.hitTime, damage });
        this.#leap = { target, elapsed: 0 };
        if (this.contact) this.contact.active = false;
    }

    #updateLeap(dt) {
        const leap = this.#leap;
        leap.elapsed += dt;
        const t = Math.min(1, leap.elapsed / this.leapTime);
        if (this.personality) {
            this.personality.lift = Math.sin(t * Math.PI) * this.leapHeight;
            this.personality.expression = t < 1 ? "attack" : "windup";
        }
        // Drifts toward the landing spot while in the air.
        const { scale } = this.gameObject.transform;
        const from = this.gameObject.transform.worldCenter;
        const to = from.add(leap.target.subtract(from).multiply(Math.min(1, dt * 6 * t)));
        this.gameObject.transform.worldPosition = (t >= 1 ? leap.target : to).subtract(scale.divide(2));
        if (t < 1) return;

        this.#leap = null;
        if (this.personality) this.personality.lift = 0;
        if (this.contact) this.contact.active = true;
        this.sprite?.release();
        this.sprite?.play("slam", 0.6);
    }

    // The nearest spot he fits in (not in a pillar).
    #openPoint(point) {
        const chamber = DungeonManager.instance?.currentChamber;
        const grid = NavGrid.forChamber(chamber);
        if (!grid) return point;
        const { scale } = this.gameObject.transform;
        const cell = grid.nearestPassable(grid.cellX(point.x), grid.cellY(point.y), grid.requiredClearance(Math.max(scale.x, scale.y) / 2));
        return cell ? grid.cellCenter(cell.gx, cell.gy) : this.ai.position;
    }

    #endAttack() {
        this.attacking = false;
        for (const cue of this.#cues) cue.run();
        this.#cues = [];
        this.sprite?.release();
        this.chaser.paused = false;
        this.#timer = this.attackInterval * (this.enraged ? 0.65 : 1);
        this.#paint(false);
    }

    #paint(windup) {
        if (this.renderer) this.renderer.color = windup ? WINDUP_COLOR : this.enraged ? ENRAGED_COLOR : COLOR;
        if (this.personality && !this.#leap) this.personality.expression = windup ? "windup" : "idle";
    }

    #summon() {
        const chamber = DungeonManager.instance?.currentChamber;
        const grid = NavGrid.forChamber(chamber);
        const center = this.ai.position;
        const size = MiniSkeleton.transform.scale;
        const required = grid?.requiredClearance(Math.max(size.x, size.y) / 2) ?? 0;
        const distance = this.ai.bodyRadius + size.x;
        const count = this.summonCount + (this.enraged ? 1 : 0);

        const start = Math.random() * Math.PI * 2;
        for (let i = 0; i < count; i++) {
            const angle = start + (i / count) * Math.PI * 2;
            let point = center.add(new Vector2(Math.cos(angle), Math.sin(angle)).multiply(distance));
            if (grid) {
                const cell = grid.nearestPassable(grid.cellX(point.x), grid.cellY(point.y), required);
                if (!cell) continue;
                point = grid.cellCenter(cell.gx, cell.gy);
            }

            const minion = GameObject.instantiate(MiniSkeleton, point.subtract(size.divide(2)), 0);
            if (chamber && !chamber.isDestroyed) minion.transform.setParent(chamber.gameObject.transform, true);
            this.minions.push(minion);
        }
    }
}

// 65% of the player's speed, 15 health. Touching him hurts too.
export class SkeletonKingPrefab extends EnemyPrefab {
    constructor() {
        super("Skeleton King", { size: 44, color: COLOR, health: 15, sheet: "skeletonKing", spriteHeight: 84 }, Chaser, ContactDamage, BossPersonality, SkeletonKingController);
        this.getComponent(EnemyState).loot = EnemyState.LOOT_BOSS;
        this.getComponent(EnemyState).knockbackScale = 0;
        this.getComponent(Chaser).speed = speedOf(0.65);
        this.getComponent(ContactDamage).damage = 0.5;
        Object.assign(this.getComponent(BossPersonality), {
            bossName: "Rei Ossuário",
            bossTitle: "Senhor das criptas",
            style: "king",
            lines: {
                intro: ["Ajoelhe-se diante do seu rei.", "Meu reino é feito de ossos como os seus."],
                enraged: ["Ossos! A mim, meus ossos!", "Basta! Eu sou o rei!"],
                attack: ["Curve-se!", "Hah!", "Insolente!"],
                hurt: ["Como ousa?!", "Minha coroa!"],
            },
        });
    }
}

export const SkeletonKing = new SkeletonKingPrefab();
