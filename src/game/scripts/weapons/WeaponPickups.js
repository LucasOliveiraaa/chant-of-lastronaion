import Prefab from "../../../engine/core/Prefab.js";
import Collider from "../../../engine/physics/Collider.js";
import Rigidbody from "../../../engine/physics/Rigidbody.js";
import Renderer from "../../../engine/rendering/Renderer.js";
import Sprites from "../../../engine/assets/Sprites.js";
import PlayerWeapon from "../player/PlayerWeapon.js";
import Interactable from "../items/Interactable.js";
import ItemBody from "../items/ItemBody.js";
import Pickup from "../items/Pickup.js";
import { dropPrefab } from "../items/Drops.js";
import { announce } from "../gui/Notices.js";
import { itemScale } from "../items/Pickups.js";
import { drawWeaponIcon, ICON_PIXELS } from "./WeaponIcons.js";
import { Guitar, Drum, Flute } from "./Weapons.js";

// A weapon lying on the floor. Taken with F in its range, never on contact (the player pushes
// it around until then). Taking one equips it, and the weapon held until then is left in its
// place, so the choice can be changed. Weapons are never dropped as loot: chambers place them
// (the first floor's start room offers all three).

class WeaponIconRenderer extends Renderer {
    weapon = null;

    render(graphics) {
        const { scale } = this.gameObject.transform;
        const icon = this.weapon?.icon != null ? Sprites.getInstance().getSprite(this.weapon.icon) : null;
        graphics.imageSmoothing = false;
        if (icon) graphics.drawSprite(icon, 0, 0, scale.x, scale.y);
        else drawWeaponIcon(graphics, this.weapon?.name, 0, 0, Math.min(scale.x, scale.y));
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
