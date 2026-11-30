import Prefab from "../../../engine/core/Prefab.js";
import Collider from "../../../engine/physics/Collider.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import Renderer from "../../../engine/rendering/Renderer.js";
import PlayerWeapon from "../player/PlayerWeapon.js";
import Interactable from "../items/Interactable.js";
import ItemBody from "../items/ItemBody.js";
import Pickup from "../items/Pickup.js";
import { dropPrefab } from "../items/Drops.js";
import { announce } from "../gui/Notices.js";
import { itemScale } from "../items/Pickups.js";
import { renderWeaponIcon, ICON_PIXELS } from "./WeaponIcons.js";
import { Guitar, Drum, Flute } from "./Weapons.js";


class WeaponIconRenderer extends Renderer {
    weapon = null;

    render(graphics) {
        if (!this.weapon) return;
        const { scale } = this.gameObject.transform;
        renderWeaponIcon(graphics, this.weapon, 0, 0, scale.x, scale.y);
    }
}

/** Equips `weapon`, leaving the one held until then at `position`. */
export function equipWeapon(player, weapon, position) {
    const playerWeapon = player?.getComponent(PlayerWeapon);
    if (!playerWeapon) return;
    const previous = playerWeapon.weapon;
    playerWeapon.weapon = weapon;
    announce(weapon.displayName, weapon.description ?? "");
    if (previous && previous !== weapon) {
        const prefab = weaponPickupFor(previous);
        if (prefab) dropPrefab(prefab, position);
    }
}

class WeaponPickupPrefab extends Prefab {
    constructor(weapon) {
        super(`Weapon (${weapon.displayName})`, WeaponIconRenderer, Rigidbody, Collider, Pickup, Interactable);
        this.tag = "weapon";
        const size = Math.round(ICON_PIXELS * itemScale(weapon.name));
        this.transform.scale.set(size, size);
        this.getComponent(WeaponIconRenderer).weapon = weapon;
        ItemBody.setup(this, { mass: 0.8, radius: Math.round(size * 0.4) });

        const pickup = this.getComponent(Pickup);
        pickup.contact = false;
        pickup.weapon = weapon;
        pickup.onCollect = (it, _, player) => equipWeapon(player, it.weapon, it.gameObject.transform.worldCenter);

        const interactable = this.getComponent(Interactable);
        interactable.type = Interactable.RANGED;
        interactable.displayName = weapon.displayName;
        interactable.onInteract = (it, player) => it.gameObject.getComponent(Pickup)?.collect(player);
    }
}

export const GuitarPickup = new WeaponPickupPrefab(Guitar);
export const DrumPickup = new WeaponPickupPrefab(Drum);
export const FlutePickup = new WeaponPickupPrefab(Flute);

const PICKUPS = new Map([[Guitar, GuitarPickup], [Drum, DrumPickup], [Flute, FlutePickup]]);

export function weaponPickupFor(weapon) {
    return PICKUPS.get(weapon) ?? null;
}
