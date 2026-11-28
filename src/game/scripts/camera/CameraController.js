import Component from "../../../engine/core/Component.js";
import World from "../../../engine/core/World.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Camera from "../../../engine/rendering/Camera.js";
import DungeonManager from "../dungeon/DungeonManager.js";
import { lerp } from "../dungeon/RoomTransition.js";
import { TILE_WIDTH, ROOM_WIDTH, ROOM_HEIGHT } from "../Config.js";

// Keeps the camera centered on the current room. It only moves while a room transition runs.
export default class CameraController extends Component {
    static requiredComponents = [Camera];

    #room = null;
    #slide = null; // { transition, fromCenter, toCenter }

    start() {
        this.camera = this.gameObject.getComponent(Camera);
        this.#refresh();
    }

    update() {
        if (DungeonManager.instance?.transition || this.#slide) return;
        this.#refresh();
    }

    // After CameraFollow's lateUpdate (it's added first), so the slide has the last word.
    lateUpdate() {
        const transition = DungeonManager.instance?.transition ?? null;

        if (transition) {
            if (this.#slide?.transition !== transition) this.#beginSlide(transition);
            this.#applySlide(transition.eased);
            return;
        }

        if (this.#slide) {
            const center = this.#slide.toCenter;
            this.#slide = null;
            this.#room = DungeonManager.instance?.currentChamber ?? null;
            this.camera.zoom = baseZoom();
            this.#setCenter(center);
        }
    }

    #beginSlide(transition) {
        this.#slide = {
            transition,
            fromCenter: this.gameObject.transform.worldCenter,
            toCenter: transition.to.getRoomCenter(),
        };
    }

    #applySlide(t) {
        const { fromCenter, toCenter } = this.#slide;
        const center = lerp(fromCenter, toCenter, t);
        this.#setCenter(center);
    }

    #refresh() {
        const room = DungeonManager.instance?.currentChamber ?? null;
        if (room !== this.#room) {
            this.#room = room;
            this.camera.zoom = baseZoom();
            if (room) this.#setCenter(room.getRoomCenter());
        }
    }

    #setCenter(center) {
        const transform = this.gameObject.transform;
        transform.worldPosition = new Vector2(center.x - transform.scale.x / 2, center.y - transform.scale.y / 2);
    }
}

function baseZoom() {
    return fitZoom() - 0.1;
}

function fitZoom() {
    const { canvas } = World.getInstance();
    if (!canvas) return 1;
    return Math.min(canvas.width / (ROOM_WIDTH * TILE_WIDTH), canvas.height / (ROOM_HEIGHT * TILE_WIDTH));
}
