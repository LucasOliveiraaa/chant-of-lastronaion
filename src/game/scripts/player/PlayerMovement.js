import Component from "../../../engine/core/Component.js";
import Input from "../../../engine/input/Input.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import Time from "../../../engine/core/Time.js";
import PlayerState from "./PlayerState.js";
import PlayerSprite from "./PlayerSprite.js";
import { PLAYER_SPEED, PLAYER_ACCELERATION_TIME, PLAYER_STOP_TIME } from "../Config.js";

// Enemy speeds are fractions of it (enemy/EnemyPrefab.js speedOf).
export const SPEED = PLAYER_SPEED;
// Blinks per second while invulnerable after a hit.
const BLINK_RATE = 14;

export default class PlayerMovement extends Component {
    start() {
        this.sprite = this.gameObject.getComponent(PlayerSprite);
        this.rb = this.gameObject.getComponent(Rigidbody);
        this.playerState = this.gameObject.getComponent(PlayerState);

        this.sprite?.setAnimation("idle");

        Input.setAxisConfig("Horizontal", {
            negative: ["KeyA"],
            positive: ["KeyD"],
        });
        Input.setAxisConfig("Vertical", {
            negative: ["KeyW"],
            positive: ["KeyS"],
        });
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
            this.sprite?.setAnimation("idle");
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
        this.sprite?.setAnimation(direction);
    }

    // Flickers while invulnerable after a hit.
    #blink() {
        if (!this.sprite || !this.playerState) return;
        const blinking = this.playerState.isInvulnerable && !this.playerState.isDead;
        this.sprite.opacity = blinking && Math.floor(this.playerState.damageCooldownRemaining * BLINK_RATE) % 2 === 0 ? 0.3 : 1;
    }

    getDirectionFromInput(horizontal, vertical) {
        if (horizontal === 0 && vertical === 0) return "idle";
    
        if (horizontal > 0) return "walkEast";
        if (horizontal < 0) return "walkWest";
        if (vertical < 0) return "walkNorth";
        if (vertical > 0) return "walkSouth";
    }
}