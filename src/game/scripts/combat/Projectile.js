import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Prefab from "../../../engine/core/Prefab.js";
import Time from "../../../engine/core/Time.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Collider from "../../../engine/physics/Collider.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import SolidRenderer from "../../../engine/rendering/SolidRenderer.js";
import EnemyState from "../enemy/EnemyState.js";
import { EnemyHitbox } from "../enemy/EnemyHitbox.js";
import PlayerState from "../player/PlayerState.js";
import ItemBody from "../items/ItemBody.js";
import SpriteRenderer from "../../../engine/rendering/SpriteRenderer.js";
import { SheetSprite } from "../items/SheetSprite.js";
import { PROJECTILE_HEIGHT } from "../Config.js";

const EPSILON = 1e-6;

// A trigger that flies in a straight line, damages the opposite side and is consumed by
// whatever solid thing it touches. Spawn it from a ProjectilePrefab with Projectile.spawn.
export default class Projectile extends Component {
    static PLAYER = "player";
    static ENEMY = "enemy";

    static requiredComponents = [Rigidbody, Collider];

    // Projectile.PLAYER, Projectile.ENEMY, or null for a projectile that hits nothing.
    side = null;
    damage = 0.5;
    // Pixels per second.
    speed = 300;
    // Seconds until it disappears; Infinity lives until it hits something.
    lifetime = 2;
    direction = new Vector2(0, 0);
    // Shared by a volley so each target takes its damage once (Set of EnemyState/PlayerState).
    hitTargets = null;

    #elapsed = 0;

    /**
     * Instantiates a projectile prefab centered on position and launches it.
     * Omitted options keep the prefab's values.
     */
    static spawn(prefab, position, options = {}) {
        const projectile = GameObject.instantiate(prefab).getComponent(Projectile);
        if (!projectile) {
            throw new TypeError("Projectile.spawn: the prefab has no Projectile component.");
        }

        projectile.launch(position, options);
        return projectile;
    }

    // Places the projectile (centered on position) and sets its flight. Call before it starts.
    launch(position, {
        side = this.side,
        direction = this.direction,
        damage = this.damage,
        speed = this.speed,
        lifetime = this.lifetime,
        hitTargets = this.hitTargets,
    } = {}) {
        if (side !== null && side !== Projectile.PLAYER && side !== Projectile.ENEMY) {
            throw new RangeError(`Projectile: unknown side "${side}".`);
        }
        if (!(damage >= 0) || !Number.isFinite(damage)) {
            throw new RangeError("Projectile: damage must be a finite number >= 0.");
        }
        if (!(speed > 0) || !Number.isFinite(speed)) {
            throw new RangeError("Projectile: speed must be a finite number > 0.");
        }
        if (!(lifetime > 0)) {
            throw new RangeError("Projectile: lifetime must be > 0 (Infinity for no limit).");
        }

        const { transform } = this.gameObject;
        transform.worldPosition = new Vector2(
            position.x - transform.scale.x / 2,
            position.y - transform.scale.y / 2
        );

        this.side = side;
        this.direction = direction.normalize();
        this.damage = damage;
        this.speed = speed;
        this.lifetime = lifetime;
        this.hitTargets = hitTargets;
        this.#elapsed = 0;
    }

    start() {
        this.rb = this.gameObject.getComponent(Rigidbody);
        this.rb.velocity = this.direction.multiply(this.speed * this.#slow);
    }

    // Enemy projectiles slow down with the enemies (the Hourglass).
    get #slow() {
        return this.side === Projectile.ENEMY ? EnemyState.slowFactor : 1;
    }

    // Runs right after the physics step that moved it, so elapsed time maps exactly to distance.
    // Elapsed time is counted at the projectile's own pace, so a slowed one still flies its range.
    fixedUpdate() {
        const slow = this.#slow;
        this.rb.velocity = this.direction.multiply(this.speed * slow);
        if (this.lifetime === Infinity) return;

        const dt = Time.deltaTime * slow;
        this.#elapsed += dt;

        const remaining = this.lifetime - this.#elapsed;
        if (remaining <= EPSILON) {
            this.gameObject.destroy();
        } else if (remaining < dt) {
            // Shorten the last step so it stops on its range instead of overshooting it.
            this.rb.velocity = this.direction.multiply(this.speed * slow * remaining / dt);
        }
    }

