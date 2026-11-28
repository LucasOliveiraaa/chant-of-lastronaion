import Sprites from "../../../../engine/assets/Sprites.js";
import Component from "../../../../engine/core/Component.js";
import GameObject from "../../../../engine/core/GameObject.js";
import Prefab from "../../../../engine/core/Prefab.js";
import Time from "../../../../engine/core/Time.js";
import Vector2 from "../../../../engine/math/Vector2.js";
import SortingLayer from "../../../../engine/rendering/SortingLayer.js";
import SpriteRenderer from "../../../../engine/rendering/SpriteRenderer.js";
import { TILE_WIDTH } from "../../Config.js";

const DOOR_SPRITES = {
    normal: {
        path: "assets/sprites/normaldoor.png",
        sheetName: "NormalDoorSheet",
        frames: [
            ["NormalDoorFrame", new Vector2(7, 8)],
            ["NormalDoorBackground", new Vector2(71, 8)],
            ["NormalDoorLeftPlate", new Vector2(7, 55)],
            ["NormalDoorRightPlate", new Vector2(71, 55)],
        ],
        size: new Vector2(51, 35),
        // A door that needs a key: the right plate, with a padlock hanging over the left
        // plate, is the tile right below the normal one.
        lockedRight: { name: "NormalDoorLockedRightPlate", position: new Vector2(71, 102) },
    },
    boss: {
        path: "assets/sprites/bossroomdoor.png",
        sheetName: "BossDoorSheet",
        frames: [
            ["BossDoorFrame", new Vector2(1, 2)],
            ["BossDoorBackground", new Vector2(65, 2)],
            ["BossDoorLeftPlate", new Vector2(1, 48)],
            ["BossDoorRightPlate", new Vector2(65, 48)],
        ],
        size: new Vector2(63, 42),
        // Shown while open: a copy of the frame's bottom with the red light spilling out of
        // the door onto the floor. Its top `overlap` rows are the frame's bottom rows, so it
        // sits that far down the frame, its frame part right on the door's, and the light
        // lies on the floor tile in front of the door.
        footer: { name: "BossDoorFooter", position: new Vector2(65, 142), size: new Vector2(63, 50), overlap: 28 },
    },
};

const spriteLoads = new Map();

class DoorPlateRenderer extends SpriteRenderer {
    render(graphics) {
        const transform = this.gameObject.transform;
        const parent = transform.parent;
        if (!parent) {
            super.render(graphics);
            return;
        }

        graphics.save();
        graphics.clip(
            -transform.position.x,
            -transform.position.y,
            parent.scale.x,
            parent.scale.y
        );
        super.render(graphics);
        graphics.restore();
    }
}

async function loadDoorSprites(model) {
    if (!DOOR_SPRITES[model]) throw new RangeError(`Unknown door model "${model}".`);
    if (spriteLoads.has(model)) return spriteLoads.get(model);

    const promise = (async () => {
        const sprites = Sprites.getInstance();
        const config = DOOR_SPRITES[model];
        const sheet = await sprites.loadSpriteSheet(config.path, config.sheetName);
        const result = {};
        for (const [name, position] of config.frames) {
            result[name] = sprites.defineSprite(sheet, position, config.size, name);
        }
        const { footer, lockedRight } = config;
        return {
            lockedRight: lockedRight ? sprites.defineSprite(sheet, lockedRight.position, config.size, lockedRight.name) : null,
            frame: result[config.frames[0][0]],
            background: result[config.frames[1][0]],
            left: result[config.frames[2][0]],
            right: result[config.frames[3][0]],
            footer: footer ? sprites.defineSprite(sheet, footer.position, footer.size, footer.name) : null,
        };
    })();

    spriteLoads.set(model, promise);
    try {
        return await promise;
    } catch (error) {
        spriteLoads.delete(model);
        throw error;
    }
}

export class DoorSliders extends Component {
    static OPEN = "open";
    static CLOSED = "closed";

    _targetState = DoorSliders.CLOSED;
    _currentState = DoorSliders.CLOSED;
    _timer = 0;

    get _speed() {
        return this._maxDistance / this._duration;
    }

    start() {
        this.left = new GameObject("LeftDoorPlate", DoorPlateRenderer);
        this.right = new GameObject("RightDoorPlate", DoorPlateRenderer);

        const { scale } = this.gameObject.transform;
        // The right plate over the left: a locked door's padlock hangs over the left plate.
        for (const [plate, order] of [[this.left, 2], [this.right, 3]]) {
            plate.transform.setParent(this.gameObject.transform, false);
            plate.transform.scale.set(scale.x, scale.y);
            const renderer = plate.getComponent(SpriteRenderer);
            renderer.sortingLayer = SortingLayer.BACKGROUND;
            renderer.sortingOrder = order;
        }

        this._restPlates();
        if (this._sprites) this.setSprites(this._sprites.left, this._sprites.right);
    }

