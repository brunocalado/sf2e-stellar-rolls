# SF2e Stellar Rolls

The GM asks the party for a Stealth check. Four players look for the same skill on four sheets, and the totals arrive in the chat one by one, between other messages.

With SF2e Stellar Rolls, the GM picks the check and the characters in one window. The map each player is looking at lies down and becomes a table of light, with a hologram and a d20 for each character, and everyone watches the dice land on it.

![Four holograms on a table of light made from a map, each with its d20 and its result: a critical success in gold, a success, a failure, and a critical failure in red whose portrait has fallen apart](docs/table.webp)

[![Buy Me a Coffee](https://img.shields.io/badge/Buy_Me_a_Coffee-Donate-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/mestredigital) [![More Modules](https://img.shields.io/badge/Foundry%20VTT-More%20Modules-red?style=for-the-badge&logo=gamepad)](https://mestredigital.online/pages/projetos-en)

**[Read the user guide](docs/WIKI.md)**

## What the GM does

Choose Perception, a save or a skill, choose who rolls, and send it. The DC is optional and stays hidden unless you turn on **Show DC to players**. A secret check hides the result from the players, on the table and in the chat.

![The window where the GM asks for a check, with Stealth and two characters chosen](docs/request.webp)

If a player is away, the GM rolls for that character on the same table.

## What the player sees

The check opens by itself, with every modifier already listed. The player can:

- switch on a bonus that only counts in some situations, such as one against traps
- add a bonus or a penalty given at the table, from −4 to +4, without typing
- roll twice and keep the higher or the lower die
- click the ring to roll

![The check of one player on the table: modifiers on the left, the d20 in the middle, extra bonuses and rolling twice on the right](docs/light-screen.webp)

The Starfinder 2e system does all the maths, so the total is the one its own window would give. Buttons that another module adds to that window, such as the cover buttons of SF2e Visioner, show up here too.

Players see only what they already could. A token the GM hid is not on their table.

Rolls made from a character sheet stay as they are. The table appears only when the GM asks for a check.

## Installation

In Foundry's setup screen, open **Add-on Modules**, click **Install Module** and paste this manifest link. Then enable the module in your world under **Manage Modules**.

```
https://github.com/brunocalado/sf2e-stellar-rolls/releases/latest/download/module.json
```

It needs Foundry VTT v14 (build 14.371 or later) and the Starfinder 2e system 1.7.2 or later. It also requires the [SF2e Toolkit](https://github.com/brunocalado/sf2e-toolkit) module, which holds the look shared by the SF2e modules.

The table is drawn in 3D by the graphics card. On a computer without one, the same check happens in a small window.

## Your first check

1. Open a scene, choose the Token Controls on the left and click the d20 button, **Ask for a check**.
2. Click a skill, click **All**, and click **Ask for the check**.
3. Each player adjusts the check and clicks the ring.
4. When everyone has rolled, click **End check** to close the table for all.

You can also open the window with a macro of the Script type:

```js
Stellar.request()
```

The [user guide](docs/WIKI.md) covers secret checks, rerolls, the picture used when there is no scene, and what to do when something goes wrong. The [changelog](CHANGELOG.md) lists what changed in each version.

## License

The code is under the GNU General Public License version 3. See [LICENSE](LICENSE).

The module includes parts of three.js, under the MIT License, and the font Chakra Petch, under the SIL Open Font License 1.1. Every asset, with its source and licence, is in [docs/ASSETS.md](docs/ASSETS.md).

The module contains no game rules and no art from Paizo. Starfinder is a trademark of Paizo Inc., which does not publish, endorse or sponsor this module.

## 🧰 My Starfinder 2e Modules

| Module | Description |
| :--- | :--- |
| 🧑‍🚀 [**Character Builder**](https://github.com/brunocalado/sf2e-builder) | Creates a character in one window, from ancestry to equipment, and plans levels 2 to 20. |
| ⚔️ [**Combater**](https://github.com/brunocalado/sf2e-combater) | Counts actions and reactions, suggests full turns, and records what the party knows about each enemy. |
| ☢️ [**Hazarder**](https://github.com/brunocalado/sf2e-hazarder) | Runs hazards: their turns, their actions, and the checks that disable them. |
| 📜 [**Quick Rules**](https://github.com/brunocalado/sf2e-quickrules) | One search for every rule, condition, action, trait, spell and item. |
| 🚀 [**Starship Battle**](https://github.com/brunocalado/sf2e-sbattle) | Tactical starship combat, with the crew at their stations and a sensor map. |
| 🎲 [**Stellar Rolls**](https://github.com/brunocalado/sf2e-stellar-rolls) | The GM asks for a check, and everyone watches the dice land on a 3D table made from the map. |
| 🛒 [**Store**](https://github.com/brunocalado/sf2e-store) | A shop window where players search, buy and sell the official equipment. |
| 🐾 [**Summons**](https://github.com/brunocalado/sf2e-summons) | Puts summoned creatures on the map and removes them when the spell ends. |
| 🎨 [**Toolkit**](https://github.com/brunocalado/sf2e-toolkit) | The look shared by these modules. It does nothing alone; the others require it. |
| 👁️ [**Visioner**](https://github.com/brunocalado/sf2e-visioner) | Tracks who can see whom, and how much cover each target has. |
