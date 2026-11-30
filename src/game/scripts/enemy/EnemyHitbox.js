import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Collider from "../../../engine/physics/Collider.js";

export default class EnemyHitboxSetup extends Component {
    start() {
        const { scale } = this.gameObject.transform;
        const hitbox = new GameObject(`${this.gameObject.name} Hitbox`, Collider, EnemyHitbox);
        hitbox.transform.scale.set(scale.x, scale.y);
        hitbox.transform.setParent(this.gameObject.transform, false);
        hitbox.getComponent(Collider).isTrigger = true;
        hitbox.getComponent(EnemyHitbox).owner = this.gameObject;
    }
}

export class EnemyHitbox extends Component {
    owner = null;
}
