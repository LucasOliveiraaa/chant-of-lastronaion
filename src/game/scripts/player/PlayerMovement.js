import Sprites from "../../../engine/assets/Sprites.js";
import Animations, { frames } from "../../../engine/animation/Animations.js";
import Component from "../../../engine/core/Component.js";
import Animator from "../../../engine/animation/Animator.js";
import Input from "../../../engine/input/Input.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import Time from "../../../engine/core/Time.js";
import SpriteRenderer from "../../../engine/rendering/SpriteRenderer.js";
import PlayerState from "./PlayerState.js";
import { PLAYER_SPEED, PLAYER_ACCELERATION_TIME, PLAYER_STOP_TIME } from "../Config.js";

// Enemy speeds are fractions of it (enemy/EnemyPrefab.js speedOf).
export const SPEED = PLAYER_SPEED;
// Blinks per second while invulnerable after a hit.
const BLINK_RATE = 14;

export default class PlayerMovement extends Component {
    async start() {
        const sprites = Sprites.getInstance();
        const sheet = await sprites.loadSpriteSheet("assets/sprites/player.png");

        const sps = sprites.sliceSpriteSheet(sheet, 54, 13);

        const animations = Animations.getInstance();

        const getIds = (start, count) => sps.slice(start, start + count);

        animations.defineAnimation("idle", {
            frames: frames(getIds(312, 2), 0.5),
            loop: true
        });
        animations.defineAnimation("walkNorth", {
            frames: frames(getIds(494, 8), 0.5),
            loop: true
        });
        animations.defineAnimation("walkWest", {
            frames: frames(getIds(507, 8), 0.5),
            loop: true
        });
        animations.defineAnimation("walkSouth", {
            frames: frames(getIds(520, 8), 0.5),
            loop: true
        });
        animations.defineAnimation("walkEast", {
            frames: frames(getIds(533, 8), 0.5),
            loop: true
        });

        console.log(sps.length, sps[312], sps[313], sps[494], sps[520]);

        this.anim = this.gameObject.getComponent(Animator);
        this.rb = this.gameObject.getComponent(Rigidbody);
        this.playerState = this.gameObject.getComponent(PlayerState);

        this.anim.setAnimation("idle");

        Input.setAxisConfig("Horizontal", {
            negative: ["KeyA"],
            positive: ["KeyD"],
        });
        Input.setAxisConfig("Vertical", {
            negative: ["KeyW"],
            positive: ["KeyS"],
        })
    }

    // The walking velocity, apart from knockback: it speeds up and slows down instead of
    // jumping, so movement has a little weight.
    #walk = Vector2.zero();

    update() {
        this.#blink();
        if (!this.rb) return;

        if (this.playerState?.controlsLocked) {
            this.#walk = Vector2.zero();
            this.rb.velocity = Vector2.zero();
            this.anim?.setAnimation("idle");
            return;
        }

        const horizontal = Input.getAxis("Horizontal");
        const vertical = Input.getAxis("Vertical");
        const dir = new Vector2(horizontal, vertical).normalize();

        const topSpeed = SPEED * (this.playerState?.speedMultiplier ?? 1);
        const wanted = dir.multiply(topSpeed);
        const moving = dir.length() > 0;
        // Reaches full speed in PLAYER_ACCELERATION_TIME, stops in PLAYER_STOP_TIME.
        const rate = topSpeed / Math.max(1e-3, moving ? PLAYER_ACCELERATION_TIME : PLAYER_STOP_TIME);
        const change = wanted.subtract(this.#walk);
        const maxChange = rate * Time.deltaTime;
        this.#walk = change.length() <= maxChange ? wanted : this.#walk.add(change.normalize().multiply(maxChange));

        this.rb.velocity = this.#walk.add(this.playerState?.knockbackVelocity ?? Vector2.zero());

        const direction = this.getDirectionFromInput(horizontal, vertical);
        this.anim.setAnimation(direction);
    }

    // Flickers while invulnerable after a hit.
    #blink() {
        const renderer = this.gameObject.getComponent(SpriteRenderer);
        if (!renderer || !this.playerState) return;
        const blinking = this.playerState.isInvulnerable && !this.playerState.isDead;
        renderer.opacity = blinking && Math.floor(this.playerState.damageCooldownRemaining * BLINK_RATE) % 2 === 0 ? 0.3 : 1;
    }

    getDirectionFromInput(horizontal, vertical) {
        if (horizontal === 0 && vertical === 0) return "idle";
    
        if (horizontal > 0) return "walkEast";
        if (horizontal < 0) return "walkWest";
        if (vertical < 0) return "walkNorth";
        if (vertical > 0) return "walkSouth";
    }
}