import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { drop, fakeChasi, fingerprint, git, INIT, readable, run, temp } from "./helper.js";

let base = "", work = "", env: Record<string, string> = {};
beforeEach(() => { base = temp(); work = path.join(base, "work"); fs.mkdirSync(work); env = fakeChasi(base); });
afterEach(() => drop(base));
const at = (...p: string[]) => path.join(work, ...p), read = (...p: string[]) => fs.readFileSync(at(...p), "utf8");
const init = (...args: string[]) => run(work, ["init", ...args], { env });
const project = (name: string) => {
  fs.mkdirSync(at(name));
  fs.writeFileSync(at(name, "package.json"), '{"name":"shop","version":"3.2.1","author":"Ann"}');
  git(at(name), "init", "-q"); git(at(name), "add", "-A"); git(at(name), "commit", "-qm", "years of work");
};

test("CHA-27: a project with the same name stays exactly as it is", async () => {
  project("shop");
  const before = fingerprint(work);
  for (const file of ["chasi", INIT]) {
    const r = file === INIT ? await run(work, ["shop", "--yes"], { env, file }) : await init("shop", "--yes");
    expect(r.code).toBe(1);
    expect(r.err).toContain("The folder shop exists already and is not empty, so nothing was changed");
    expect(readable(r)).toBe(true);
  }
  expect(fingerprint(work)).toBe(before);
});

test("CHA-27: a file with that name, and a folder that is not empty, also stay", async () => {
  fs.writeFileSync(at("notes"), "mine");
  fs.writeFileSync(at("other"), "mine");
  const before = fingerprint(work);
  expect((await init("notes", "--yes")).err).toContain("There is a file called notes already");
  expect((await init(".", "--yes")).err).toContain("This folder is not empty (notes, other)");
  expect(fingerprint(work)).toBe(before);
});

test("CHA-28: a name is never run as a command", async () => {
  for (const name of ["x; echo owned > proof.txt; #", "x & echo owned > proof.txt", "$(touch proof.txt)", "`touch proof.txt`", "my app", "../up", "a/b", "MyApp", "", "con", "node_modules", ".hidden"]) {
    const r = await init(name, "--yes");
    expect(r.code, name).toBe(1);
    expect(readable(r), name).toBe(true);
  }
  for (const extra of [["--app-version", "two"], ["--chasi", "4.3.2; echo owned > proof.txt"], ["--chasi", "--upload-pack=x"]]) expect((await init("app", "--yes", ...extra)).code, extra[1]).toBe(1);
  expect(fs.readdirSync(work)).toEqual([]);
  expect(fs.readdirSync(base).sort()).toEqual(["chasi-source", "work"]);
}, 60_000);

test("CHA-28: other text only ends up in package.json", async () => {
  const text = '"; echo owned > proof.txt; # $(touch proof.txt)';
  expect((await init("app", "--yes", "--no-install", "--description", text, "--author", text)).code).toBe(0);
  expect(JSON.parse(read("app", "package.json"))).toMatchObject({ description: text, author: text });
  expect(fs.readdirSync(work)).toEqual(["app"]);
}, 30_000);

test("CHA-29: without git", async () => {
  const r = await run(work, ["init", "app", "--yes"], { env: { ...env, PATH: "", Path: "" } });
  expect(r.code).toBe(1);
  expect(r.err).toContain("Chasi needs git, and it was not found");
  expect(readable(r)).toBe(true);
  expect(fs.readdirSync(work)).toEqual([]);
});

test("CHA-29: the source can't be reached, or stops half way", async () => {
  const source = path.join(base, "chasi-source");
  // the versions can be read, but their files can't
  drop(path.join(source, ".git/objects")); fs.mkdirSync(path.join(source, ".git/objects"));
  const half = await init("app", "--yes");
  drop(source);
  const gone = await init("app", "--yes");
  for (const r of [half, gone]) {
    expect(r.code).toBe(1);
    expect(r.err).toContain("failed ");
    expect(readable(r)).toBe(true);
  }
  expect(fs.readdirSync(work)).toEqual([]);
}, 30_000);

