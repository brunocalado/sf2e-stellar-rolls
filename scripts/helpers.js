/*!
 * SF2e Stellar Rolls
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/** Builds an element with its classes and children. A button never submits a form. */
export function element(tag, className = "", ...children) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (tag === "button") el.type = "button";
  el.append(...children);
  return el;
}

export function reducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches || game.settings.get("core", "photosensitiveMode");
}
