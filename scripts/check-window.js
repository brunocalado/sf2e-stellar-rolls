/*!
 * SF2e Stellar Rolls
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, SYSTEM_ID, TOOLKIT_ID } from "./constants.js";
import { actionLabel, answerOf, canRoll, closeRequest, playerOf, requestOf, rollRequest, statisticLabel } from "./request.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const OUTCOMES = {
  criticalSuccess: { classes: "is-good is-filled", icon: "fa-solid fa-angles-up", label: "PF2E.Check.Result.Degree.Check.criticalSuccess" },
  success: { classes: "is-good", icon: "fa-solid fa-check", label: "PF2E.Check.Result.Degree.Check.success" },
  failure: { classes: "is-bad", icon: "fa-solid fa-xmark", label: "PF2E.Check.Result.Degree.Check.failure" },
  criticalFailure: { classes: "is-bad is-filled", icon: "fa-solid fa-angles-down", label: "PF2E.Check.Result.Degree.Check.criticalFailure" }
};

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

  static dismiss(request) {
    if (this.#instance?.request === request) this.#instance.close();
  }

  get title() {
    return statisticLabel(requestOf(this.request)?.statistic);
  }

  async _prepareContext() {
    const { dc, showDC, secret, action, actors, closed } = requestOf(this.request);
    return {
      dc: dc !== null && (showDC || game.user.isGM) ? dc : null,
      secret,
      action: action ? actionLabel(action) : null,
      canEnd: game.user.isGM && !closed,
      rows: actors.map(id => game.actors.get(id)).filter(Boolean).map(actor => this.#row(actor))
    };
  }

  #row(actor) {
    const answer = answerOf(this.request, actor.id);
    const row = { id: actor.id, name: actor.name, img: actor.img, canRoll: canRoll(this.request, actor) };
    if (!answer) {
      const player = playerOf(actor);
      return { ...row, mine: player?.isSelf, waiting: player?.name ?? game.i18n.localize("SF2E_STELLAR_ROLLS.Check.Away") };
    }
    // A blind roll reaches the player's client with its numbers; Foundry only hides them on the card.
    if (!answer.isContentVisible) return { ...row, hidden: true };
    const seesOutcome = game.user.isGM || game.pf2e.settings.metagame.results;
    return { ...row, total: answer.rolls[0]?.total, outcome: seesOutcome ? OUTCOMES[answer.flags[SYSTEM_ID].context.outcome] : null };
  }

  static #onRoll(event, target) {
    const actor = game.actors.get(target.dataset.actorId);
    if (actor) return rollRequest(this.request, actor);
  }

  static #onEnd() {
    return closeRequest(this.request);
  }
}
