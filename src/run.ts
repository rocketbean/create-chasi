import { spawn } from "node:child_process";
import { fail, onQuit } from "./output.js";

/** The lines with the reason: npm says it first, and git last. */
function reason(text: string) {
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim()), errors = lines.filter((l) => /^npm (error|ERR!) \S/.test(l)).map((l) => l.replace(/^npm (error|ERR!) /, ""));
  return (errors.length ? errors.slice(0, 5) : lines.slice(-6)).map((l) => `  ${l}`).join("\n");
}

/** git waits forever for a server that says nothing, so it stops after half a minute of silence. npm has limits of its own. No password is asked for, because nobody would see the question. */
const PATIENCE = { GIT_HTTP_LOW_SPEED_LIMIT: "1", GIT_HTTP_LOW_SPEED_TIME: "30" };

function start(file: string, args: string[], cwd: string, shell: boolean): Promise<string> {
  return new Promise((done, stop) => {
    const p = spawn(file, args, { cwd, shell, env: { ...PATIENCE, ...process.env, GIT_TERMINAL_PROMPT: "0" }, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    const ended = onQuit(() => p.kill());
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("error", (e: NodeJS.ErrnoException) => { ended(); stop(e.code === "ENOENT" ? fail(`${file} was not found on this computer`) : e); });
    p.on("close", (code, signal) => { ended(); code === 0 ? done(out) : stop(fail(`${[file, ...args].slice(0, 2).join(" ")} ended with ${signal ?? `code ${code}`}\n${reason(err || out) || "  It gave no reason."}`)); });
  });
}

/** Runs git with a list of arguments. No shell reads them, so a name can never become a command. */
export const git = (args: string[], cwd: string) => start("git", args, cwd, false);
/** Windows only starts npm through its shell. That is safe with fixed words, so this takes no text of the user. */
export const npm = (words: "install" | "run key", cwd: string) =>
  process.platform === "win32" ? start(`npm ${words}`, [], cwd, true) : start("npm", words.split(" "), cwd, false);
