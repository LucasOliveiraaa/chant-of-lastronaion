import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Collider from "../../../engine/physics/Collider.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import PlayerState from "../player/PlayerState.js";
import Pickup from "./Pickup.js";
import Shadow from "./Shadow.js";
import { ITEM_FRICTION, ITEM_PUSH_SPEED } from "../Config.js";

// Velocity lost per second (Config.js ITEM_FRICTION): slides a little after a push, then stops.
const DAMPING = ITEM_FRICTION;
const BOUNCINESS = 0.3;
// Speed (pixels per second) a projectile's hit gives a body of mass 1; lighter ones fly further.
const PUSH_SPEED = ITEM_PUSH_SPEED;
// Speed a dropped item pops out with, so a pile spreads out.
const POP_SPEED = 180;
// Pull of the Magnet, in pixels per second squared, on pickups the player can take.
const MAGNET_ACCELERATION = 1400;

// The physical body every item on the floor has (pickups, items, chests): it slides when the
// player, an enemy or a projectile pushes it, and casts a shadow.
export default class ItemBody extends Component {
    static requiredComponents = [Rigidbody, Collider];

    /**
     * Gives a prefab its item body: a round solid collider, low friction, no gravity.
     * @param {import("../../../engine/core/Prefab.js").default} prefab
     * @param {{ radius?: number, mass?: number }} [options]
     */
    static setup(prefab, { radius, mass = 0.5 } = {}) {
        if (!prefab.getComponent(ItemBody)) prefab.addComponent(ItemBody);
        if (!prefab.getComponent(Shadow)) prefab.addComponent(Shadow);

        const rb = prefab.getComponent(Rigidbody);
        rb.gravityScale = 0;
        rb.freezeRotation = true;
        rb.mass = mass;
        rb.linearDamping = DAMPING;
        rb.bounciness = BOUNCINESS;

        const { scale } = prefab.transform;
        const collider = prefab.getComponent(Collider);
        collider.type = Collider.CIRCLE;
        collider.radius = radius ?? Math.min(scale.x, scale.y) / 2;
    }

    get rigidbody() {
        return this.gameObject.getComponent(Rigidbody);
    }

    /** Knocks it along `direction` (a projectile's hit). */
    push(direction, speed = PUSH_SPEED) {
        const rb = this.rigidbody;
        if (!rb || direction.length() === 0) return;
        rb.velocity = rb.velocity.add(direction.normalize().multiply(speed / Math.max(rb.mass, 0.1)));
    }

    /** Sends it off in a random direction (or `direction`), as it drops. */
    pop(direction = null, speed = POP_SPEED) {
        const angle = Math.random() * Math.PI * 2;
        const rb = this.rigidbody;
        if (!rb) return;
        rb.velocity = (direction ?? new Vector2(Math.cos(angle), Math.sin(angle))).normalize().multiply(speed * (0.6 + Math.random() * 0.4));
    }

    fixedUpdate() {
        const pickup = this.gameObject.getComponent(Pickup);
        if (!pickup?.contact) return;

        const player = GameObject.findWithTag("player");
        const playerState = player?.getComponent(PlayerState);
        if (!playerState?.magnet || !pickup.canCollect(playerState)) return;

        const toPlayer = player.transform.worldCenter.subtract(this.gameObject.transform.worldCenter);
        if (toPlayer.length() < 1) return;
        const rb = this.rigidbody;
        rb.addForce(toPlayer.normalize().multiply(MAGNET_ACCELERATION * rb.mass));
    }
}
