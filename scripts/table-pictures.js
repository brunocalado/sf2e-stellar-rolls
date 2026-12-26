/*!
 * SF2e Stellar Rolls
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, PORTRAIT_RATIO, TABLE_IMAGE_SETTING } from "./constants.js";

const FALLBACK_PORTRAIT = "icons/svg/mystery-man.svg";

/** The longest side is enough for a picture seen lying on a table. */
const LARGEST = 1920;

function sheet(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  return canvas;
}

function load(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    // A picture kept on another server can only be drawn in 3D if that server allows it.
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`${MODULE_ID} | Could not load ${src}`));
    image.src = src;
  });
}

/**
 * A copy of what this user sees on the canvas. It comes from their own client, so it can only show
 * what Foundry already shows them. Null when there is no scene to copy.
 */
export function copyPlayerView() {
  if (!canvas.ready) return null;
  const { view, renderer } = canvas.app;
  const scale = Math.min(1, LARGEST / view.width);
  const copy = sheet(view.width * scale, view.height * scale);
  const shown = canvas.interface.visible;
  try {
    canvas.interface.visible = false;
    canvas.app.render();
    // In the same task as the render: the browser throws the drawn picture away after it.
    copy.getContext("2d").drawImage(view, 0, 0, copy.width, copy.height);
    return renderer.context.isLost ? null : copy;
  } catch (error) {
    console.warn(`${MODULE_ID} | The scene could not be copied; the table uses its own image`, error);
    return null;
  } finally {
    canvas.interface.visible = shown;
    canvas.app.render();
  }
}

export async function defaultTableImage() {
  const setting = game.settings.settings.get(`${MODULE_ID}.${TABLE_IMAGE_SETTING}`);
  const image = await load(game.settings.get(MODULE_ID, TABLE_IMAGE_SETTING)).catch(() => load(setting.default));
  const scale = Math.min(1, LARGEST / image.width);
  const copy = sheet(image.width * scale, image.height * scale);
  copy.getContext("2d").drawImage(image, 0, 0, copy.width, copy.height);
  return copy;
}

/** Any picture, cut to the shape of a hologram. The cut keeps the top, where the face is. */
export async function portraitOf(src) {
  const image = await load(src).catch(() => load(FALLBACK_PORTRAIT));
  const copy = sheet(512, 512 * PORTRAIT_RATIO);
  const scale = Math.max(copy.width / image.width, copy.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  copy.getContext("2d").drawImage(image, (copy.width - width) / 2, (copy.height - height) * 0.2, width, height);
  return copy;
}
