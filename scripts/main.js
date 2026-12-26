/*!
 * SF2e Stellar Rolls
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { CheckWindow } from "./check-window.js";
import { MODULE_ID, REQUEST_FLAG, SYSTEM_ID } from "./constants.js";
import { LightScreen } from "./light-screen.js";
import { canRoll, openRequest, requestOf, requestTagged } from "./request.js";
import { RequestWindow } from "./request-window.js";

Hooks.on("getSceneControlButtons", controls => {
  if (!game.user.isGM) return;
  controls.tokens.tools.stellarRolls = {
    name: "stellarRolls",
    title: "SF2E_STELLAR_ROLLS.Request.Title",
    icon: "fa-solid fa-dice-d20",
    order: Object.keys(controls.tokens.tools).length,
    button: true,
    visible: true,
    onChange: () => new RequestWindow().render({ force: true })
  };
});

Hooks.once("ready", () => {
  const request = openRequest();
  if (!request) return;
  // After a reload, only whoever still has something to do gets the window back.
  const pending = requestOf(request).actors.some(id => {
    const actor = game.actors.get(id);
    return actor && canRoll(request, actor);
  });
  if (pending) CheckWindow.show(request);
});

Hooks.on("createChatMessage", message => {
  if (requestOf(message)) return CheckWindow.show(message);
  refresh(message);
});

Hooks.on("updateChatMessage", (message, changes) => {
  if (!requestOf(message)) return;
  if (foundry.utils.getProperty(changes, `flags.${MODULE_ID}.${REQUEST_FLAG}.closed`)) dismiss(message);
  else CheckWindow.refresh(message);
});

Hooks.on("deleteChatMessage", message => {
  dismiss(message);
  refresh(message);
});

Hooks.on("renderChatMessageHTML", (message, html) => {
  if (!requestOf(message)) return;
  html.querySelector("[data-action=open]")?.addEventListener("click", () => CheckWindow.show(message));
});

Hooks.on("renderCheckModifiersDialog", dialog => {
  const request = requestTagged(dialog.context.options);
  if (request) LightScreen.attach(dialog, request);
});

Hooks.on("closeCheckModifiersDialog", dialog => LightScreen.detach(dialog));

function dismiss(request) {
  CheckWindow.dismiss(request);
  LightScreen.cancel(request);
}

/** Redraws the window when a roll that answers its request comes in or goes away. */
function refresh(message) {
  const request = requestTagged(message.flags[SYSTEM_ID]?.context?.options);
  if (request) CheckWindow.refresh(request);
}
