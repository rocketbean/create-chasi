import fs from "node:fs";
import { expect, test } from "vitest";
import { drop, INIT, readable, run, temp } from "./helper.js";

const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));

test("CHA-36: version and names", async () => {
  for (const file of [undefined, INIT]) expect(await run(".", ["--version"], { file })).toEqual({ code: 0, out: `${pkg.version}\n`, err: "" });
  expect((await run(".", ["--help"])).out).toContain("Usage: chasi [options]");
  expect((await run(".", ["--help"], { file: INIT })).out).toContain("Usage: create-chasi-ts [options] [name]");
  expect(Object.keys(pkg.bin)).toEqual(["create-chasi-ts", "chasi"]);
  for (const file of Object.values<string>(pkg.bin)) expect(fs.readFileSync(file, "utf8")).toMatch(/^#!\/usr\/bin\/env node\n/);
});

test("help and wrong use", async () => {
  for (const command of [["init"], ["create"]]) expect([(await run(".", [...command, "--help"])).code]).toEqual([0]);
  const folder = temp();
  for (const wrong of [[], ["nope"], ["create"], ["create", "Post", "--nope"], ["create", "Post", "Tag", "-c"], ["init", "my", "app", "--yes"]]) {
    const r = await run(folder, wrong);
    expect([r.code, r.out, readable(r)], wrong.join(" ")).toEqual([1, "", true]);
    expect(r.err).not.toBe("");
  }
  expect(fs.readdirSync(folder)).toEqual([]);
  drop(folder);
});
