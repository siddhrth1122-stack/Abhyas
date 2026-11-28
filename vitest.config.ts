import { defineConfig } from "vitest/config";

export default defineConfig({
  // Tests import src/lib/server files, which start with `import "server-only"` (PM-28).
  plugins: [
    {
      name: "server-only-stub",
      resolveId: (id) => (id === "server-only" ? "\0server-only" : null),
      load: (id) => (id === "\0server-only" ? "export {};" : null),
    },
  ],
  // G12: tests/share.test.ts imports src/components/Scorecard.tsx, which uses the "@/" path alias.
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
