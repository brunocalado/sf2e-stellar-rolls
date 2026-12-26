/*!
 * SF2e Stellar Rolls
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from "./constants.js";

const BEHIND = `${MODULE_ID}-behind`;

/** What covers the screen now, the topmost last. */
const covers = [];

/**
 * Puts the light table or the light screen over the whole window. What is already open goes behind it
 * and keeps its order. A window opened later stays in front, because it may need an answer.
 * @param {HTMLElement} root
 * @param {() => void} onEscape
 */
export function cover(root, onEscape) {
  if (!covers.length) {
    const lowest = Number(getComputedStyle(document.body).getPropertyValue("--z-index-window"));
    const highest = Number(getComputedStyle(document.body).getPropertyValue("--z-index-tooltip"));
    for (const el of document.body.children) {
      const z = Number(getComputedStyle(el).zIndex);
      if (z >= lowest && z < highest) el.classList.add(BEHIND);
    }
    document.addEventListener("keydown", onKeyDown);
  }
  covers.push({ root, onEscape });
  document.body.append(root);
}

export function uncover(root) {
  root.remove();
  const index = covers.findIndex(c => c.root === root);
  if (index < 0) return;
  covers.splice(index, 1);
  if (covers.length) return;
  document.removeEventListener("keydown", onKeyDown);
  for (const el of document.querySelectorAll(`.${BEHIND}`)) el.classList.remove(BEHIND);
}

/**
 * Foundry listens on the window, one step after the document. Stopped here, a key can't move a token or
 * pause a game that nobody sees. Releasing a key still gets through, so none looks held down later.
 */
function onKeyDown(event) {
  // Talking is not something the cover hides.
  if (game.keybindings.get("core", "pushToTalk").some(b => b.key === event.code)) return;
  event.stopPropagation();
  if (event.key !== "Escape") return;
  const app = event.target.closest(".application, .window-app");
  // Left to Foundry, Escape would close every window on the screen.
  if (app) foundry.applications.instances.get(app.id)?.close();
  else covers.at(-1).onEscape();
}
