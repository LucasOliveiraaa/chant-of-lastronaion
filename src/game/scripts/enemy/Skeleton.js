import Component from "../../../engine/core/Component.js";
import Time from "../../../engine/core/Time.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import EnemyPrefab, { speedOf } from "./EnemyPrefab.js";
import EnemyState from "./EnemyState.js";
import EnemyAI from "./nav/EnemyAI.js";
import { retreatDirection } from "./nav/Steering.js";
import Projectile, { ProjectilePrefab } from "../combat/Projectile.js";

export const Bone = new ProjectilePrefab("Bone", { color: "#EDE6D3", radius: 4, side: Projectile.ENEMY });

// Keeps its distance from the player while throwing bones at it.
export class BoneThrower extends Component {
    static requiredComponents = [Rigidbody, EnemyAI, EnemyState];

    speed = 0;
    // Backs away when closer than this, walks closer when farther than `maxDistance` or
    // when it can't see the player.
    minDistance = 100;
    maxDistance = 170;
    // Seconds between throws.
    cooldown = 1.6;
    damage = 0.5;
    boneSpeed = 220;
    range = 300;

    #timer = 0;

    start() {
        this.rb = this.gameObject.getComponent(Rigidbody);
        this.ai = this.gameObject.getComponent(EnemyAI);
        this.state = this.gameObject.getComponent(EnemyState);
        // Not all at once when a room fills up.
        this.#timer = this.cooldown * (0.5 + Math.random() * 0.5);
    }

    update() {
        const { ai } = this;
        let direction = Vector2.zero();
        if (ai.target) {
            if (ai.distance < this.minDistance) direction = retreatDirection(ai);
            else if (ai.distance > this.maxDistance || !ai.hasLineOfSight) direction = ai.direction;
        }
        this.rb.velocity = direction.multiply(this.speed * this.state.speedMultiplier);

        this.#timer -= Time.deltaTime;
        if (this.#timer <= 0 && ai.canShoot(this.range)) {
            this.#timer = this.cooldown;
            Projectile.spawn(Bone, ai.position, {
                direction: ai.directionToTarget,
                damage: this.state.getDealtDamage(this.damage),
                speed: this.boneSpeed,
            });
        }
    }
}

// 80% of the player's speed, 1.5 health; each bone does 0.5 damage.
export class SkeletonPrefab extends EnemyPrefab {
    constructor() {
        super("Skeleton", { size: 26, color: "#D8D2C0", health: 1.5 }, BoneThrower);
        this.getComponent(BoneThrower).speed = speedOf(0.8);
    }
}

export const Skeleton = new SkeletonPrefab();
