/*!
 * SF2e Stellar Rolls
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { CheckWindow } from "./check-window.js";
import { MODULE_ID, TOOLKIT_ID } from "./constants.js";
import { element, reducedMotion } from "./helpers.js";
import { actionLabel, canRoll, closeRequest, requestOf, rollRequest, rowsOf, statisticLabel } from "./request.js";
import { copyPlayerView, defaultTableImage, portraitOf } from "./table-pictures.js";

const FONTS = ["500 20px 'Chakra Petch'", "700 20px 'Chakra Petch'"];

const localize = key => game.i18n.localize(`SF2E_STELLAR_ROLLS.${key}`);

/**
 * The request as a table of light over the whole window: the player's own view lies down and the
 * characters stand on it. Everyone has one, and the results of the others land on it too. Leaving it,
 * or having no graphics card, brings the small window instead.
 */
export class LightTable {
  static #current = null;
  /** The newest request to be shown. Pictures take a moment to load, and another may arrive meanwhile. */
  static #wanted = null;

  static async show(request) {
    if (this.#current?.#request === request) return;
    this.#wanted = request;
    this.#current?.#destroy();
    try {
      // The copy comes first, while the scene is still the only thing on the screen.
      const map = copyPlayerView() ?? await defaultTableImage();
      const rows = rowsOf(request);
      const [{ TableScene }, portraits] = await Promise.all([
        import("./table-scene.js"),
        Promise.all(rows.map(row => portraitOf(row.img))),
        // The numbers of the die are drawn once, so the font has to be there.
        ...FONTS.map(font => document.fonts.load(font))
      ]);
      if (this.#wanted !== request) return;
      this.#current = new this(request, TableScene, map, portraits);
      CheckWindow.hide();
    } catch (error) {
      if (this.#wanted !== request) return;
      console.warn(`${MODULE_ID} | The light table could not open here; using the small window`, error);
      CheckWindow.show(request);
    }
  }

  static refresh(request) {
    if (this.#current?.#request === request) this.#current.#draw();
  }

  static dismiss(request) {
    if (this.#wanted === request) this.#wanted = null;
    if (this.#current?.#request === request) this.#current.#close();
  }

  static isShowing(request) {
    return !!request && this.#current?.#request === request;
  }

  /** Makes room for a check being prepared, and puts the character's die in its ring. */
  static prepare(request, actorId, screen) {
    if (!this.isShowing(request)) return;
    const table = this.#current;
    const index = table.#ids.indexOf(actorId);
    if (index < 0) return;
    table.#preparing = { index, screen };
    table.#root.classList.add("preparing");
    screen.root.classList.add("on-table");
    table.#aim();
  }

  static release() {
    const table = this.#current;
    if (!table?.#preparing) return;
    table.#preparing = null;
    table.#root.classList.remove("preparing");
    table.#scene.release();
    table.#root.focus({ preventScroll: true });
  }

  #request;
  #ids;
  #scene;
  #root = element("div", `${MODULE_ID} ${TOOLKIT_ID} light-table`);
  #stage = element("div", "stage");
  #labels = [];
  /** The message each character's die shows, or is on its way to show. */
  #shown = new Map();
  #landed = new Set();
  #preparing = null;

  constructor(request, TableScene, map, portraits) {
    this.#request = request;
    const rows = rowsOf(request);
    this.#ids = rows.map(row => row.id);
    this.#labels = rows.map(() => element("div", "who"));
    // Whoever still has to roll goes straight to it.
    const mine = rows.find(row => row.mine && row.canRoll);

    const surface = document.createElement("canvas");
    surface.setAttribute("aria-hidden", "true");
    this.#scene = new TableScene({
      canvas: surface, map, preparing: !!mine, calm: reducedMotion(),
      cards: portraits.map((portrait, i) => ({ portrait, label: this.#labels[i] })),
      onLand: index => {
        this.#landed.add(this.#ids[index]);
        this.#draw();
      }
    });

    const title = statisticLabel(requestOf(request).statistic);
    this.#root.tabIndex = -1;
    this.#root.setAttribute("role", "dialog");
    this.#root.setAttribute("aria-label", title);
    const labels = element("div", "labels", ...this.#labels);
    labels.setAttribute("aria-live", "polite");
    this.#stage.append(element("h2", "", title), this.#drawTags(), labels, this.#drawControls());
    this.#root.append(surface, this.#stage);
    this.#root.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      this.#leave();
    });
    document.body.append(this.#root);
    window.addEventListener("resize", this.#fit);
    this.#fit();
    this.#draw(true);
    this.#root.focus({ preventScroll: true });
    if (mine) this.#timer = setTimeout(() => this.#roll(mine.id), reducedMotion() ? 400 : 1900);
  }

  #timer = 0;

  #fit = () => {
    const scale = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
    this.#stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
    this.#scene.resize();
    if (this.#preparing) this.#aim();
  };

  #aim() {
    const { index, screen } = this.#preparing;
    const point = screen.ringCentre;
    if (point) this.#scene.prepare(index, point);
  }

  #roll(actorId) {
    const actor = game.actors.get(actorId);
    if (actor && canRoll(this.#request, actor)) rollRequest(this.#request, actor);
  }

  /** Puts the table away, but keeps following the request in the small window. */
  #leave() {
    const request = this.#request;
    this.#close();
    if (!requestOf(request)?.closed) CheckWindow.show(request);
  }

  async #close() {
    if (LightTable.#current === this) LightTable.#current = null;
    clearTimeout(this.#timer);
    this.#root.classList.add("closing");
    await this.#scene.close();
    this.#destroy();
  }

  #destroy() {
    if (LightTable.#current === this) LightTable.#current = null;
    clearTimeout(this.#timer);
    window.removeEventListener("resize", this.#fit);
    this.#scene.destroy();
    this.#root.remove();
  }

  /* ---------------------------------------- */
  /*  Drawing                                 */
  /* ---------------------------------------- */

  #drawTags() {
    const { dc, showDC, secret, action } = requestOf(this.#request);
    const tags = [];
    if (action) tags.push(actionLabel(action));
    if (dc !== null && (showDC || game.user.isGM)) tags.push(`${localize("Card.DC")} ${dc}`);
    if (secret) tags.push(localize("Request.Secret"));
    return element("p", "tags", tags.join(" \u00b7 "));
  }

  #drawControls() {
    const controls = element("div", "controls");
    const add = (label, onClick) => {
      const button = element("button", "", label);
      button.addEventListener("click", onClick);
      controls.append(button);
    };
    if (game.user.isGM && !requestOf(this.#request).closed) add(localize("Check.End"), () => closeRequest(this.#request));
    add(localize("Table.Leave"), () => this.#leave());
    return controls;
  }

  #draw(first = false) {
    rowsOf(this.#request).forEach(row => {
      const index = this.#ids.indexOf(row.id);
      const answer = row.answer?.id ?? null;
      if ((this.#shown.get(row.id) ?? null) !== answer) {
        this.#shown.set(row.id, answer);
        this.#landed.delete(row.id);
        if (row.answer) this.#scene.roll(index, { face: row.face, degree: row.degree }, first);
        else this.#scene.reset(index);
      }
      this.#labels[index].replaceChildren(...this.#drawLabel(row));
    });
  }

  #drawLabel(row) {
    const name = element("strong", "", row.name);
    if (row.answer) {
      // The die has to land before anyone reads what it says.
      if (!this.#landed.has(row.id)) return [name];
      if (row.hidden) return [element("span", "outcome", localize("Check.Rolled")), name];
      const total = element("span", "total", String(row.total));
      const parts = [total];
      if (row.outcome) {
        const outcome = element("span", "outcome", game.i18n.localize(row.outcome.label));
        total.dataset.degree = outcome.dataset.degree = row.degree;
        parts.push(outcome);
      }
      parts.push(name);
      if (row.dropped) {
        const text = game.i18n.localize("SF2E_STELLAR_ROLLS.Table.Twice", { kept: row.face, dropped: row.dropped });
        parts.push(element("small", "", text));
      }
      return parts;
    }
    const parts = [name];
    if (!row.mine) parts.push(element("small", "", row.waiting));
    if (row.canRoll) {
      const roll = element("button", row.mine ? "mine" : "", localize(row.mine ? "Check.Roll" : "Check.RollFor"));
      roll.addEventListener("click", () => this.#roll(row.id));
      parts.push(roll);
    }
    return parts;
  }
}
