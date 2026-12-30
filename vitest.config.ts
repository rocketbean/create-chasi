import { defineConfig } from "vitest/config";

// the tests start the tool as its own process, the way a person does
export default defineConfig({ test: { include: ["test/**/*.test.ts"], testTimeout: 60_000 } });
