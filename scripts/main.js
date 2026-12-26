/*!
 * SF2e Stellar Rolls
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { CheckWindow } from "./check-window.js";
import { MODULE_ID, REQUEST_FLAG, SYSTEM_ID, TABLE_IMAGE_SETTING } from "./constants.js";
import { LightScreen } from "./light-screen.js";
import { LightTable } from "./light-table.js";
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
    onChange: () => Stellar.request()
  };
});

/** What a macro calls. A global, so that the macro stays one short line. */
globalThis.Stellar = {
  /** Opens the window where the GM asks for a check. */
  request() {
    if (!game.user.isGM) return void ui.notifications.warn("SF2E_STELLAR_ROLLS.Request.OnlyGM", { localize: true });
    new RequestWindow().render({ force: true });
  }
};

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, TABLE_IMAGE_SETTING, {
    name: "SF2E_STELLAR_ROLLS.Settings.TableImage",
    hint: "SF2E_STELLAR_ROLLS.Settings.TableImageHint",
    scope: "world",
    config: true,
    type: new foundry.data.fields.FilePathField({
      categories: ["IMAGE"], nullable: false, initial: `modules/${MODULE_ID}/assets/default-table.webp`
    })
  });
});

Hooks.once("ready", () => {
  const request = openRequest();
  if (!request) return;
  // After a reload, only whoever still has something to do gets the window back.
  const pending = requestOf(request).actors.some(id => {
    const actor = game.actors.get(id);
    return actor && canRoll(request, actor);
  });
  if (pending) LightTable.show(request);
});

Hooks.on("createChatMessage", message => {
  if (requestOf(message)) return LightTable.show(message);
  refresh(message);
});

Hooks.on("updateChatMessage", (message, changes) => {
  if (!requestOf(message)) return;
  if (foundry.utils.getProperty(changes, `flags.${MODULE_ID}.${REQUEST_FLAG}.closed`)) dismiss(message);
  else redraw(message);
});

Hooks.on("deleteChatMessage", message => {
  dismiss(message);
  refresh(message);
});

Hooks.on("renderChatMessageHTML", (message, html) => {
  if (!requestOf(message)) return;
  html.querySelector("[data-action=open]")?.addEventListener("click", () => LightTable.show(message));
});

Hooks.on("renderCheckModifiersDialog", dialog => {
  const request = requestTagged(dialog.context.options);
  if (request) LightTable.prepare(request, dialog.context.actor?.id, LightScreen.attach(dialog, request));
});

Hooks.on("closeCheckModifiersDialog", dialog => {
  LightScreen.detach(dialog);
  if (requestTagged(dialog.context.options)) LightTable.release();
});

// The table throws its own die.
Hooks.on("diceSoNiceMessagePreProcess", (messageId, interception) => {
  const request = requestTagged(game.messages.get(messageId)?.flags[SYSTEM_ID]?.context?.options);
  if (LightTable.isShowing(request)) interception.willTrigger3DRoll = false;
});

function dismiss(request) {
  LightTable.dismiss(request);
  CheckWindow.dismiss(request);
  LightScreen.cancel(request);
}

function redraw(request) {
  LightTable.refresh(request);
  CheckWindow.refresh(request);
}

/** Redraws the request when a roll that answers its request comes in or goes away. */
function refresh(message) {
  const request = requestTagged(message.flags[SYSTEM_ID]?.context?.options);
  if (request) redraw(request);
}
