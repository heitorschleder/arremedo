import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "node_modules", ".superpowers"] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      // Output must be reproducible from --seed; every random draw goes through src/random.ts.
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: "Use the seeded Random from src/random.ts." },
      ],
    },
  },
);
