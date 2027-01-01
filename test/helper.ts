import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const CHASI = path.join(ROOT, "dist/chasi.js"), INIT = path.join(ROOT, "dist/init.js");
export const temp = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "chasi-cli-")));
export const drop = (folder: string) => fs.rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });

export function git(cwd: string, ...args: string[]): string {
  const r = spawnSync("git", ["-c", "user.name=Ann", "-c", "user.email=ann@example.com", "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8" });
  if (r.status) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
}

/** Every file with its content, .git included, so that a test sees any change and not only a missing file. */
export function fingerprint(folder: string): string {
  const hash = createHash("sha256");
  for (const name of (fs.readdirSync(folder, { recursive: true, encoding: "utf8" })).sort()) {
    const full = path.join(folder, name);
    hash.update(`${name}\0`);
    if (fs.statSync(full).isFile()) hash.update(fs.readFileSync(full));
  }
  return hash.digest("hex");
}

/** A small stand-in for the repository of Chasi, so that these tests need no internet. Git is told to go there. */
export function fakeChasi(folder: string, more: object = {}) {
  const repo = path.join(folder, "chasi-source");
  for (const f of ["test/framework", "test/tests", ".github"]) fs.mkdirSync(path.join(repo, f), { recursive: true });
  const write = (name: string, text: string) => fs.writeFileSync(path.join(repo, name), text);
  write("package.json", JSON.stringify({ name: "chasi-ts", version: "4.3.2", chasiVersion: "4.3.2", description: "", type: "module", scripts: { key: "node key.mjs" }, author: "the author of Chasi", email: "chasi@example.com", repository: { url: "chasi" }, ...more }));
  write("key.mjs", 'import fs from "node:fs"; fs.appendFileSync(".env", "oauthkey=secret-of-this-test\\n"); console.log("secret-of-this-test");');
  write("template.env", "APP_NAME=CHASI\n");
  write("README.md", "Chasi\n");
  write(".gitignore", "node_modules\n.env\n.env.*\n!test/.env.test\n\n# a note of Chasi\ncerts\n");
  git(repo, "init", "-q", "-b", "main");
  for (const f of ["test/app.test.ts", "test/tests/routes.test.ts", "test/.env.test", ".github/bug_report.md", "CHANGELOG.md", "LICENSE"]) write(f, f);
  const version = (name: string) => { write("version.txt", name); git(repo, "add", "-A"); git(repo, "commit", "-qm", name); };
  // like the real one, the oldest version has no folder for its own tests yet
  for (const v of ["v4.3.2", "v4.10.0", "v5.0.0-beta.1"]) { version(v); git(repo, "tag", v); write("test/framework/start.test.ts", "about Chasi"); }
  version("not released yet");
  return { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: `url.file://${path.sep === "\\" ? "/" : ""}${repo.replaceAll("\\", "/")}.insteadOf`, GIT_CONFIG_VALUE_0: "https://github.com/rocketbean/chasi-ts.git" };
}

export type Result = { code: number | null; out: string; err: string };
export function run(cwd: string, args: string[], { env = {}, file = CHASI, input }: { env?: Record<string, string>; file?: string; input?: string } = {}): Promise<Result> {
  return new Promise((done) => {
    const p = spawn(process.execPath, [file, ...args], { cwd, env: { ...process.env, ...env } });
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.stdin.on("error", () => {});
    p.stdin.end(input ?? "");
    p.on("close", (code) => done({ code, out, err }));
  });
}
/** One line for the user, and never the inside of the tool. */
export const readable = (r: Result) => !/\n\s+at |node:internal|\x1b/.test(r.out + r.err);
