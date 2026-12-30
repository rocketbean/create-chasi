import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { drop, run, temp } from "./helper.js";

/** With the real Chasi from GitHub and its packages. Slow and needs internet: npm run test:chasi */
let base = "", app = "";
// Chasi leaves things out when it sees that it is being tested, and here it has to run like it does for a user
const { NODE_ENV: _mode, VITEST: _vitest, ...env } = process.env;
beforeAll(async () => {
  base = temp(); app = path.join(base, "my-app");
  const r = await run(base, ["init", "my-app", "--yes"]);
  expect(r.code, r.err).toBe(0);
}, 600_000);
afterAll(() => drop(base));
const npm = (words: string) => spawnSync(`npm ${words}`, { cwd: app, env, shell: true, encoding: "utf8" });

test("CHA-31: everything that create makes compiles", async () => {
  for (const args of [["Post", "-c", "-m", "-w", "-p", "-e"], ["v1/blog-post", "-c", "-w", "-p", "-e"]]) expect((await run(app, ["create", ...args])).code).toBe(0);
  const r = npm("exec -- tsc --noEmit");
  expect(r.stdout + r.stderr).toBe("");
  expect(r.status).toBe(0);
}, 120_000);

test("CHA-35: a new project starts and answers", async () => {
  const built = npm("run build");
  expect(built.status, built.stdout + built.stderr).toBe(0);
  fs.appendFileSync(path.join(app, ".env"), "\nServerPort=3951\n");
  const p = spawn(process.execPath, ["dist/server.js"], { cwd: app, env });
  let out = "";
  p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (out += d));
  try {
    let status = 0;
    for (let i = 0; i < 60 && p.exitCode === null && status !== 200; i++) {
      await new Promise((done) => setTimeout(done, 1000));
      status = await fetch("http://localhost:3951/").then((r) => r.status, () => 0);
    }
    expect(status, out).toBe(200);
  } finally {
    const ended = new Promise((done) => p.once("exit", done));
    if (p.kill()) await ended;
  }
}, 240_000);
