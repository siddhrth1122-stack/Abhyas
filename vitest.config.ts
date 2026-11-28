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
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
