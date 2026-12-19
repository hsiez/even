# Token sources: options and decisions

These JSON files are the source of truth. We use the DTCG `$type`, `$value`, `$description`, and `{token.path}` reference conventions. There are only two layers: no component-token layer or public/private classification.

```text
tokens/options/*.json + tokens/decisions/*.json + tokens/decisions/themes/{theme}.json
                ↓
      style-dictionary.config.js
                ↓
       scripts/build-tokens.mjs
                ↓
 src/tokens/generated/tokens.css + token-manifest.json
                ↓
      Storybook and shared component styles
```

Style Dictionary loads and merges JSON, resolves aliases (failing on missing/circular references), transforms values, and formats CSS custom properties. The small build script orchestrates light/dark and sRGB/P3 outputs, formats deterministic artifacts and verifies freshness. It does not implement another alias resolver. The generated manifest supplies read-only data for documentation and tests; it is not another authored token source. Storybook is a consumer, not the compiler.

## Options

- `colors.light.json` / `colors.dark.json`: exact 8-bit sRGB fallbacks from the supplied **P3-first OKLCH palette v1.1.0 (V2)**. Eight families (blue, green, amber, red, teal, purple, pink, neutral) each have ten role-based steps; background has two separate canvases. DTCG color objects preserve channels and alpha. `options.onFill.<family>.7/8` stores each strong fill’s explicit text color.
- `colors.light.p3.json` / `colors.dark.p3.json`: original OKLCH overrides for all scales and canvases, bounded to Display P3. Style Dictionary includes the fallback source and applies these as higher-priority source values. CSS overrides are gated by P3 media capability and OKLCH support.
- `gray-alpha.light.json` / `gray-alpha.dark.json` and their `.p3.json` variants: ten translucent neutral equivalents derived from the existing neutral scale and page canvas. OKLCH C=0 endpoints provide P3-mode values, with equivalent sRGB fallbacks. These supplementary sources have their own derivation metadata and are not part of the imported V2 bundle.
- `fonts.json`: the self-hosted Geist Mono variable font stack (`options.font.mono`) and system sans-serif stack (`options.font.sans`). Its Fontsource package supplies local font assets; no runtime font CDN is used.
- `monochrome.json`: literal white, black, and gray options for fixed-tone artwork. The matching `illustration` decisions retain their colors in both themes. Theme helmets pair a white shell with black details or a black shell with gray details.
- `overlays.json`: Eve Lens’s supplementary translucent black scrim option (not part of the Geist grid).
- `shadows.json`: soft shadow geometry using dimension options, with black ink derived from gray-alpha 4 by the gray-alpha build. The modal scrim has its own color decision.
- `motion.json`: DTCG durations (0, 75, 100, 120, 150, 200, 250, 300, 350, 500, 2000ms) and cubic Bézier options (`ease`, `out-expo`, `out-quad`, `in-out-cubic`, `linear`). These are ingredients, not permission to animate every state change. The 500ms option supplies repeat-action recognition; visual transitions this long still require a deliberately designed large surface. The 2000ms option is reserved for continuous activity indication, not one-shot transitions.
- `dimensions.json`: shared dimension scale for spacing and sizing: `0, 2, 4, 8, 12, 14, 16, 18, 20, 24, 32, 40, 48, 64, 96, 128, 160, 192, 256, 384, 512, 640, 768, 864, 1088, 1152, 1440` px-equivalents at a 16px root. The 14px-equivalent addition supplies `size.icon.compact` for icons paired with 14px interface labels at a 1:1 nominal ratio; the global default icon size remains 16px-equivalent, while recent-session rows select the compact 14px decision. Theme helmets use the 18px-equivalent `size.icon.emphasized` decision for their visor and mouth details. **Workbench / TabHome / Icon Ratio Comparison** compares both pairings using the same text, spacing, column positions and interactions.

The marketing demo and Built on Eve share the 1088px width reference. When the page content is narrower than 60rem, the demo and architecture cards extend to the page edges with top and bottom dividers. The demo uses 82% of the viewport height, with bounds of 512px and 640px.

`options.radius.full` is a geometric 9999px sentinel for a fully rounded capsule, consumed through `size.radius.pill`. CSS clamps it to half the shorter side; it is not a layout dimension or a change to control/panel radii. Foundations / Dimensions shows radius tokens as shapes rather than oversized length bars.

