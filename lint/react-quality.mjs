import web from "eslint-plugin-react-web-api";
import even from "./eslint-plugin.mjs";

export const reactQuality = {
  plugins: { even, "react-web-api": web },
  rules: {
    "even/decision-values": "error",
    "even/reviewed-effects": "error",
    "even/no-deferred-state-effects": "error",
    "even/no-ref-mirroring-effects": "error",
    "react-hooks/rules-of-hooks": "error",
    "react-hooks/exhaustive-deps": "error",
    "react-hooks/set-state-in-effect": "error",
    "react-hooks/refs": "error",
    "no-implied-eval": "error",
    "react-web-api/no-leaked-timeout": "error",
    "react-web-api/no-leaked-interval": "error",
    "react-web-api/no-leaked-event-listener": "error",
    "react-web-api/no-leaked-resize-observer": "error",
    "react-web-api/no-leaked-intersection-observer": "error",
    "react-web-api/no-leaked-fetch": "error",
  },
};
