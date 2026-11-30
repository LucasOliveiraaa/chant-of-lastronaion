import World from "./engine/core/World.js";
import GameObject from "./engine/core/GameObject.js";
import Projectile, { EnemyProjectile } from "./game/scripts/combat/Projectile.js";
import Vector2 from "./engine/math/Vector2.js";
import { loadWeaponIconSheet } from "./game/scripts/weapons/WeaponIcons.js";
import { loadPlayerSheets } from "./game/scripts/player/PlayerSprite.js";
import { loadRockSprites } from "./game/scripts/dungeon/spawns/RockSprites.js";
import { Player } from "./game/scripts/player/Player.js";
import { Camera } from "./game/scripts/camera/Camera.js";
import { Dungeon } from "./game/scripts/dungeon/Dungeon.js";
import UICanvas from "./engine/ui/UICanvas.js";
import { Hearts } from "./game/scripts/gui/Hearts.js";
import { Minimap } from "./game/scripts/gui/Minimap.js";
import { WeaponSlot } from "./game/scripts/gui/WeaponSlot.js";
import { ItemSelection } from "./game/scripts/gui/ItemSelection.js";
import { Stats } from "./game/scripts/gui/Stats.js";
import { HeldItems } from "./game/scripts/gui/HeldItems.js";
import { Notices } from "./game/scripts/gui/Notices.js";
import { BossBar } from "./game/scripts/gui/BossBar.js";
import { GameFlow } from "./game/scripts/GameFlow.js";
import { createHud } from "./game/scripts/gui/Hud.js";
import Collider from "./engine/physics/Collider.js";
import { DEBUG_VIEW } from "./game/scripts/Config.js";

Collider.debugAll = DEBUG_VIEW;

const canvas = document.getElementById("game");



async function main() {
    await Promise.all([loadWeaponIconSheet(), loadPlayerSheets(), loadRockSprites()]);
    const ui = new GameObject("UI", UICanvas);
    ui.tag = "ui";
    // Hearts, minimap, weapon slot, stats, held items and item prompts go in here (hidden on the screens).
    createHud(ui);

    GameObject.instantiate(Hearts);
    GameObject.instantiate(Minimap);
    GameObject.instantiate(WeaponSlot);
    GameObject.instantiate(Stats);
    GameObject.instantiate(HeldItems);
    GameObject.instantiate(BossBar);
    GameObject.instantiate(Notices);
    GameObject.instantiate(ItemSelection);
    GameObject.instantiate(Camera);
    GameObject.instantiate(Player);
    GameObject.instantiate(Dungeon);
    // Last: its title, ending and death screens cover the HUD.
    GameObject.instantiate(GameFlow);

    // Enemies and items come from each chamber's spawn layer (dungeon/chambers/Chambers.js).

    const world = World.getInstance();
    await world.init(canvas);
    world.run();
}

main();