test("CHA-29: a server that never answers", async () => {
  const silent = net.createServer((s) => s.on("error", () => {})).listen(0, "127.0.0.1");
  await new Promise((done) => silent.once("listening", done));
  env = { ...env, GIT_CONFIG_KEY_0: `url.http://127.0.0.1:${(silent.address() as net.AddressInfo).port}/x.insteadOf`, GIT_HTTP_LOW_SPEED_TIME: "2" };
  const r = await init("app", "--yes");
  silent.close();
  expect(r.code).toBe(1);
  expect(r.err).toContain("failed Looking up the version of Chasi");
  expect(readable(r)).toBe(true);
  expect(fs.readdirSync(work)).toEqual([]);
}, 40_000);

test("CHA-29: the packages can't be installed: the project stays, and it says how to go on", async () => {
  drop(path.join(base, "chasi-source"));
  env = { ...fakeChasi(base, { dependencies: { "not-there": "1.0.0" } }), npm_config_registry: "http://127.0.0.1:1/", npm_config_fetch_retries: "0" };
  const r = await init("app", "--yes");
  expect(r.code).toBe(1);
  expect(r.err).toMatch(/failed Installing packages/);
  expect(r.err).toContain("ECONNREFUSED");
  expect(r.err).toContain("cd app && npm install && npm run key");
  expect(r.out).toBe("");
  expect(readable(r)).toBe(true);
  expect(fs.existsSync(at("app", "package.json"))).toBe(true);
}, 60_000);

test("CHA-30, CHA-35: a new project is complete, and has its own git", async () => {
  const r = await init("my-app", "--yes", "--author", "Ann", "--app-version", "0.1.0");
  expect(r.code, r.err).toBe(0);
  expect(JSON.parse(read("my-app", "package.json"))).toEqual({ name: "my-app", version: "0.1.0", chasiVersion: "4.3.2", description: "A Chasi project", type: "module", scripts: { key: "node key.mjs" }, author: "Ann" });
  expect(read("my-app", "version.txt")).toBe("v4.10.0"); // the newest, not a test version and not what is not released
  expect(read("my-app", ".env").replaceAll("\r", "")).toBe("APP_NAME=CHASI\noauthkey=secret-of-this-test\n");
  expect(r.out + r.err).not.toContain("secret-of-this-test");
  expect(r.out).toContain("cd my-app\n  npm run dev");
  expect(git(at("my-app"), "remote")).toBe("");
  expect(git(at("my-app"), "tag")).toBe("");
  expect(() => git(at("my-app"), "log")).toThrow(/does not have any commits/);
  expect(git(at("my-app"), "status", "--short")).not.toMatch(/ \.env$/m);
  expect(fs.readdirSync(work)).toEqual(["my-app"]);
}, 60_000);

test("CHA-39: files that are only about Chasi are left out", async () => {
  for (const extra of [[], ["--chasi", "4.3.2"]]) {
    const name = `app${extra.length}`;
    expect((await init(name, "--yes", "--no-install", ...extra)).code).toBe(0);
    expect(fs.readdirSync(at(name)).sort()).toEqual([".env", ".git", ".gitignore", "LICENSE", "README.md", "key.mjs", "package.json", "template.env", "test", "version.txt"]);
    expect(fs.readdirSync(at(name, "test"), { recursive: true }).map((f) => String(f).replaceAll("\\", "/")).sort()).toEqual([".env.test", "app.test.ts", "tests", "tests/routes.test.ts"]);
  }
}, 60_000);

test("CHA-39: files of the user with the same names stay", async () => {
  fs.mkdirSync(at(".github")); fs.writeFileSync(at(".github", "mine.yml"), "mine");
  const before = fingerprint(work);
  expect((await init(".", "--yes", "--no-install")).code).toBe(1);
  expect(fingerprint(work)).toBe(before);
});

test("CHA-35: another version of Chasi", async () => {
  expect((await init("app", "--yes", "--no-install", "--chasi", "v4.3.2")).out).toContain("npm install\n  npm run key\n  npm run dev");
  expect(read("app", "version.txt")).toBe("v4.3.2");
  for (const wrong of ["9.9.9", "4.3", "main", ""]) {
    const r = await init("other", "--yes", "--chasi", wrong);
    expect([r.code, r.err]).toEqual([1, expect.stringContaining(`There is no version ${wrong} of Chasi. You can choose: `)]);
    expect(r.err).toMatch(/4\.10\.0.*4\.3\.2|4\.3\.2.*4\.10\.0/);
  }
  expect(fs.readdirSync(work)).toEqual(["app"]);
}, 60_000);

