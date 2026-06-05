import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    // public/ is browser static assets (plain ES5 + HTML/CSS), not part of the
    // TypeScript/Node lint surface. Prettier still formats it.
    ignores: ["dist/**", "dist-staging/**", "node_modules/**", "coverage/**", "public/**"],
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
);
