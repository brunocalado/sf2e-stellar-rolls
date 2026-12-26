/*!
 * SF2e Stellar Rolls
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, TOOLKIT_ID } from "./constants.js";
import { createRequest, statisticLabel } from "./request.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** Where the GM asks for a check: what, against which DC, and who rolls. */
export class RequestWindow extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-request`,
    tag: "form",
    classes: [MODULE_ID, TOOLKIT_ID, "sf-window", "themed", "theme-dark"],
    window: { title: "SF2E_STELLAR_ROLLS.Request.Title", icon: "fa-solid fa-dice-d20" },
    position: { width: 720, height: "auto" },
    form: { handler: RequestWindow.#onSubmit, closeOnSubmit: true },
    actions: { all: RequestWindow.#onAll }
  };

  static PARTS = { form: { template: `modules/${MODULE_ID}/templates/request-window.hbs` } };

  async _prepareContext() {
    const party = game.actors.party?.members ?? [];
    const characters = new Set([...party, ...game.actors.filter(a => a.hasPlayerOwner)].filter(a => a.type === "character"));
    const option = value => ({ value, label: statisticLabel(value) });
    const actions = game.pf2e.actions
      .filter(a => a.statistic)
      .map(a => ({ value: a.slug, label: game.i18n.localize(a.name) }));
    return {
      defences: ["perception", ...Object.keys(CONFIG.PF2E.saves)].map(option),
      skills: game.i18n.sortObjects(Object.keys(CONFIG.PF2E.skills).map(option), "label"),
      characters: [...characters].map(a => ({ id: a.id, name: a.name, img: a.img })),
      actions: game.i18n.sortObjects(actions, "label")
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    this.element.addEventListener("change", () => this.#update());
    this.#update();
  }

  /** Nothing can be asked for before there is a check and somebody to roll it. */
  #update() {
    const data = new FormData(this.element);
    const chosen = data.getAll("actors").length;
    this.element.querySelector("button[type=submit]").disabled = !data.get("statistic") || !chosen;
  }

  static #onAll() {
    const boxes = [...this.element.querySelectorAll("input[name=actors]")];
    const on = boxes.some(b => !b.checked);
    for (const box of boxes) box.checked = on;
    this.#update();
  }

  static async #onSubmit(event, form) {
    const data = new FormData(form);
    const dc = Number.parseInt(data.get("dc"), 10);
    await createRequest({
      statistic: data.get("statistic"),
      dc: Number.isNaN(dc) ? null : dc,
      showDC: data.has("showDC"),
      secret: data.has("secret"),
      action: data.get("action") || null,
      actors: data.getAll("actors")
    });
  }
}
