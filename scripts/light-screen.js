/*!
 * SF2e Stellar Rolls
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, TOOLKIT_ID } from "./constants.js";
import { element } from "./helpers.js";
import { requestOf } from "./request.js";

/** Everything the system itself puts in its dialog. The rest came from another module. */
const SYSTEM_PARTS = [
  ".substitutions", ".modifier-container", ".add-modifier-panel", ".roll-twice", ".roll-mode-panel",
  ".dialog-row.header", "hr", "button[type=submit]"
].join(",");

/** The types a bonus given at the table can have. The dialog also offers two that only a character's own numbers use. */
const EXTRA_TYPES = ["circumstance", "status", "item", "untyped"];
const EXTRA_SIZES = [-4, -3, -2, -1, 1, 2, 3, 4];

const localize = (key, data) => game.i18n.localize(`SF2E_STELLAR_ROLLS.LightScreen.${key}`, data);
const signed = n => (n < 0 ? "\u2212" : "+") + Math.abs(n);

/** @param {string} key  Names the button across redraws, so the keyboard focus can go back to it */
function button(key, className, onClick, ...children) {
  const el = element("button", className, ...children);
  el.dataset.key = key;
  el.addEventListener("click", onClick);
  return el;
}

/**
 * The system's check dialog, shown as light. The real dialog stays open but hidden, and every control
 * here clicks the real one. That keeps the system in charge of the maths, and it keeps the listeners
 * that other modules put on the dialog working, down to the ones on its submit button.
 */
export class LightScreen {
  /** The dialogs already seen, so that a dialog's redraw does not open a second screen. */
  static #screens = new WeakMap();

  static #current = null;

  /**
   * Called on every render of the dialog: it redraws itself after each change.
   * @returns {LightScreen}
   */
  static attach(dialog, request) {
    let screen = this.#screens.get(dialog);
    if (!screen) this.#screens.set(dialog, (screen = this.#current = new this(dialog, request)));
    screen.#bind();
    return screen;
  }

  static detach(dialog) {
    this.#screens.get(dialog)?.#destroy();
    if (this.#current?.#dialog === dialog) this.#current = null;
  }

  /** Cancels a check that is being prepared for a request that ended. */
  static cancel(request) {
    if (this.#current?.#request === request) this.#current.#dialog.close();
  }

  #dialog;
  #request;
  #root = element("div", `${MODULE_ID} ${TOOLKIT_ID} light-screen`);
  #stage = element("div", "stage");
  #observer = new MutationObserver(() => this.#draw());
  /** Nodes of other modules, moved here from the dialog. */
  #adopted = [];
  /** Modifiers that were off when the screen opened. A row keeps its group when it is clicked. */
  #situational = null;
  #extraType = EXTRA_TYPES[0];
  #native = false;
  #rolled = false;

  constructor(dialog, request) {
    this.#dialog = dialog;
    this.#request = request;
    this.#root.setAttribute("role", "dialog");
    this.#root.setAttribute("aria-modal", "true");
    this.#root.setAttribute("aria-label", dialog.title);
    this.#root.append(this.#stage);
    this.#root.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      // Left to Foundry, Escape would close every window on the screen.
      event.stopPropagation();
      dialog.close();
    });
    document.body.append(this.#root);
    window.addEventListener("resize", this.#fit);
    this.#fit();
  }

  get root() {
    return this.#root;
  }

  /** In window pixels, or null once the system's window has taken over. */
  get ringCentre() {
    const box = this.#root.isConnected && this.#stage.querySelector(".ring").getBoundingClientRect();
    return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
  }

  get #window() {
    // The system's dialog is a v1 application, which holds its element in jQuery.
    return this.#dialog.element[0];
  }

  get #form() {
    return this.#window.querySelector("form");
  }

