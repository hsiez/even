import Color from "colorjs.io";
import { fileURLToPath } from "node:url";

const sourcePath = (name) =>
  fileURLToPath(new URL(`./tokens/${name}`, import.meta.url));

export function tokenCssName(path) {
  if (path[0] === "options" && path[1] === "color")
    return ["eve-lens", "palette", ...path.slice(2)].join("-");
  if (path[0] === "options" && path[1] === "onFill")
    return ["eve-lens", "palette", ...path.slice(2), "foreground"].join("-");
  if (path[0] === "options" && path[1] === "dimension")
    return ["eve-lens", "dimension", ...path.slice(2)].join("-");
  if (path[0] === "decision" && path[1] === "color")
    return ["eve-lens", ...path.slice(2)].join("-");
  return ["eve-lens", ...path.slice(1)].join("-");
}

export function createTokenConfig({ theme = "light", gamut = "srgb" } = {}) {
  if (!["light", "dark"].includes(theme) || !["srgb", "p3"].includes(gamut))
    throw new Error("Unknown theme or gamut.");
  const base = [
    sourcePath(`options/colors.${theme}.json`),
    sourcePath(`options/gray-alpha.${theme}.json`),
    sourcePath("options/dimensions.json"),
    sourcePath("options/fonts.json"),
    sourcePath("options/monochrome.json"),
    sourcePath("options/overlays.json"),
    sourcePath("options/shadows.json"),
    sourcePath("options/motion.json"),
    sourcePath("decisions/*.json"),
    sourcePath(`decisions/themes/${theme}.json`),
  ];
  return {
    usesDtcg: true,
    ...(gamut === "srgb"
      ? { source: base }
      : {
          include: base,
          source: [
            sourcePath(`options/colors.${theme}.p3.json`),
            sourcePath(`options/gray-alpha.${theme}.p3.json`),
          ],
        }),
    log: {
      verbosity: "silent",
      warnings: "error",
      errors: { brokenReferences: "throw" },
    },
    hooks: {
      transforms: {
        "eve-lens/name": {
          type: "name",
          transform: (token) => tokenCssName(token.path),
        },
        "eve-lens/color-css": {
          type: "value",
          filter: (token) => token.$type === "color",
          transform: (token) => {
            const value = token.$value;

            return new Color(
              value.colorSpace,
              value.components,
              value.alpha ?? 1,
            ).toString({
              format: value.colorSpace === "srgb" ? "rgb" : "oklch",
              precision: 12,
            });
          },
        },
      },
    },
    platforms: {
      css: {
        transforms: [
          "eve-lens/name",
          "eve-lens/color-css",
          "size/rem",
          "fontFamily/css",
          "shadow/css/shorthand",
          "time/seconds",
          "cubicBezier/css",
        ],
        files: [
          {
            destination: "tokens.css",
            format: "css/variables",
            ...(gamut === "p3"
              ? {
                  filter: (token) =>
                    [
                      sourcePath(`options/colors.${theme}.p3.json`),
                      sourcePath(`options/gray-alpha.${theme}.p3.json`),
                    ].includes(token.filePath),
                }
              : {}),
            options: {
              selector: `[data-eve-lens-theme="${theme}"]`,
              showFileHeader: false,
              outputReferences: true,
            },
          },
        ],
      },
    },
  };
}
