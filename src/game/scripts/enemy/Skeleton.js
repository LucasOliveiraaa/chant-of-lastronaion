import Component from "../../../engine/core/Component.js";
import Time from "../../../engine/core/Time.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import EnemyPrefab, { speedOf } from "./EnemyPrefab.js";
import EnemyState from "./EnemyState.js";
import EnemyAI from "./nav/EnemyAI.js";
import { retreatDirection } from "./nav/Steering.js";
import Projectile, { ProjectilePrefab } from "../combat/Projectile.js";
import EnemySprite from "./EnemySprite.js";
import { BONE_SPRITE } from "./EnemySheets.js";
import { PROJECTILE_HEIGHT } from "../Config.js";

// The bone from the skeleton's sheet, spinning as it flies; its hitbox is a small circle on the
// ground below it.
export const Bone = new ProjectilePrefab("Bone", {
    radius: 4,
    side: Projectile.ENEMY,
    sprite: {
        path: BONE_SPRITE.path,
        position: new Vector2(BONE_SPRITE.x, BONE_SPRITE.y),
        size: new Vector2(BONE_SPRITE.w, BONE_SPRITE.h),
    },
    spriteSize: new Vector2(20, Math.round(20 * BONE_SPRITE.h / BONE_SPRITE.w)),
    spin: 720,
});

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
            this.gameObject.getComponent(EnemySprite)?.play("attack", 0.45);
            Projectile.spawn(Bone, ai.position.subtract(new Vector2(0, PROJECTILE_HEIGHT)), {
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
        super("Skeleton", { size: 24, color: "#D8D2C0", health: 1.5, sheet: "skeleton", spriteHeight: 46 }, BoneThrower);
        this.getComponent(BoneThrower).speed = speedOf(0.8);
    }
}

export const Skeleton = new SkeletonPrefab();