  /** The stage has one fixed size and is scaled as a whole. */
  #fit = () => {
    const scale = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
    this.#stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
  };

  #bind() {
    if (this.#native) return;
    this.#window.classList.add(`${MODULE_ID}-hidden`);
    // The dialog has just drawn itself again, and other modules add their controls again too.
    this.#adopted = [];
    this.#observer.disconnect();
    this.#observer.observe(this.#window, { childList: true, subtree: true, characterData: true });
    this.#draw();
  }

  #destroy() {
    this.#observer.disconnect();
    window.removeEventListener("resize", this.#fit);
    this.#root.remove();
  }

  /* ---------------------------------------- */
  /*  Drawing                                 */
  /* ---------------------------------------- */

  #draw() {
    const form = this.#form;
    const focused = this.#root.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    const scroll = this.#stage.querySelector(".list")?.scrollTop ?? 0;

    for (const node of [...form.children]) if (!node.matches(SYSTEM_PARTS)) this.#adopted.push(node);
    this.#stage.replaceChildren(
      this.#drawList(form),
      this.#drawCentre(),
      this.#drawSide(form),
      button("cancel", "cancel", () => this.#dialog.close(), localize("Cancel"))
    );
    // Moving a node out of the dialog is a change to it, but not one to draw again for.
    this.#observer.takeRecords();

    this.#stage.querySelector(".list").scrollTop = scroll;
    const target = focused && [...this.#stage.querySelectorAll("[data-key]")].find(el => el.dataset.key === focused);
    (target || this.#stage.querySelector(".ring")).focus({ preventScroll: true });
  }

  #drawList(form) {
    const modifiers = this.#dialog.check.modifiers;
    const doesNotStack = m => !m.enabled && !m.ignored;
    // An attribute that is off is only the one the system did not pick, whatever the situation.
    this.#situational ??= new Set(modifiers.filter(m => m.ignored && m.type !== "ability").map(m => m.slug));

    const active = [];
    const situational = [];
    for (const input of form.querySelectorAll("input[data-sub-index]")) {
      const row = input.closest(".dialog-row");
      const el = this.#row(`substitution-${input.dataset.subIndex}`, input, {
        label: row.querySelector(".mod").textContent,
        note: localize("ReplacesDie"),
        value: row.querySelector(".type").textContent,
        state: input.checked ? "on" : "off"
      });
      el.disabled = input.disabled;
      active.push(el);
    }
    for (const input of form.querySelectorAll("input[data-modifier-index]")) {
      const row = input.closest(".dialog-row");
      // The system keeps a few modifiers out of the player's sight on purpose.
      if (row.classList.contains("hidden")) continue;
      const modifier = modifiers[input.dataset.modifierIndex];
      const el = this.#row(`modifier-${modifier.slug}`, input, {
        label: modifier.label,
        note: doesNotStack(modifier) ? localize("DoesNotStack") : row.querySelector(".type").textContent.trim(),
        value: signed(modifier.modifier),
        state: modifier.enabled ? "on" : doesNotStack(modifier) ? "unused" : "off"
      });
      (this.#situational.has(modifier.slug) ? situational : active).push(el);
    }

    const list = element("section", "list", element("h3", "", localize("Modifiers")), ...active);
    if (situational.length) list.append(element("h3", "", localize("Situational")), ...situational);
    return list;
  }

  #row(key, input, { label, note, value, state }) {
    const el = button(key, "row", () => input.click(),
      element("i"), element("span", "label", label), element("span", "note", note), element("b", "", value));
    el.dataset.state = state;
    el.setAttribute("aria-pressed", String(input.checked));
    return el;
  }

  #drawCentre() {
    const ring = button("roll", "ring", () => this.#roll());
    ring.setAttribute("aria-label", localize("Roll"));
    return element("section", "centre",
      element("h2", "", this.#dialog.title),
      ring,
      element("strong", "total", signed(this.#dialog.check.totalModifier)),
      element("p", "", localize("ClickRing")),
      button("native", "native", () => this.#showNative(), localize("OpenSystemWindow")));
  }

  #drawSide(form) {
    const side = element("section", "side",
      element("h3", "", localize("Extra")), this.#drawExtra(form),
      element("h3", "", localize("RollTwice")), this.#drawRollTwice(form));
    // Who sees a secret check is not the player's choice.
    if (!requestOf(this.#request)?.secret) side.append(element("h3", "", localize("WhoSees")), this.#drawVisibility(form));
    if (this.#adopted.length) {
      side.append(element("h3", "", localize("OtherModules")), element("div", "adopted", ...this.#adopted));
    }
    return side;
  }

  #drawExtra(form) {
    const types = element("div", "choices");
    for (const type of EXTRA_TYPES) {
      const el = button(`type-${type}`, "", () => { this.#extraType = type; this.#draw(); }, this.#typeLabel(form, type));
      el.setAttribute("aria-pressed", String(type === this.#extraType));
      types.append(el);
    }
    const sizes = element("div", "sizes");
    for (const size of EXTRA_SIZES) sizes.append(button(`size-${size}`, "", () => this.#addExtra(size), signed(size)));
    return element("div", "extra", types, sizes);
  }

  #drawRollTwice(form) {
    const choices = element("div", "choices");
    for (const input of form.querySelectorAll("[data-roll-twice] input")) {
      const el = button(`twice-${input.value}`, "", () => { input.click(); this.#draw(); }, input.parentElement.textContent.trim());
      el.setAttribute("aria-pressed", String(input.checked));
      choices.append(el);
    }
    return choices;
  }

  #drawVisibility(form) {
    const real = form.querySelector("select[name=messageMode]");
    const select = real.cloneNode(true);
    select.removeAttribute("id");
    select.dataset.key = "visibility";
    select.value = real.value;
    select.setAttribute("aria-label", localize("WhoSees"));
    select.addEventListener("change", () => {
      real.value = select.value;
      real.dispatchEvent(new Event("change", { bubbles: true }));
    });
    return select;
  }

  /* ---------------------------------------- */
  /*  Acting on the real dialog               */
  /* ---------------------------------------- */

  #typeLabel(form, type) {
    return form.querySelector(`.add-modifier-type option[value=${type}]`).textContent;
  }

  #addExtra(size) {
    const form = this.#form;
    const modifiers = this.#dialog.check.modifiers;
    const type = this.#extraType;
    const name = localize("ExtraName", { type: this.#typeLabel(form, type), size: signed(size) });
    const same = modifiers.filter(m => m.label.startsWith(name));
    const off = same.find(m => m.ignored);
    if (off) return form.querySelector(`[data-modifier-index="${modifiers.indexOf(off)}"]`).click();
    // Only untyped ones add up when repeated.
    if (same.length && type !== "untyped") return;

    // The system drops a second modifier with the same name, so a repeated one needs its own.
    form.querySelector(".add-modifier-name").value = same.length ? `${name} (${same.length + 1})` : name;
    form.querySelector(".add-modifier-value").value = String(size);
    form.querySelector(".add-modifier-type").value = type;
    form.querySelector("button.add-modifier").click();
  }

  #roll() {
    if (this.#rolled) return;
    this.#rolled = true;
    this.#form.querySelector("button[type=submit]").click();
  }

  /** The way out for whatever this screen cannot show. */
  #showNative() {
    this.#native = true;
    this.#observer.disconnect();
    this.#form.querySelector(".roll-mode-panel").before(...this.#adopted);
    this.#window.classList.remove(`${MODULE_ID}-hidden`);
    this.#root.remove();
  }
}
