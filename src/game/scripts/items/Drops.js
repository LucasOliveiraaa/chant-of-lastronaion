import GameObject from "../../../engine/core/GameObject.js";
import Vector2 from "../../../engine/math/Vector2.js";
import PlayerState from "../player/PlayerState.js";
import ItemBody from "./ItemBody.js";

/** The chamber the player is in, or null. */
export function currentChamber() {
    return GameObject.findWithTag("player")?.getComponent(PlayerState)?.currentChamber ?? null;
}

/**
 * Drops a prefab (a pickup, an item, a chest) centered on `center`, world space. In a chamber
 * it belongs to the chamber, which keeps it while the player is away (ChamberManager.dropItem).
 * It pops out in a random direction, or `direction`, unless `pop` is false.
 * @returns {GameObject}
 */
export function dropPrefab(prefab, center, { chamber = currentChamber(), direction = null, pop = true } = {}) {
    const gameObject = chamber && !chamber.isDestroyed
        ? chamber.dropItem(prefab, center)
        : instantiateCentered(prefab, center);
    if (pop) gameObject.getComponent(ItemBody)?.pop(direction);
    return gameObject;
}

/** Instantiates the prefab so the middle of its rect lands on `center`. */
export function instantiateCentered(prefab, center) {
    const { scale } = prefab.transform;
    return GameObject.instantiate(prefab, new Vector2(center.x - scale.x / 2, center.y - scale.y / 2), 0);
}