The same file defines fixed-pixel `options.stroke.thin` (1px) and `options.stroke.strong` (2px), separate from the rem layout scale. These resolve through `size.border.control`, `size.focus.inset`, and `size.focus.outline`. The search field combines its persistent border with an inset shadow for focus; forced-colors mode uses the outline width and its negative offset. These decisions are shown in Storybook’s Sizing story, and stroke options in Options.

Dimension keys are stable labels for reference pixel equivalents; values use rem. For example:

```json
{
  "options": {
    "dimension": {
      "$type": "dimension",
      "16": { "$value": { "value": 1, "unit": "rem" } }
    }
  }
}
```

Do not force `html { font-size: 16px }` to make the equivalents literal. Rem units let spacing and control minimum sizes follow root text sizing. Browser zoom enlarges both px and rem; their distinction is their relationship to the root font size. Borders and focus strokes deliberately use fixed px options, independently of the rem layout scale. Responsive widths remain layout decisions; panel tokens are preferred sizes, not inflexible widths.

This curated scale follows the Refactoring UI reference supplied in the design discussion: fine increments at the small end and more separation at the large end. Carbon uses multiples of 2/4/8 and a similar spacing progression; Atlassian includes fractional steps around its 8px base. Our exact set is an Eve Lens decision, not a verbatim requirement from either system.

References:

- https://www.carbondesignsystem.com/building-blocks/foundations/spacing/overview
- https://atlassian.design/foundations/spacing/
- https://www.designtokens.org/tr/2025.10/format/
- https://styledictionary.com/info/architecture/

## Decisions

