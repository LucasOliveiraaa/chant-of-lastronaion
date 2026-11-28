import GameObject from "../../../engine/core/GameObject.js";
import RectTransform from "../../../engine/ui/RectTransform.js";

// The in-game HUD (hearts, minimap, weapon slot, item prompts) lives under one container,
// so the title, ending and death screens can hide all of it at once. HUD scripts parent
// their elements to the GameObject tagged HUD_TAG, never straight to the UI canvas.
export const HUD_TAG = "hud";

/** Creates the HUD container under the UI canvas. Call once, before the HUD scripts start. */
export function createHud(ui) {
    const hud = new GameObject("HUD", RectTransform);
    hud.tag = HUD_TAG;
    const rt = hud.transform;
    rt.setParent(ui.transform, false);
    rt.anchorMin.set(0, 0);
    rt.anchorMax.set(1, 1);
    rt.sizeDelta.set(0, 0);
    return hud;
}

/**
 * Shows or hides the whole HUD. Hidden, it is off the UI canvas, so nothing of it draws or
 * takes clicks; its scripts keep running and its elements are kept for when it comes back.
 */
export function setHudVisible(visible) {
    const hud = GameObject.findWithTag(HUD_TAG);
    const ui = GameObject.findWithTag("ui");
    if (!hud || !ui) return;

    const shown = hud.transform.parent === ui.transform;
    if (visible === shown) return;
    hud.transform.setParent(visible ? ui.transform : null, false);
}
