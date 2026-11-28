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
import ContactDamage from "../../combat/ContactDamage.js";
import Hazard from "../../combat/Hazard.js";
import DungeonManager from "../../dungeon/DungeonManager.js";

const COLOR = "#E0D6B0";
const WINDUP_COLOR = "#FFF4C8";

// Boss. Walks toward the player and stops to attack, all attacks doing 0.5 damage:
//   summon  calls mini skeletons around himself.
//   swing   an arc in front of him with his weapon, toward the player.
//   slam    hits the ground, hurting everything around him.
export class SkeletonKingController extends Component {
    static requiredComponents = [Chaser, EnemyAI, EnemyState];

    damage = 0.5;
    // Seconds between attacks.
    attackInterval = 2.4;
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

    hitTime = 0.2;

    /** @type {GameObject[]} */
    minions = [];
    attacking = false;

    #timer = 0;
    #attackTimer = 0;
    #pendingSummon = false;

    start() {
        this.chaser = this.gameObject.getComponent(Chaser);
        this.ai = this.gameObject.getComponent(EnemyAI);
        this.state = this.gameObject.getComponent(EnemyState);
        this.renderer = this.gameObject.getComponent(SolidRenderer);
        // Its own list: a clone would share the prefab's array.
        this.minions = [];
        this.#timer = this.attackInterval * 0.6;
    }

    update() {
        const dt = Time.deltaTime;
        this.minions = this.minions.filter(minion => !minion.isDestroyed);

        if (this.attacking) {
            this.#attackTimer -= dt;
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
        const options = [];
        if (this.minions.length < this.maxMinions) options.push("summon");
        if (ai.inRange(this.swingReach)) options.push("swing");
        if (ai.inRange(this.slamReach)) options.push("slam");
        // Too far for his weapon and enough minions out: keep walking, try again soon.
        if (options.length === 0) {
            this.#timer = 0.4;
            return;
        }

        const attack = options[Math.floor(Math.random() * options.length)];
        const damage = this.state.getDealtDamage(this.damage);
        let windup;
        if (attack === "summon") {
            windup = this.summonTime;
            this.#pendingSummon = true;
        } else if (attack === "swing") {
            windup = this.swingWarning;
            Hazard.spawn({
                shape: "arc",
                center: ai.position,
                radius: this.swingRadius,
                direction: ai.directionToTarget.clone(),
                sweep: this.swingSweep,
                telegraph: windup,
                active: this.hitTime,
                damage,
            });
        } else {
            windup = this.slamWarning;
            Hazard.spawn({
                shape: "circle",
                center: ai.position,
                radius: this.slamRadius,
                telegraph: windup,
                active: this.hitTime,
                damage,
            });
        }

        this.attacking = true;
        this.chaser.paused = true;
        this.#attackTimer = windup + this.hitTime + this.recovery;
        if (this.renderer) this.renderer.color = WINDUP_COLOR;
    }

    #endAttack() {
        this.attacking = false;
        this.chaser.paused = false;
        this.#timer = this.attackInterval;
        if (this.renderer) this.renderer.color = COLOR;
    }

    #summon() {
        const chamber = DungeonManager.instance?.currentChamber;
        const grid = NavGrid.forChamber(chamber);
        const center = this.ai.position;
        const size = MiniSkeleton.transform.scale;
        const required = grid?.requiredClearance(Math.max(size.x, size.y) / 2) ?? 0;
        const distance = this.ai.bodyRadius + size.x;

        const start = Math.random() * Math.PI * 2;
        for (let i = 0; i < this.summonCount; i++) {
            const angle = start + (i / this.summonCount) * Math.PI * 2;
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
        super("Skeleton King", { size: 48, color: COLOR, health: 15 }, Chaser, ContactDamage, SkeletonKingController);
        this.getComponent(EnemyState).loot = EnemyState.LOOT_BOSS;
        this.getComponent(Chaser).speed = speedOf(0.65);
        this.getComponent(ContactDamage).damage = 0.5;
    }
}

export const SkeletonKing = new SkeletonKingPrefab();