test("CHA-34: without a terminal it never waits, and says what is missing", async () => {
  const r = await init();
  expect([r.code, r.out, r.err]).toEqual([1, "", "error: Give the project a name: chasi init my-app --yes\n"]);
  expect((await init("--yes")).code).toBe(1);
  expect((await run(work, ["init"], { env, input: "p1\n\n\n\n\n" })).code).toBe(1);
  expect(fs.readdirSync(work)).toEqual([]);
  expect((await init("app", "--no-install")).code).toBe(0);
}, 30_000);

test("CHA-34: init . in a new repository from GitHub", async () => {
  git(work, "init", "-q"); fs.writeFileSync(at("README.md"), "My shop"); git(work, "add", "-A"); git(work, "commit", "-qm", "Initial commit");
  const r = await init(".", "--yes", "--no-install");
  expect(r.code, r.err).toBe(0);
  expect(read("README.md")).toBe("My shop");
  expect(git(work, "log", "--format=%s")).toBe("Initial commit");
  expect(JSON.parse(read("package.json")).name).toBe("work");
  expect(fs.readdirSync(work).filter((n) => n.startsWith(".chasi"))).toEqual([]);
  expect(r.out).not.toContain("cd ");
}, 30_000);

/** What git would keep after "git add .", and what it says about one file. */
const kept = () => { git(work, "add", "-A"); return git(work, "ls-files").split("\n"); };

test("init . never lets git keep the key for logins, and keeps the lines of the user", async () => {
  for (const [own, after] of [
    ["dist", "dist\n\n# Added by chasi init\nnode_modules\n.env\n.env.*\n!test/.env.test\ncerts\n"],
    ["", "# Added by chasi init\nnode_modules\n.env\n.env.*\n!test/.env.test\ncerts\n"],
    ["# mine\r\nnode_modules\r\n.env\r\n", "# mine\r\nnode_modules\r\n.env\r\n\r\n# Added by chasi init\r\n.env.*\r\n!test/.env.test\r\ncerts\r\n"],
    [".env\n!.env\n", ".env\n!.env\n\n# Added by chasi init\nnode_modules\n.env\n.env.*\n!test/.env.test\ncerts\n"],
    // all there, in another order, and the user wants test/.env.test to be ignored
    ["certs\n.env.*\n.env\nnode_modules", "certs\n.env.*\n.env\nnode_modules"],
  ] as const) {
    drop(work); fs.mkdirSync(work); git(work, "init", "-q"); git(work, "config", "core.autocrlf", "false"); fs.writeFileSync(at(".gitignore"), own);
    const r = await init(".", "--yes");
    expect(r.code, r.err).toBe(0);
    expect(read(".env")).toContain("secret-of-this-test");
    expect(read(".gitignore")).toBe(after);
    expect(kept()).not.toContain(".env");
    expect(kept().includes("test/.env.test")).toBe(own !== after);
    expect(r.err.includes("your .gitignore")).toBe(own !== after);
    expect(r.err).not.toContain("Careful");
  }
}, 120_000);

test("init . says so when git would still keep the key", async () => {
  // Windows PowerShell 5 writes this kind of file with >, and git can't read it
  const own = Buffer.from("\ufeffnode_modules\r\n.env\r\n", "utf16le");
  fs.writeFileSync(at(".gitignore"), own);
  const r = await init(".", "--yes", "--no-install");
  expect(r.code, r.err).toBe(0);
  expect(fs.readFileSync(at(".gitignore")).equals(own)).toBe(true);
  expect(r.err).toContain("Careful: git does not ignore .env");
  expect(readable(r)).toBe(true);
}, 30_000);

test("an empty folder may be used, and a folder inside a repository gets no second one", async () => {
  fs.mkdirSync(at("empty"));
  expect((await init("empty", "--yes", "--no-install")).code).toBe(0);
  expect(fs.existsSync(at("empty", ".git"))).toBe(true);
  git(work, "init", "-q");
  expect((await init("inside", "--yes", "--no-install")).code).toBe(0);
  expect(fs.existsSync(at("inside", ".git"))).toBe(false);
}, 30_000);

test("a download that was left behind by a power cut stays, and the message says what to do", async () => {
  fs.mkdirSync(at(".chasi-abc123"));
  const r = await init(".", "--yes");
  expect([r.code, r.err]).toEqual([1, expect.stringContaining("(.chasi-abc123), so nothing was changed. When no other chasi is running here, delete it and try again")]);
  expect(fs.readdirSync(work)).toEqual([".chasi-abc123"]);
  expect((await init("app", "--yes", "--no-install")).code).toBe(0);
}, 30_000);