Authored styles and inline JavaScript presentation are checked by the shared [design lint policy](../../docs/design-system/linting.md#design-rules). The checker reads decision names from the generated manifest, rejects direct options and one-off color/layout/motion values, and preserves the documented foundation-preview, runtime-geometry and provisional-typography boundaries. `size.border.strong` uses the strong stroke option for emphasized separators independently of keyboard focus.

- `themes/light.json` and `themes/dark.json` define data-row surfaces whose palette roles differ by theme. `surface.row` starts the zebra pattern with the darker row (light: neutral 2; dark: background 1). `surface.row-alternate` supplies the lighter alternate row and results canvas (light: background 1; dark: neutral 1). These separate data from the `surface.secondary` header and controls. `surface.row-hover` stays distinct from either resting row (light: neutral 3; dark: neutral 2); selection retains its blue decisions. Trace rows set the zebra sequence. Reload dividers use the neighboring stripe colors. Shared decisions remain in the top-level JSON files; Style Dictionary loads only the matching theme decision file and resolves its aliases against that theme's sRGB/P3 options.

  The opt-in quieter hierarchy uses `surface.row-subtle` and `surface.row-subtle-alternate`: light neutral 1 / background 1, dark background 1 / background 2. This reduces stripe contrast while retaining the darker-first order. Text remains opaque and uses the existing primary/secondary decisions; the matching body text and focus pairings are contrast-audited in both themes and gamuts. These are semantic low-contrast data-stream surfaces, separate from the current row decisions.

- The theme decisions define `text.muted` for low-emphasis context such as the read-only chat path. It uses Neutral 8 in light mode and Neutral 7 in dark mode, with 4.5:1 minimum contrast on page and secondary surfaces in both gamuts.

- Neutral grouped controls use `selection.neutral-background` and `selection.neutral-border` for their selected option, over `selection.neutral-track`. In light mode, the selected option uses the page surface against a Neutral 3 track. Dark mode uses the active surface and control border against the control surface.
- Neutral duration bars use `data-mark.neutral-background` for the fill and `data-mark.neutral-border` for the outline. Light mode pairs a Neutral 3 fill with a soft gray outline. Dark mode uses the control surface and control border. The outline is checked at 3:1 against the page canvas in both themes and gamuts.

- Compact selection labels use `selection.compact-foreground` (Blue 9) on `selection.compact-background` (Blue 3). The pair is checked at 4.5:1 in both themes and gamuts.

- `icon.muted` gives low-emphasis action icons a separate contrast target from text. It uses Neutral 6 in light mode and aliases `text.muted` in dark mode. Page and secondary surfaces are checked at 3:1 in both gamuts.

- `colors.json`: semantic aliases for surfaces, text, actions, selection/focus and status. Same names in both themes; values follow the theme's options. Control boundaries and outer focus rings use step 6. In-place focus boundaries use neutral step 9 through `border.focus`, independently of `focus.ring`. `selection.indicator` and `border.interaction` use blue step 6 for persistent selection marks and pointer-emphasized edges independently of `focus.ring`. `border.invalid` follows `status.error.border` (red 6) with an explicit correction beside the field; neutral actions use fills 7/8 and their explicit on-fill foregrounds (including `action.hover-foreground`). Text uses 9/10. Strong-fill boundaries use `fill.border.<family>` (step 9), and filled actions use `action.border` for a persistent edge through hover. `neutral` replaces the former `gray` scale; the old Geist `gray-alpha` snapshot was removed; a new `gray-alpha` scale is derived from Eve Lens’s current neutrals as described below.
  `border.default` deliberately uses neutral step 3 for subtle layout and table-header dividers: lighter in light mode and darker in dark mode than the palette’s step-4 border. Meaningful control outlines continue to use `border.control` at step 6.
  Feedback uses `status.info` (blue), `status.warning` (amber) and `status.error` (red). Use the text decision for icons and short corrections, the border decision for invalid controls and the matching `status.*.notice-surface` for borderless notices (step 2 in light mode and step 1 in dark mode). Keep an explicit message in every theme.
  Recorded execution errors in larger regions, including quiet trace rows, use `status.error.surface` (red 1); `status.error.hover-surface` (red 2) retains that meaning on pointer hover. Compact red 3 fills remain available for small status labels. Primary/secondary text, error text, and control/focus pairings are contrast-audited against the larger error surfaces in both themes and gamuts. Selected error rows keep the blue selection background and red error text; that red/blue pairing is contrast-audited in both themes and gamuts. Compact table rows reuse `size.control.compact` and `space.inset.tight`; monospace data and UI headers reuse `font.data` and `font.ui`. No new size or typography options are introduced.
- `colors.json` defines the resting translucent `label.background` (gray-alpha 2) and `label.foreground` (neutral 9). Selected trace labels use `label.selected-background` (blue 4) and `selection.foreground` (blue 10) on the blue 3 selection row. This keeps the selected pill in the same blue family with a distinct fill. Both treatments are contrast-checked at 4.5:1 in both themes and gamuts. Capsule labels use `size.radius.pill`.
- `colors.json` also defines `syntax.key`, `.string`, `.number`, `.literal` and `.punctuation` for optional JSON highlighting. They select blue/green/purple/amber/neutral text steps (9) from the existing options. Use on `surface.page` or `surface.secondary`; both pairs are contrast-audited in sRGB/P3 and light/dark. `syntax.command` and `syntax.argument` use purple and green text steps for terminal examples on `surface.secondary`, including the marketing install command. Code uses `font.data`.
- `colors.json` also defines `hierarchy.guide` for meaningful hierarchy connectors and indentation guides. It uses neutral 6 with at least 3:1 contrast on page, secondary, control, hover, active and selection surfaces in light/dark and sRGB/P3. Use it for both the curved path and dotted vertical level references at full opacity; reserve `border.default` for decorative dividers.
- `shadows.json`: `shadow.floating` aliases the soft shadow option for menus, selects, popovers, tooltips and dialog panels. The decision includes offset, blur, spread and ink. Use visual purpose, rather than z-index, to decide where it applies.
- `spacing.json`: relationships (`gap.tight`, `gap.related`, `gap.group`, `gap.section`) and insets (`tight`, `compact`, `default`, `spacious`). Gaps separate elements; insets provide internal padding. The small inset and tight gap both start at 4px-equivalent but can change independently.
- `typography.json`: `decision.font.data` selects the monospace stack for dense technical and tabular data. TraceTable, payloads and code consume the generated `--eve-lens-font-data`. `decision.font.ui` selects the system sans-serif stack for UI text, including Agent and Operation columns and their headers. `font.size.ui` (14px-equivalent) is for interface labels and compact context. `font.size.context-heading` (20px-equivalent) anchors empty views such as the chat welcome path. Other typography properties remain provisional.
- `sizing.json`: icon dimensions, control minimum heights, preferred panel/navigation/field widths, control/panel corner radii, and shared border/focus widths. `size.panel.minimum` reserves the existing 256px-equivalent option for each readable side-by-side inspection pane and the table area beside a drawer. Layouts stack when two minimums cannot fit; user-selected widths remain runtime state, not tokens. `size.panel.wide` aliases the existing 768px-equivalent option for broad structured inspection panes; constrain it to available space and adapt its internal layout. Flexible fields use `size.field.preferred`, independent of navigation sizing. `size.preview.image` gives square image previews a 192px-equivalent preferred side length that can shrink with the conversation. Shared horizontal navigation items use `size.navigation-item.minimum` (128px-equivalent) and `.maximum` (192px-equivalent). Equal-width items compress between those bounds; their strip scrolls when the minimum would otherwise be exceeded. These alias existing dimension options and scale with root text sizing. `size.label.category` reserves 64px-equivalent for short text category labels in dense object rows, aligning neighboring titles without encoding categories through icons. `size.object-row.minimum` reserves 256px-equivalent for category/title rows inside a scrollable hierarchy, preserving visible title space at narrow widths.

- `interaction.json`: `interaction.delay.removal` is a 75ms visual gap after removal and before reflow. It delays decoration, not data or selection. It is skipped for keyboard and reduced-motion actions. `interaction.delay.repeat` is a separate 500ms repeat-action interval so fast-close behavior does not depend on the visual animation length. `interaction.delay.scroll-idle` restores pointer hover 120ms after the last scroll movement; boundary wheel tails do not extend it and keyboard focus remains visible. All three delays resolve through `readInteractionDelay`, including caller overrides.

- `motion.json`: purpose-based duration/easing decisions for entry, exit, movement, feedback, press, and reduced-motion fades, plus an instant duration. See the motion contract below.

```json
{
  "decision": {
    "space": {
      "gap": {
        "related": {
          "$type": "dimension",
          "$value": "{options.dimension.8}"
        }
      }
    }
  }
}
```

This emits `--eve-lens-space-gap-related: var(--eve-lens-dimension-8)`. Both layers are available in CSS; prefer a decision when its meaning fits. Do not add aliases without a useful distinction. The icon default starts at 16px-equivalent; control minimum heights start at 32/40/48 for compact/default/comfortable. Allow controls to grow with content.

## Build and review

From `frontend`:

```sh
npm run tokens:derive-alpha # after changing neutral steps or the page canvas
npm run tokens:generate
npm run tokens:check
npm run tokens:watch # optional separate terminal during authoring
npm test
npm run build-storybook
npm run test:browser
```

`storybook`, `build-storybook`, and `test:watch` generate tokens first. `npm test` rejects stale outputs rather than silently repairing them. Commit the JSON sources and both deterministic generated outputs together. Editing generated CSS/manifest directly will fail the freshness check.

The configuration keeps our established color CSS names stable, names dimension options `--eve-lens-dimension-*`, and names spacing/sizing decisions `--eve-lens-space-*` / `--eve-lens-size-*`. Its custom color serializer is intentional: Style Dictionary's default `color/css` currently emits hex, losing wide-gamut source colors. The serializer uses Color.js to retain sRGB and OKLCH coordinates; the remaining build/reference/formatting machinery is Style Dictionary.

Open **Foundations / Colors** and **Foundations / Dimensions** in Storybook. The browser gate checks real resolved colors and contrast in both themes/gamuts, nested-theme aliases, absence of global leakage, and dimension scaling at 16px/20px root sizes. It also retains all component/overlay checks. The DOM tests cover option-to-decision propagation and broken/circular alias failures.

The stylesheet remains opt-in under `[data-eve-lens-theme="light"]` or `[data-eve-lens-theme="dark"]`. Apply the theme at the app's html root when building the app; portalled content must inherit or explicitly receive its theme. The pipeline only emits values. `src/components/components.css` consumes decisions to style controls and layouts. Storybook applies the active theme to HTML, including portalled content.

Import `src/tokens/generated/tokens.css` once per host. It exposes CSS custom properties and rebinds aliases at nested theme boundaries. The generated `src/tokens/generated/token-manifest.json` records resolved values, aliases, descriptions, and CSS names. `src/tokens/colors.js`, `dimensions.js`, and `motion.js` read the generated data. The motion reader also resolves CSS decisions for WAAPI, including consumer overrides.

## Active color provenance and contracts

The accepted V2 palette was imported from the user-supplied `palette-bundle 2/palette.json` (bundle version 1.1.0) and adopted on 2026-11-16. Its SHA-256 is `b9ddb3e62cc061a6ed43d1d8640cc113e6129991579967456c922ae0ce65a9f6`. The source version, import/adoption dates, digest, and hue anchors are recorded in every color option file’s `com.eve-lens.provenance` extension. These are custom values inspired by Geist’s role structure rather than copied from Geist. The token JSON is the editable source of truth; the supplied CSS and preview are not runtime dependencies. The temporary V1/V2 comparison, duplicate snapshots, and preview build path were removed after adoption.

Eight fixed hue anchors are blue 255°, green 155°, amber 80°, red 25°, teal 190°, purple 305°, pink 350°, and achromatic neutral. Dark canvases are OKLCH L=0.22/0.26 with exact sRGB fallbacks #1b1b1b/#242424; light canvases are L=0.99/0.97 with #fcfcfc/#f5f5f5 fallbacks. CSS uses authored sRGB fallbacks by default and gates the original OKLCH source values behind P3 capability and OKLCH syntax support. The vivid fills retain their supplied values.

Steps 1–3 are subtle component backgrounds; 4–5 are decorative borders. Step 6 is the palette’s meaningful border/focus role; step 9 is readable text and step 10 strong text. Larger status regions and notices use their family’s 1/9/6 background/text/border decisions. Compact labels use `status.<tone>.compact-surface` (step 3) with the same step-9 text, following Geist’s guidance to use steps 2 or 3 for small elements such as badges. Unknown trace outcomes use the neutral `surface.active` (step 3) with secondary text. This separates surface emphasis by context without changing palette options. See https://vercel.com/geist/colors#colors-1-3-component-backgrounds. Strong fills 7/8 require their explicit `options.onFill` foregrounds; all chromatic V2 fills use black labels. Do not assume white labels or place text steps 9/10 on strong fills.

`decision.color.fill.border.<family>` selects the family’s existing step 9 to provide a visible edge for strong filled surfaces. `action.border` aliases the neutral boundary and persists through primary-button hover. Components consume these decisions rather than selecting palette options in CSS. This resolves component edges without darkening the accepted fills.

Tests recompute all 544 required palette pairings and 244 distinct filled-boundary cases across both themes, both gamuts, two canvases, same-family backgrounds 1–3, and neutral backgrounds 1–3. Default and hover fills share the same boundary decision. Boundary checks include a clipped-8-bit-sRGB cross-check, with a minimum ratio of 5.56:1. Raw fill/background contrast still falls below 3:1 in 138/320 combinations when the border is absent. Arbitrary cross-family, blended, translucent and image-background combinations are unvalidated.

`contrastPairs` records the approved pairs, with targets of 4.5:1 for text and 3:1 for focus and control boundaries. For a pair with an `underlay`, contrast uses the source-over composite against that surface. Give status meaning through text or other cues as well as color.

The original P3 step-6 green and teal colors produce about 2.95:1/2.94:1 against same-family step-3 backgrounds under an 8-bit sRGB clipping calculation; their authored sRGB fallbacks and P3 luminance calculations pass. Filled surfaces use the stronger boundary decisions above. sRGB is WCAG’s defined contrast calculation; the P3 luminance extension and clipping checks are additional evidence rather than a physical-display certification. No color-vision simulation or user study is claimed.

**Foundations / Colors** documents the active palette and actual semantic pairings. **Workbench / WorkbenchLayout / Composed Explorer** shows the adopted component styling. Browser checks cover both themes, real CSS resolution in sRGB/P3, portal inheritance, primary-action boundaries, and placeholder contrast. Browser regressions also exercise ghost hover/pressed states, selected row foregrounds/status preservation, shared data fonts, and independent spacing, sizing and state decisions.

## Gray-alpha derivation and usage

`options.color.gray-alpha.1` through `.10` correspond to the existing opaque neutral steps. Use opaque neutral for ordinary text, icons, fills, dividers and borders. Use gray-alpha only when the background should show through, such as shadows or overlays. Components still consume a purpose-specific decision rather than a palette option. Do not replace opaque decisions globally.

The [OKLCH skill](https://github.com/jakubkrehel/oklch-skill) informs zero-chroma representation, alpha slash syntax, gamut checks and composited contrast review. Eve Lens keeps its existing ten role-based steps and independently authored light/dark neutrals. This adds translucency without redistributing the accepted palette.

Light ink is `oklch(0 0 0)`; dark ink is `oklch(1 0 0)`. For each step and gamut, convert the neutral target and `background.1` canvas into encoded sRGB, then solve source-over: `alpha = (target - canvas) / (ink - canvas)`. Alpha is rounded to six decimals. Do not interpolate OKLCH lightness to solve alpha: CSS compositing is a separate operation from choosing a perceptually uniform color space.

Each step reproduces its neutral target over the main canvas; over a different surface it intentionally blends to a different result. The split Storybook swatches demonstrate page versus blue-3 underlays. Dark white-alpha lightens overlays and is unsuitable for black cast shadows or modal dimming; `overlay.backdrop` retains its separate black 64% scrim. Floating panels use `shadow.floating`, which takes the gray-alpha 4 opacity and uses black ink in both themes.

`npm run tokens:derive-alpha` explicitly updates the four derived JSON sources. `tokens:check` rejects stale derivations as well as stale CSS/manifest output. After neutral/canvas edits, rederive and regenerate, then commit sources and outputs together. Derivation metadata records the source, canvas, ink and method; the opaque palette’s original bundle provenance is untouched.

Tests cover chroma, bounded/increasing alpha, and mathematical reconstruction of every neutral in both gamuts/themes. Chromium also checks resolved alpha and paints each blend to verify it matches the neutral within one 8-bit channel level. Alpha colors have no standalone contrast guarantee: evaluate WCAG contrast and, when useful, APCA against the actual composite/background when assigning a new semantic use. These decorative swatches contain no foreground text, and opaque text/control decisions retain their existing WCAG checks.

### New gray-alpha values

These are additions; opaque neutral colors are unchanged. The sRGB and P3 columns differ slightly because their corresponding canvas/neutral sources differ. Each cell below specifies the complete equivalent OKLCH color, including alpha.

| Token               | Before | After (sRGB fallback equivalent / P3 source)          |
| ------------------- | ------ | ----------------------------------------------------- |
| light gray-alpha.1  | Absent | `oklch(0 0 0 / 0.019841)` / `oklch(0 0 0 / 0.019957)` |
| light gray-alpha.2  | Absent | `oklch(0 0 0 / 0.055556)` / `oklch(0 0 0 / 0.053048)` |
| light gray-alpha.3  | Absent | `oklch(0 0 0 / 0.095238)` / `oklch(0 0 0 / 0.09247)`  |
| light gray-alpha.4  | Absent | `oklch(0 0 0 / 0.18254)` / `oklch(0 0 0 / 0.183196)`  |
| light gray-alpha.5  | Absent | `oklch(0 0 0 / 0.297619)` / `oklch(0 0 0 / 0.297108)` |
| light gray-alpha.6  | Absent | `oklch(0 0 0 / 0.492063)` / `oklch(0 0 0 / 0.490011)` |
| light gray-alpha.7  | Absent | `oklch(0 0 0 / 0.551587)` / `oklch(0 0 0 / 0.549369)` |
| light gray-alpha.8  | Absent | `oklch(0 0 0 / 0.619048)` / `oklch(0 0 0 / 0.61745)`  |
| light gray-alpha.9  | Absent | `oklch(0 0 0 / 0.68254)` / `oklch(0 0 0 / 0.683474)`  |
| light gray-alpha.10 | Absent | `oklch(0 0 0 / 0.865079)` / `oklch(0 0 0 / 0.866745)` |
| dark gray-alpha.1   | Absent | `oklch(1 0 0 / 0.070175)` / `oklch(1 0 0 / 0.073166)` |
| dark gray-alpha.2   | Absent | `oklch(1 0 0 / 0.105263)` / `oklch(1 0 0 / 0.105975)` |
| dark gray-alpha.3   | Absent | `oklch(1 0 0 / 0.135965)` / `oklch(1 0 0 / 0.139564)` |
| dark gray-alpha.4   | Absent | `oklch(1 0 0 / 0.197368)` / `oklch(1 0 0 / 0.197141)` |
| dark gray-alpha.5   | Absent | `oklch(1 0 0 / 0.267544)` / `oklch(1 0 0 / 0.268638)` |
| dark gray-alpha.6   | Absent | `oklch(1 0 0 / 0.469298)` / `oklch(1 0 0 / 0.47036)`  |
| dark gray-alpha.7   | Absent | `oklch(1 0 0 / 0.52193)` / `oklch(1 0 0 / 0.523013)`  |
| dark gray-alpha.8   | Absent | `oklch(1 0 0 / 0.587719)` / `oklch(1 0 0 / 0.589956)` |
| dark gray-alpha.9   | Absent | `oklch(1 0 0 / 0.697368)` / `oklch(1 0 0 / 0.699516)` |
| dark gray-alpha.10  | Absent | `oklch(1 0 0 / 0.912281)` / `oklch(1 0 0 / 0.912368)` |

## Floating surface shadows

`decision.shadow.floating` supplies a shared soft cast shadow for floating menus, selects, popovers, tooltips and dialog panels. It resolves through `options.shadow.soft` to zero horizontal offset, 4px-equivalent vertical offset, 16px-equivalent blur and zero spread, with `options.shadow.ink`. Light mode aliases gray-alpha 4 directly. Dark mode uses the same step's opacity with black ink so the shadow darkens the canvas. Dimensions follow root text sizing. Style Dictionary’s built-in `shadow/css/shorthand` transform compiles the DTCG shadow object and preserves its option references; no custom shadow compiler is needed.

The shared `.eve-lens-popup` presentation consumes `--eve-lens-shadow-floating`; caller classes, inline styles and decision overrides remain available. Stacking and dismissal behavior still belong to Base UI and the portal structure. A higher z-index does not automatically add a shadow, and ordinary panels, rows and page regions do not acquire one.

`decision.shadow.floating-subtle` uses the same geometry with 8% black ink for callouts that float over illustrations.

The gray-alpha scale continues to express background blending, including white-alpha lightening in dark mode. Cast shadows use black in both themes, while `overlay.backdrop` retains its separate black 64% dimming role. The tooltip uses the translucent `border.floating` edge (gray-alpha 2) over an opaque fill for both the bubble and its tail. Its bubble casts the shared shadow. Menus, selects, popovers, and dialogs use the opaque `border.default` edge. The decorative shadow has no contrast target.

Review **Primitives / Popover / Initially Open**, **Primitives / Dialog / Initially Open**, and **Primitives / Dialog / Nested Overlays** in both themes.

| Before                            | After                                                                               |
| --------------------------------- | ----------------------------------------------------------------------------------- |
| No cast-shadow color option       | `options.shadow.ink`: black with the theme's gray-alpha 4 opacity                   |
| Floating panels had no box shadow | Shared `shadow.floating`: 0/4/16/0px-equivalent geometry with translucent black ink |

## Motion decisions

The installed [animations.dev](https://animations.dev/) `animate`, `css-animations`, and `animation-accessibility` skills inform these choices. The exact scale and semantic mappings are Eve Lens decisions, not a prescribed course token system. Review **Foundations / Motion / Options**, **Decisions**, **Reduced Motion**, **Large Areas**, and **Both Themes**.

| Purpose        | Duration decision                     | Easing decision                           | Use                                                                                                   |
| -------------- | ------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Immediate      | `motion.duration.instant` → 0ms       | None                                      | Keyboard selection, frequent highlight tracking, native scroll position; no tween                     |
| Entry          | `motion.duration.enter` → 200ms       | `motion.easing.enter` → out-expo          | Small entrances from their trigger; responsive start, gentle settle                                   |
| Exit           | `motion.duration.exit` → 150ms        | `motion.easing.exit` → out-expo           | Same spatial/curve family as entry, shorter dismissal                                                 |
| Movement       | `motion.duration.move` → 200ms        | `motion.easing.move` → in-out-cubic       | Deliberate relocation already on screen, such as pointer selection of a tab                           |
| Feedback       | `motion.duration.feedback` → 150ms    | `motion.easing.feedback` → ease           | Optional small color/opacity changes; not a trailing hover highlight                                  |
| Active work    | `motion.duration.activity` → 2000ms   | `motion.easing.activity` → ease           | Slow opacity cycle on a decorative text glow while native work is active; static under reduced motion |
| Loading        | `motion.duration.activity` → 2000ms   | `motion.easing.loading` → linear          | Indeterminate inline and refresh wheels. Static under reduced motion.                                 |
| Press          | `motion.duration.press` → 150ms       | `motion.easing.press` → out-quad          | Optional subtle press acknowledgement; no bounce                                                      |
| Reduced        | `motion.duration.reduced` → 100ms     | `motion.easing.reduced` → ease            | Optional meaningful opacity change without travel; remove pure decoration                             |
| Large entry    | `motion.duration.enter-large` → 350ms | `motion.easing.enter-large` → out-expo    | Broad drawers, dialogs or inspector surfaces entering the scene                                       |
| Large exit     | `motion.duration.exit-large` → 300ms  | `motion.easing.exit-large` → out-expo     | Large surfaces dismiss more quickly than entry, while remaining easy to follow                        |
| Large movement | `motion.duration.move-large` → 350ms  | `motion.easing.move-large` → in-out-cubic | Deliberate repositioning of a large on-screen surface                                                 |

Removal uses `interaction.delay.removal` (75ms) followed by `motion.duration.reflow` (150ms) with `motion.easing.reflow` (in-out-cubic), for 225ms total. This collection-reflow purpose is independent of ordinary `move` and overlay `exit` timings. Repeated closes within the separate `interaction.delay.repeat` interval (500ms) use `motion.duration.reflow-rapid` (100ms) and `motion.easing.reflow-rapid` (out-quad), without a gap hold. Each slide continues from the current painted pose rather than blinking between final positions; only the latest movement remains active. After a pause, an isolated close retains the full gap and reflow.

`size.glow.soft` resolves to the 8px dimension option for the decorative active-text halo. The underlying text stays fully opaque; only the halo opacity cycles. Reduced motion keeps a static highlight, and forced colors uses a dotted underline instead.

Choose a purpose before choosing values. Pair duration and easing; do not apply a global transition or `transition: all`. Animate explicit properties, normally transform and opacity. Preserve trigger origin using Base UI’s `--transform-origin`; do not scale tab outlines or text to simulate movement. Frequent keyboard navigation stays immediate. Existing hover states remain immediate; defining feedback/press decisions does not add new motion to every button.

```css
.example {
  transition: transform var(--eve-lens-motion-duration-move)
    var(--eve-lens-motion-easing-move);
}
@media (prefers-reduced-motion: reduce) {
  .example {
    transition: none;
  }
}
```

Choose the large-area decisions when the amount of screen occupied or the travel distance makes 150–200ms feel abrupt. This is a visual responsibility, not a component-name rule or a fixed pixel breakpoint: a small dialog can use ordinary entry/exit, while a broad inspector may need the large pair. Start at 350ms entry/movement and 300ms exit; tune the shared decisions after reviewing the actual surface. These longer spatial transitions are still removed under reduced motion, and keyboard selection/native scrolling stay immediate. Existing small-control timings are unchanged. No visual motion decision selects the 500ms option; the repeat-action interaction interval uses it independently.

CSS consumes decision variables. WAAPI uses `readMotionTiming(element, "move")` (or `"enter-large"` / `"exit-large"` / `"move-large"`) from `src/tokens/motion.js`, which reads the same computed decision variables and converts generated seconds to milliseconds, preserving caller overrides. Its unthemed fallback comes from the generated manifest, not duplicated constants. Style Dictionary’s built-in `time/seconds` and `cubicBezier/css` transforms serialize DTCG values; no extra motion compiler or dependency is introduced.

Reduced motion is a behavior contract, not a global zero-duration switch. Skip spatial/decorative motion; retain a brief fade only when useful. Tab selection and creation remain immediate under reduced motion. Menus and popovers, including the new-tab menu, remove decorative scale/fade entirely. Modal dialogs keep a `reduced` opacity-only fade; their panel and full-viewport scrim otherwise share `enter-large` / `exit-large`. Keyboard-triggered transitions use `instant`, independently of the OS preference. The shared input observer follows events through portals without replacing Base UI focus/state/presence management. The explicit Motion preview demonstrates optional fade-only replacements and honors both its reduced preview and the OS preference. Token values do not implement interruption, focus or reduced-motion behavior by themselves; those stay with the component. Interaction delays are separate from visual motion durations. The scroll-hover cooldown consumes `interaction.delay.scroll-idle` through `readInteractionDelay`; tooltip dwell and debounce remain independent interaction policies.

`size.control.small` aliases the existing 24px-equivalent dimension option for small icon controls in dense layouts. It is independent of the 32px compact control decision and does not shrink existing buttons. The chat composer uses it for its circular send/interrupt action, with `size.icon.small` and `size.radius.pill`.

`space.gap.major` aliases the existing 48px-equivalent option for separation between major content groups. The launcher uses it between its primary action row and recent sessions; ordinary `space.gap.section` remains 24px-equivalent.

`space.gap.showcase` uses the 128px-equivalent option between a page introduction and its featured preview.

`space.gap.feature-section` sets a 160px-equivalent maximum gap between large illustrated feature sections. Reduce the gap on narrow screens.

`space.inset.generous` aliases the existing 48px-equivalent option for broad content insets. The launcher uses it above the primary action boxes.