    onTriggerEnter(collider) {
        const other = collider.gameObject;
        if (!other || this.side === null || this.isDestroyed) return;
        // Doors, pickups and other projectiles don't stop it.
        const hitbox = other.getComponent(EnemyHitbox);
        if ((collider.isTrigger && !hitbox) || other.getComponent(Projectile)) return;

        // Items on the floor are knocked along and let it through.
        const item = other.getComponent(ItemBody);
        if (item) {
            item.push(this.direction);
            return;
        }

        const player = other.getComponent(PlayerState);
        const enemy = other.getComponent(EnemyState) ?? hitbox?.owner?.getComponent(EnemyState);
        const ally = this.side === Projectile.PLAYER ? player : enemy;
        const target = this.side === Projectile.PLAYER ? enemy : player;

        if (ally) return;

        // A volley hurts each target once, but every projectile that reaches a target is
        // spent, even when that target was already hurt: a volley can't sweep a whole room.
        if (target && !this.hitTargets?.has(target)) {
            this.hitTargets?.add(target);
            if (target === player) target.takeDamage(this.damage, this.gameObject.transform.worldCenter);
            else target.takeDamage(this.damage, this.direction);
        }

        this.gameObject.destroy();
    }
}

// Draws a projectile's sprite on a child object, which can turn (wobble, spin) without
// turning the projectile: its collider's offset would turn with it, off the ground line.
export class ProjectileSprite extends Component {
    /** { path, position, size } in a sheet. */
    sprite = null;
    /** On-screen size, pixels. */
    size = new Vector2(12, 12);
    /** Degrees per second it spins (0: none). */
    spin = 0;
    /** Degrees it rocks side to side (0: none). */
    wobble = 0;

    #child = null;
    #time = Math.random() * 10;

    start() {
        this.#child = new GameObject("Projectile Sprite", SpriteRenderer, SheetSprite);
        const transform = this.#child.transform;
        transform.setParent(this.gameObject.transform, false);
        transform.scale.set(this.size.x, this.size.y);
        const { scale } = this.gameObject.transform;
        transform.position.set((scale.x - this.size.x) / 2, (scale.y - this.size.y) / 2);
        this.#child.getComponent(SpriteRenderer).imageSmoothing = false;
        Object.assign(this.#child.getComponent(SheetSprite), this.sprite);
    }

    update() {
        if (!this.#child || this.#child.isDestroyed) return;
        this.#time += Time.deltaTime;
        this.#child.transform.rotation = this.spin
            ? (this.#time * this.spin) % 360
            : Math.sin(this.#time * 12) * this.wobble;
    }
}

/**
 * A projectile: a trigger circle of `radius` on the ground (PROJECTILE_HEIGHT below its middle,
 * unless `colliderOffset` says otherwise), drawn as a `sprite` ({ path, position, size } in a
 * sheet; `spriteSize` pixels on screen, turning with `spin` or `wobble`) or a square of `color`.
 */
export class ProjectilePrefab extends Prefab {
    constructor(name = "Projectile", {
        color = "#FFFF00",
        radius = 5,
        side = null,
        colliderOffset = new Vector2(0, PROJECTILE_HEIGHT),
        sprite = null,
        spriteSize = new Vector2(radius * 2, radius * 2),
        spin = 0,
        wobble = 0,
    } = {}) {
        super(name, ...(sprite ? [ProjectileSprite] : [SolidRenderer]), Rigidbody, Collider, Projectile);

        this.tag = "projectile";
        this.transform.scale.set(radius * 2, radius * 2);

        if (sprite) Object.assign(this.getComponent(ProjectileSprite), { sprite, size: spriteSize, spin, wobble });
        else this.getComponent(SolidRenderer).color = color;

        const rb = this.getComponent(Rigidbody);
        rb.gravityScale = 0;
        rb.freezeRotation = true;
        rb.collisionDetectionMode = "continuous";

        // A trigger, so a volley spawned inside its shooter doesn't push or hit it.
        const collider = this.getComponent(Collider);
        collider.type = Collider.CIRCLE;
        collider.radius = radius;
        collider.isTrigger = true;
        collider.offset = colliderOffset;

        this.getComponent(Projectile).side = side;
    }
}

// A note of assets/sprites/projectile_notes.png: 0 the player's (gold), 1 the phantom's (violet).
export function noteSprite(index) {
    return { path: "assets/sprites/projectile_notes.png", position: new Vector2(16 * index, 0), size: new Vector2(16, 16) };
}

export const EnemyProjectile = new ProjectilePrefab("EnemyProjectile", {
    side: Projectile.ENEMY,
});
// The player's music: a gold note.
export const PlayerProjectile = new ProjectilePrefab("PlayerProjectile", {
    radius: 6,
    side: Projectile.PLAYER,
    sprite: noteSprite(0),
    spriteSize: new Vector2(18, 18),
    wobble: 14,
});