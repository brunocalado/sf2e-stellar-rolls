/*!
 * SF2e Stellar Rolls
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, REQUEST_FLAG, SYSTEM_ID, TOOLKIT_ID } from "./constants.js";

/**
 * A request is one chat message, written by a GM. It is stored with the world, so a player who
 * reloads still finds it, and no client ever asks the GM's client to do anything.
 * @typedef {object} CheckRequest
 * @property {string} statistic  The slug of a save, a skill or Perception
 * @property {number|null} dc
 * @property {boolean} showDC    Whether the players see the DC
 * @property {boolean} secret
 * @property {string|null} action  The slug of an action the check is part of
 * @property {string[]} actors   Ids of the characters asked to roll
 * @property {boolean} closed
 */

const OUTCOMES = {
  criticalSuccess: { classes: "is-good is-filled", icon: "fa-solid fa-angles-up", label: "PF2E.Check.Result.Degree.Check.criticalSuccess" },
  success: { classes: "is-good", icon: "fa-solid fa-check", label: "PF2E.Check.Result.Degree.Check.success" },
  failure: { classes: "is-bad", icon: "fa-solid fa-xmark", label: "PF2E.Check.Result.Degree.Check.failure" },
  criticalFailure: { classes: "is-bad is-filled", icon: "fa-solid fa-angles-down", label: "PF2E.Check.Result.Degree.Check.criticalFailure" }
};

/** From worst to best, as the light table counts them. */
const DEGREES = ["criticalFailure", "failure", "success", "criticalSuccess"];

/** Set right before `roll` and cleared after: a second click must not make a second roll. */
const rolling = new Set();

const tagOf = message => `${MODULE_ID}:request:${message.id}`;

/** @returns {CheckRequest|null} Only a GM's message counts: a player can write any flag on their own. */
export function requestOf(message) {
  return (message?.author?.isGM && message.getFlag(MODULE_ID, REQUEST_FLAG)) || null;
}

export function statisticLabel(slug) {
  if (slug === "perception") return game.i18n.localize("PF2E.PerceptionLabel");
  const label = CONFIG.PF2E.saves[slug] ?? CONFIG.PF2E.skills[slug]?.label;
  return label ? game.i18n.localize(label) : slug;
}

export function actionLabel(slug) {
  const name = game.pf2e.actions.get(slug)?.name;
  return name ? game.i18n.localize(name) : slug;
}

/** @param {Omit<CheckRequest, "closed">} data */
export async function createRequest(data) {
  // One request at a time: the players' window follows the newest one.
  for (const message of game.messages) {
    if (requestOf(message)?.closed === false) await closeRequest(message);
  }
  const request = { ...data, closed: false };
  const names = data.actors.map(id => game.actors.get(id)?.name).filter(Boolean);
  const rows = [];
  if (data.action) rows.push({ label: game.i18n.localize("SF2E_STELLAR_ROLLS.Card.Action"), value: actionLabel(data.action) });
  if (data.showDC && data.dc !== null) rows.push({ label: game.i18n.localize("SF2E_STELLAR_ROLLS.Card.DC"), value: data.dc });
  const content = await foundry.applications.handlebars.renderTemplate(
    `modules/${TOOLKIT_ID}/templates/sf2e-design/chat-card.hbs`,
    {
      module: MODULE_ID,
      source: "Stellar Rolls",
      kind: game.i18n.localize(`SF2E_STELLAR_ROLLS.Card.${data.secret ? "SecretCheck" : "Check"}`),
      icon: "fa-solid fa-dice-d20",
      title: statisticLabel(data.statistic),
      subtitle: game.i18n.getListFormatter().format(names),
      rows,
      actions: [{ action: "open", label: game.i18n.localize("SF2E_STELLAR_ROLLS.Card.Open") }]
    }
  );
  return ChatMessage.implementation.create({ content, flags: { [MODULE_ID]: { [REQUEST_FLAG]: request } } });
}

export function closeRequest(message) {
  return message.setFlag(MODULE_ID, `${REQUEST_FLAG}.closed`, true);
}

/** The newest request still open, or null. */
export function openRequest() {
  return game.messages.contents.findLast(m => requestOf(m)?.closed === false) ?? null;
}

/**
 * The request that a roll with these options answers, or null.
 * @param {Iterable<string>} [options]
 */
export function requestTagged(options) {
  const prefix = `${MODULE_ID}:request:`;
  const tag = Array.from(options ?? []).find(o => o.startsWith(prefix));
  return tag ? game.messages.get(tag.slice(prefix.length)) ?? null : null;
}

/** The newest answer of a character. A reroll makes a new message that keeps the tag. */
export function answerOf(request, actorId) {
  const tag = tagOf(request);
  return game.messages.contents.findLast(m =>
    m.speaker.actor === actorId && m.flags[SYSTEM_ID]?.context?.options?.includes(tag)) ?? null;
}

/** The player who rolls for a character: whoever has it as their own, or else an owner. */
export function playerOf(actor) {
  const players = game.users.filter(u => u.active && !u.isGM);
  return players.find(u => u.character === actor) ?? players.find(u => actor.testUserPermission(u, "OWNER")) ?? null;
}

/** A GM can roll for anyone, which covers a player who is away. */
export function canRoll(request, actor) {
  return !requestOf(request)?.closed && !answerOf(request, actor.id) && (game.user.isGM || playerOf(actor)?.isSelf);
}

/**
 * What this user may know about each character of a request. Both views draw from it, so what a
 * player must not see is left out here and nowhere else.
 */
export function rowsOf(request) {
  return requestOf(request).actors.map(id => game.actors.get(id)).filter(Boolean).map(actor => {
    const answer = answerOf(request, actor.id);
    const row = { id: actor.id, name: actor.name, img: actor.img, canRoll: canRoll(request, actor), answer, face: null, degree: null };
    if (!answer) {
      const player = playerOf(actor);
      return { ...row, mine: player?.isSelf, waiting: player?.name ?? game.i18n.localize("SF2E_STELLAR_ROLLS.Check.Away") };
    }
    // A blind roll reaches the player's client with its numbers; Foundry only hides them on the card.
    if (!answer.isContentVisible) return { ...row, hidden: true };
    const roll = answer.rolls[0];
    // There is no die when something replaced it, such as Assurance.
    const results = roll?.dice[0]?.results ?? [];
    row.face = results.find(r => r.active)?.result ?? null;
    row.dropped = results.find(r => !r.active)?.result ?? null;
    row.total = roll?.total;
    const outcome = answer.flags[SYSTEM_ID].context.outcome;
    if (outcome && (game.user.isGM || game.pf2e.settings.metagame.results)) {
      row.outcome = OUTCOMES[outcome];
      row.degree = DEGREES.indexOf(outcome);
    }
    return row;
  });
}

export async function rollRequest(request, actor) {
  const key = `${request.id}.${actor.id}`;
  if (rolling.has(key) || !canRoll(request, actor)) return;
  const { statistic, dc, showDC, secret, action } = requestOf(request);
  rolling.add(key);
  try {
    // The dialog is asked for even by a user who has it turned off: it is where the player
    // switches on the bonuses that depend on the situation.
    await actor.getStatistic(statistic)?.roll({
      skipDialog: false,
      dc: dc === null ? null : { value: dc, visible: showDC },
      traits: secret ? ["secret"] : [],
      extraRollOptions: [tagOf(request), ...(action ? [`action:${action}`] : [])]
    });
  } finally {
    rolling.delete(key);
  }
}
