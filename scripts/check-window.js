/*!
 * SF2e Stellar Rolls
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, TOOLKIT_ID } from "./constants.js";
import { actionLabel, closeRequest, requestOf, rollRequest, rowsOf, statisticLabel } from "./request.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** What everyone sees while the check is being rolled: who was asked, and what each one got. */
export class CheckWindow extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-check`,
    classes: [MODULE_ID, TOOLKIT_ID, "sf-window", "themed", "theme-dark"],
    window: { icon: "fa-solid fa-dice-d20" },
    position: { width: 480, height: "auto" },
    actions: { roll: CheckWindow.#onRoll, end: CheckWindow.#onEnd }
  };

  static PARTS = { check: { template: `modules/${MODULE_ID}/templates/check-window.hbs` } };

  /** One window per client, following the newest request. */
  static #instance = null;

  static show(request) {
    const app = (this.#instance ??= new this());
    app.request = request;
    // The same window goes from one request to the next, and the frame keeps its first title.
    return app.render({ force: true, window: { title: app.title } });
  }

  static refresh(request) {
    if (this.#instance?.request === request && this.#instance.rendered) this.#instance.render();
  }

  /** For when the light table takes over. */
  static hide() {
    this.#instance?.close();
  }

  static dismiss(request) {
    if (this.#instance?.request === request) this.#instance.close();
  }

  get title() {
    return statisticLabel(requestOf(this.request)?.statistic);
  }

  async _prepareContext() {
    const { dc, showDC, secret, action, closed } = requestOf(this.request);
    return {
      dc: dc !== null && (showDC || game.user.isGM) ? dc : null,
      secret,
      action: action ? actionLabel(action) : null,
      canEnd: game.user.isGM && !closed,
      rows: rowsOf(this.request)
    };
  }

  static #onRoll(event, target) {
    const actor = game.actors.get(target.dataset.actorId);
    if (actor) return rollRequest(this.request, actor);
  }

  static #onEnd() {
    return closeRequest(this.request);
  }
}
