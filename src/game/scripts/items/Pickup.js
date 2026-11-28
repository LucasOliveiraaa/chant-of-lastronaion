import Component from "../../../engine/core/Component.js";
import GameObject from "../../../engine/core/GameObject.js";
import PlayerState from "../player/PlayerState.js";

// Something the player takes: by walking into it (`contact`), or by pressing F in its range
// through an Interactable (contact = false; see items/Items.js). Taking it runs onCollect and
// removes it. While canCollectWith says no (a heart at full health), it stays a solid body the
// player pushes around.
//
// The functions get the pickup as an argument because prefab functions are shared with every
// copy, so a closure would point at the prefab.
export default class Pickup extends Component {
    contact = true;
    /** Its icon on the map (gui/MapIcons.js): "heart", or null for the "?" of anything left. */
    mapIcon = null;
    /** (pickup, playerState) => boolean; null always allows it. */
    canCollectWith = null;
    /** (pickup, playerState, player) => void */
    onCollect = null;

    canCollect(playerState) {
        if (!playerState || playerState.isDead) return false;
        return this.canCollectWith ? !!this.canCollectWith(this, playerState) : true;
    }

    /** Takes it, if the player can. Returns whether it was taken. */
    collect(player = GameObject.findWithTag("player")) {
        if (this.isDestroyed || !player) return false;
        const playerState = player.getComponent(PlayerState);
        if (playerState?.controlsLocked || !this.canCollect(playerState)) return false;

        this.onCollect?.(this, playerState, player);
        this.gameObject.destroy();
        return true;
    }

    onCollisionEnter(collision) {
        this.#touched(collision.gameObject);
    }

    // Still touching when it becomes collectible (the player got hurt leaning on a heart).
    onCollisionStay(collision) {
        this.#touched(collision.gameObject);
    }

    #touched(other) {
        if (this.contact && other?.compareTag("player")) this.collect(other);
    }
}
