import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  {
    rules: {
      // Pages here load their data, and read what only the browser knows, in an effect.
      "react-hooks/set-state-in-effect": "off",
      // Mistakes a ref used in a form's submit handler for one read while rendering.
      "react-hooks/refs": "off",
      // A full load is wanted where it is used: nothing of the last shop or account may stay.
      "@next/next/no-location-assign-relative-destination": "off",
    },
  },
  globalIgnores([".next/**", ".claude/**", "backend/**", "next-env.d.ts"]),
]);
