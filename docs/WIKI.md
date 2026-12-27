# SF2e Stellar Rolls user guide

The GM asks one or more characters for a check, and everyone watches the dice land on a table of light made from the map.

- [Install](#install)
- [Ask for a check](#ask-for-a-check)
- [The table](#the-table)
- [Prepare and roll](#prepare-and-roll)
- [Secret checks and hidden DCs](#secret-checks-and-hidden-dcs)
- [Roll for a player who is away](#roll-for-a-player-who-is-away)
- [Rerolls](#rerolls)
- [Leave the table and come back](#leave-the-table-and-come-back)
- [The picture used without a scene](#the-picture-used-without-a-scene)
- [Other modules](#other-modules)
- [Less motion](#less-motion)
- [Troubleshooting](#troubleshooting)

## Install

You need Foundry VTT v14 (build 14.371 or later) and the Starfinder 2e system 1.7.2 or later. The SF2e Toolkit module is required as well: it holds the look shared by the SF2e modules.

1. In Foundry's setup screen, open **Add-on Modules** and click **Install Module**.
2. Paste this link in **Manifest URL** and click **Install**. If Foundry does not install SF2e Toolkit with it, install it the same way from its own link, `https://github.com/brunocalado/sf2e-toolkit/releases/latest/download/module.json`.

```
https://github.com/brunocalado/sf2e-stellar-rolls/releases/latest/download/module.json
```

3. Launch your world, open **Manage Modules** and enable **SF2e Stellar Rolls**.

## Ask for a check

Only the GM can ask. There are two ways to open the window:

- Choose the Token Controls on the left of the screen and click the d20 button, **Ask for a check**.
- Create a macro of the Script type with the line below and drag it to your hotbar.

```js
Stellar.request()
```

![The window where the GM asks for a check](request.webp)

1. Under **Check**, click Perception, a save or a skill.
2. Under **Who rolls**, click one or more characters, or **All**. The list has the members of the party and every other character that belongs to a player.
3. Type a **DC** if you want the module to show who succeeded. You can leave it empty.
4. Click **Ask for the check**.

**Action (optional)** says which action the check is part of, such as Hide or Seek. Some effects only work with one action, and this lets the system apply them. Players can switch bonuses on by themselves either way, so you can ignore it most of the time.

There is one request at a time. A new one ends the one before it.

## The table

When the GM asks, the table opens for everyone who is connected, including those who were not asked. Each one sees their own view of the scene lie down and turn into lines of light, with a hologram and a d20 for each character that was asked.

![Four characters on the table after rolling](table.webp)

The words under each hologram say who still has to roll. When a die lands, the total takes their place:

| Result | On the table |
| --- | --- |
| Critical success | The room turns gold and a column of light rises. |
| Success | The hologram becomes solid. |
| Failure | The hologram loses its light. |
| Critical failure | The room turns red and the hologram falls apart. |

Without a DC there is no success or failure, only the total. The name of the result is always written, so nobody has to tell colors apart.

If the metagame settings of the Starfinder 2e system hide the results of checks from players, the table hides them too.

When everyone is done, the GM clicks **End check**, which closes the table for all.

## Prepare and roll

If you were asked, your check opens by itself.

![A check being prepared on the table](light-screen.webp)

On the left are the modifiers:

- A full circle counts and an empty one does not. Click a row to switch it.
- **Situational** has the bonuses and penalties that depend on the situation. They start switched off, because only you and the GM know if the situation is there.
- **Doesn't stack** marks a modifier that loses to a stronger one of the same type.

On the right is what you can add:

- The buttons under **Extra bonus or penalty** are for what the GM or another player gives you. Choose the type, then a size from −4 to +4. It joins the list on the left, where a click switches it off.
- **Roll twice** keeps the higher or the lower die.
- **Who sees it** changes who gets the result, as in any other roll.

The number under the ring is your total modifier. Click the ring, or press **Enter**, to roll.

**Cancel** or **Esc** closes the check without rolling. Your hologram then has a **Roll** button to open it again.

**Open the system window** shows the normal window of the Starfinder 2e system, in case you need something from it.

## Secret checks and hidden DCs

- With a **DC** and nothing else, only the GM sees the number. **Show DC to players** shows it to everyone.
- With **Secret** on, the die lands blank and the players read "Rolled in secret". The GM sees the total. **Who sees it** is not offered, because it is not the player's choice.

## Roll for a player who is away

The GM has a **Roll for this character** button under each hologram that has not rolled. It opens the check on the GM's own table, and the result shows for everyone.

This works for a player who is connected too, if they ask you to roll for them.

## Rerolls

Reroll from the chat message, as you always do, for example with a Hero Point. On every table that is still open, the die rolls again and shows the new total.

The table covers the chat, so leave the table first. The small window that takes its place follows the reroll too.

## Leave the table and come back

**Leave the table**, or **Esc**, closes the table only for you. A small window takes its place and shows the same results.

To come back, click **Open** on the message that the request left in the chat.

If you reload the page while you still have to roll, the table opens again.

While the table is open, Foundry's shortcuts do nothing, so a key cannot move a token you don't see. Push to talk still works. Windows that open during the check, such as a journal the GM shows, appear in front of the table.

## The picture used without a scene

A player with no scene open, or with the canvas turned off, gets a table made from a picture. The module comes with one, the deck of a starship.

To use your own, open **Game Settings → Configure Settings → SF2e Stellar Rolls** and change **Default table image**. A map seen from above works best. Only the GM can change it, and it is the same for everyone.

## Other modules

- Controls that a module adds to the check window of the system, such as the cover buttons of [SF2e Visioner](https://github.com/brunocalado/sf2e-visioner), are on the right side of the check, under **From other modules**.
- [Dice So Nice!](https://foundryvtt.com/packages/dice-so-nice) does not throw its dice for a check that is on your table, because the table throws its own. Other rolls keep their 3D dice.

## Less motion

If your computer is set to reduce motion, or if Foundry's **Photosensitivity Mode** is on, the table opens without the camera moving, the particles, the shaking and the flashes. The rest is the same.

## Troubleshooting

### The small window opens instead of the table

The browser is not using a graphics card. Foundry warns about it too when you log in. Turn on hardware acceleration in the browser's settings and restart it.

### The table looks blurry

When the picture falls below about 40 frames per second, the module lowers the resolution to keep the movement smooth. It goes back to full resolution the next time the table opens.

### A character is not on the list

The list has characters of the party and characters that a player owns. Add the character to the party, or give a player **Owner** permission over it.

### The table says "Player away"

No connected player owns that character. The GM can roll for it.

### A bonus is missing

Look under **Situational** first. If it is not there, the system did not offer it for this check. Add it by hand under **Extra bonus or penalty**.

### Something else

Report it on [GitHub](https://github.com/brunocalado/sf2e-stellar-rolls/issues), with the errors from the browser's console (**F12**).
