import GameObject from "../../../engine/core/GameObject.js";
import Time from "../../../engine/core/Time.js";
import Vector2 from "../../../engine/math/Vector2.js";
import Collider from "../../../engine/physics/Collider.js";
import Renderer from "../../../engine/rendering/Renderer.js";
import SortingLayer from "../../../engine/rendering/SortingLayer.js";
import PlayerState from "../player/PlayerState.js";
import DungeonManager from "../dungeon/DungeonManager.js";

const ARC_STEPS = 16;

/**
 * A telegraphed attack area on the ground: drawn faintly for `telegraph` seconds as a
 * warning, then hurts the player while `active`, then disappears. Bosses use it for lasers,
 * weapon swings and ground slams. Shapes are in world space:
 *
 *   { shape: "rect", min: Vector2, max: Vector2 }
 *   { shape: "circle", center: Vector2, radius }
 *   { shape: "arc", center: Vector2, radius, direction: Vector2, sweep (degrees) }
 */
export default class Hazard extends Renderer {
    shape = "circle";
    min = Vector2.zero();
    max = Vector2.zero();
    center = Vector2.zero();
    radius = 0;
    direction = Vector2.right();
    sweep = 90;

    telegraph = 0.6;
    active = 0.2;
    damage = 0.5;
    warningColor = "rgba(255, 40, 40, 0.22)";
    activeColor = "rgba(255, 70, 50, 0.75)";

    elapsed = 0;

    /** Spawns a hazard parented to the current chamber, so leaving the room removes it. */
    static spawn(options) {
        const gameObject = new GameObject("Hazard", Hazard);
        const hazard = gameObject.getComponent(Hazard);
        Object.assign(hazard, options);
        hazard.sortingLayer = SortingLayer.BACKGROUND;
        hazard.sortingOrder = 10;
        hazard.#fitTransform();

        const chamber = DungeonManager.instance?.currentChamber;
        if (chamber && !chamber.isDestroyed) gameObject.transform.setParent(chamber.gameObject.transform, true);
        return hazard;
    }

    get isActive() {
        return this.elapsed >= this.telegraph && this.elapsed < this.telegraph + this.active;
    }

    update() {
        this.elapsed += Time.deltaTime;
        if (this.isActive) this.#hurtPlayer();
        if (this.elapsed >= this.telegraph + this.active) this.gameObject.destroy();
    }

    /** Whether a circle (world space) touches the area. */
    overlapsCircle(point, r) {
        switch (this.shape) {
            case "rect": {
                const x = Math.max(this.min.x, Math.min(point.x, this.max.x));
                const y = Math.max(this.min.y, Math.min(point.y, this.max.y));
                return (point.x - x) ** 2 + (point.y - y) ** 2 <= r * r;
            }
            case "circle":
                return point.distanceTo(this.center) <= this.radius + r;
            case "arc": {
                const offset = point.subtract(this.center);
                const distance = offset.length();
                if (distance > this.radius + r) return false;
                if (distance <= r) return true;
                const cos = (offset.x * this.direction.x + offset.y * this.direction.y) / (distance * this.direction.length());
                const angle = Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
                // r widens the edges a little, like it does for the other shapes.
                return angle <= this.sweep / 2 + Math.asin(Math.min(1, r / distance)) * 180 / Math.PI;
            }
        }
        return false;
    }

    #hurtPlayer() {
        const player = GameObject.findWithTag("player");
        const state = player?.getComponent(PlayerState);
        if (!state) return;

        const collider = player.getComponent(Collider);
        const bounds = collider ? collider.getBounds(player) : null;
        const center = bounds ? bounds.min.add(bounds.max).divide(2) : player.transform.worldCenter;
        const r = bounds ? Math.min(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y) / 2 : 0;
        if (this.overlapsCircle(center, r)) state.takeDamage(this.damage, this.gameObject.transform.worldCenter);
    }

    // The transform covers the shape's box, so the renderer isn't culled off-screen.
    #fitTransform() {
        const { min, max } = this.#box();
        this.gameObject.transform.position.set(min.x, min.y);
        this.gameObject.transform.scale.set(Math.max(1, max.x - min.x), Math.max(1, max.y - min.y));
    }

    #box() {
        if (this.shape === "rect") return { min: this.min, max: this.max };
        const r = new Vector2(this.radius, this.radius);
        return { min: this.center.subtract(r), max: this.center.add(r) };
    }

    // Points of the arc's pie slice, in world space.
    #arcPoints() {
        const base = Math.atan2(this.direction.y, this.direction.x);
        const half = this.sweep / 2 * Math.PI / 180;
        const points = [this.center];
        for (let i = 0; i <= ARC_STEPS; i++) {
            const angle = base - half + (2 * half * i) / ARC_STEPS;
            points.push(this.center.add(new Vector2(Math.cos(angle), Math.sin(angle)).multiply(this.radius)));
        }
        return points;
    }

    render(graphics) {
        // Drawn in the transform's space: (0, 0) is the box's top-left corner.
        const origin = this.gameObject.transform.worldPosition;
        const color = this.isActive ? this.activeColor : this.warningColor;
        // The warning fills up as the attack nears.
        const charge = this.isActive ? 1 : Math.min(1, this.elapsed / Math.max(this.telegraph, 1e-6));

        switch (this.shape) {
            case "rect": {
                const w = this.max.x - this.min.x, h = this.max.y - this.min.y;
                graphics.fillRect(0, 0, w, h, this.warningColor);
                if (this.isActive) graphics.fillRect(0, 0, w, h, color);
                else {
                    // Grows from the middle line of the beam.
                    const horizontal = w >= h;
                    const size = (horizontal ? h : w) * charge;
                    if (horizontal) graphics.fillRect(0, (h - size) / 2, w, size, this.warningColor);
                    else graphics.fillRect((w - size) / 2, 0, size, h, this.warningColor);
                }
                break;
            }
            case "circle": {
                const c = this.center.subtract(origin);
                graphics.fillCircle(c.x, c.y, this.radius, this.warningColor);
                graphics.fillCircle(c.x, c.y, this.radius * charge, color);
                break;
            }
            case "arc": {
                const points = this.#arcPoints().map(point => point.subtract(origin));
                graphics.fillPolygon(points, this.warningColor);
                if (this.isActive) graphics.fillPolygon(points, color);
                else graphics.strokePolygon(points, this.activeColor, 1);
                break;
            }
        }
    }
}
