import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Renderer from "../../../engine/rendering/Renderer.js";
import SortingLayer from "../../../engine/rendering/SortingLayer.js";

// Between the room (SortingLayer.BACKGROUND) and everything standing in it.
const SHADOW_LAYER = SortingLayer.DEFAULT - 1;
const SEGMENTS = 24;

/** Fills an oval over its rect. */
class OvalRenderer extends Renderer {
    color = "rgba(0, 0, 0, 0.35)";

    render(graphics) {
        const { scale } = this.gameObject.transform;
        const rx = scale.x / 2;
        const ry = scale.y / 2;
        const points = [];
        for (let i = 0; i < SEGMENTS; i++) {
            const angle = (i / SEGMENTS) * Math.PI * 2;
            points.push(new Vector2(rx + Math.cos(angle) * rx, ry + Math.sin(angle) * ry));
        }
        graphics.fillPolygon(points, this.color);
    }
}

// An oval shadow on the floor under its GameObject, centered on its bottom edge.
export default class Shadow extends Component {
    /** Width, as a fraction of the object's width. */
    width = 0.8;
    /** Height in pixels. */
    height = 6;
    /** How far above the object's bottom edge the shadow's middle is, in pixels. */
    lift = 1;
    color = "rgba(0, 0, 0, 0.35)";

    #shadow = null;

    start() {
        this.#shadow = new GameObject("Shadow", OvalRenderer);
        this.#shadow.transform.setParent(this.gameObject.transform, false);
        const renderer = this.#shadow.getComponent(OvalRenderer);
        renderer.sortingLayer = SHADOW_LAYER;
        renderer.color = this.color;
        this.lateUpdate();
    }

    // Children don't inherit scale, so follow the object's.
    lateUpdate() {
        if (!this.#shadow || this.#shadow.isDestroyed) return;
        const { scale } = this.gameObject.transform;
        const width = scale.x * this.width;
        this.#shadow.transform.scale.set(width, this.height);
        this.#shadow.transform.position.set((scale.x - width) / 2, scale.y - this.lift - this.height / 2);
    }
}
