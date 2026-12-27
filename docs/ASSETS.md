# Assets

Every font, library and image the module ships, where it comes from and under which licence. An asset is added here in the same commit that adds it to the module.

## Library

| File | What it is | Copyright | Licence |
|---|---|---|---|
| `scripts/lib/three.min.js` | The parts of three.js 0.185.1 that the table uses, with its add-ons EffectComposer, RenderPass and UnrealBloomPass, put in one minified file with esbuild, with no other change | 2010-2026 three.js authors (https://github.com/mrdoob/three.js) | MIT, in `scripts/lib/three.LICENSE` |

## Font

| File | Font | Copyright | Licence |
|---|---|---|---|
| `fonts/chakra-petch-latin-500-normal.woff2`, `fonts/chakra-petch-latin-700-normal.woff2`, `fonts/chakra-petch-latin-ext-500-normal.woff2`, `fonts/chakra-petch-latin-ext-700-normal.woff2` | Chakra Petch, from the package @fontsource/chakra-petch | 2018 The Chakra Petch Project Authors (https://github.com/m4rc1e/Chakra-Petch.git) | SIL Open Font License 1.1, in `fonts/chakra-petch.OFL.txt` |

## Made for this module

| File | What it is | Licence |
|---|---|---|
| `assets/default-table.webp` | The deck of a starship, drawn with shapes in code | GPL-3.0, with the module |
| `docs/table.webp`, `docs/light-screen.webp`, `docs/request.webp` | Screenshots of the module in Foundry. The portraits were drawn with shapes in code for them, and are not in the module | GPL-3.0, with the module. The interface of Foundry and of the system belongs to its authors |

The table, the holograms, the light and the d20 are drawn by the module's own code, with no image files.

## Referenced, not shipped

- The portraits on the table are the ones of the characters in your world. A portrait that does not load is replaced by `icons/svg/mystery-man.svg`, which comes with Foundry.
- The icons are from the Font Awesome set that comes with Foundry.