    update() {
        if (this._currentState === this._targetState) return;

        this._timer += Time.deltaTime;
        const progress = Math.min(this._timer / this._duration, 1);
        const distance = this._maxDistance * progress;

        if (this._targetState === DoorSliders.OPEN) {
            this.left.transform.position.x = -distance;
            this.right.transform.position.x = distance;
        } else {
            this.left.transform.position.x = -this._maxDistance * (1 - progress);
            this.right.transform.position.x = this._maxDistance * (1 - progress);
        }

        if (progress >= 1) {
            this._currentState = this._targetState;
            this._timer = 0;
            this._restPlates();
        }
    }

    _restPlates() {
        if (!this.left || !this.right) return;
        const distance = this._currentState === DoorSliders.OPEN ? this._maxDistance : 0;
        this.left.transform.position.x = -distance;
        this.right.transform.position.x = distance;
    }

    setSprites(leftSprite, rightSprite) {
        this._sprites = { left: leftSprite, right: rightSprite };
        this.left?.getComponent(SpriteRenderer).setSprite(leftSprite);
        this.right?.getComponent(SpriteRenderer).setSprite(rightSprite);
    }

    setTargetState(state) {
        if (state !== DoorSliders.OPEN && state !== DoorSliders.CLOSED) {
            throw new RangeError(`DoorSliders: unknown target state "${state}".`);
        }
        if (this._targetState === state) return;
        this._targetState = state;
        this._timer = 0;
    }

    open() {
        this.setTargetState(DoorSliders.OPEN);
    }

    close() {
        this.setTargetState(DoorSliders.CLOSED);
    }
}

export class DoorManager extends Component {
    static requiredComponents = [DoorSliders];

    model = "normal";
    /** Needs a key: shown with the padlocked right plate (normal doors only). */
    keyLocked = false;
    sliders = null;
    _sprites = null;
    _targetState = DoorSliders.CLOSED;

    async start() {
        this.sliders = this.gameObject.getComponent(DoorSliders);
        this.doorBackground = this.#makeLayer("DoorBackground", 1);
        this.frame = this.#makeLayer("DoorFrame", 4);
        this.footer = this.#makeLayer("DoorFooter", 5);
        this.footer.getComponent(SpriteRenderer).enabled = false;
        this.#placeFooter();

        this._sprites = await loadDoorSprites(this.model);
        if (this.isDestroyed) return;
        this.doorBackground.getComponent(SpriteRenderer).setSprite(this._sprites.background);
        this.frame.getComponent(SpriteRenderer).setSprite(this._sprites.frame);
        this.footer.getComponent(SpriteRenderer).setSprite(this._sprites.footer);
        this.#showPlates();
        this.setTargetState(this._targetState);
    }

    setKeyLocked(keyLocked) {
        this.keyLocked = !!keyLocked;
        this.#showPlates();
    }

    #showPlates() {
        if (!this._sprites) return;
        const right = this.keyLocked && this._sprites.lockedRight ? this._sprites.lockedRight : this._sprites.right;
        this.sliders.setSprites(this._sprites.left, right);
    }

    // In the door's own space (rotation 0 is a door in the top wall, the floor below it), so
    // the light always falls into the room, whatever side the door is on.
    #placeFooter() {
        const footer = DOOR_SPRITES[this.model].footer;
        if (!footer) return;
        const { scale } = this.gameObject.transform;
        const pixelY = scale.y / DOOR_SPRITES[this.model].size.y;
        const height = footer.size.y * pixelY;
        this.footer.transform.scale.set(scale.x, height);
        // Local offset from the door's top-left; it rotates with the door around its center.
        this.footer.transform.position.set(0, footer.overlap * pixelY);
    }

    #makeLayer(name, order) {
        const layer = new GameObject(name, SpriteRenderer);
        layer.transform.setParent(this.gameObject.transform, false);
        layer.transform.scale.set(this.gameObject.transform.scale.x, this.gameObject.transform.scale.y);

        const renderer = layer.getComponent(SpriteRenderer);
        renderer.sortingLayer = SortingLayer.BACKGROUND;
        renderer.sortingOrder = order;
        return layer;
    }

    setTargetState(state) {
        if (state !== DoorSliders.OPEN && state !== DoorSliders.CLOSED) {
            throw new RangeError(`DoorManager: unknown target state "${state}".`);
        }
        this._targetState = state;
        this.sliders?.setTargetState(state);
        if (this.footer) {
            this.footer.getComponent(SpriteRenderer).enabled = state === DoorSliders.OPEN && !!this._sprites?.footer;
        }
    }

    open() {
        this.setTargetState(DoorSliders.OPEN);
    }

    close() {
        this.setTargetState(DoorSliders.CLOSED);
    }
}

class DoorPrefab extends Prefab {
    constructor(name, model) {
        super(name, DoorSliders, DoorManager);
        this.getComponent(DoorManager).model = model;
    }
}

export const NormalDoor = new DoorPrefab("NormalDoor", "normal");
export const BossDoor = new DoorPrefab("BossDoor", "boss");
