import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { nameOfFolder, projectProblem, versionProblem } from "./names.js";
import { fail, note, onQuit, paint, quit, say, step } from "./output.js";
import { git, npm } from "./run.js";

const SOURCE = "https://github.com/rocketbean/chasi-ts.git";
/** What a new repository from GitHub starts with. "chasi init ." keeps these, and only adds lines to .gitignore. */
const KEEPS = [".git", ".gitignore", "readme.md", "license"];

/** These are only about Chasi itself, and say nothing about a new project. Older versions do not have all of them. */
const ONLY_CHASI = ["test/framework", "CHANGELOG.md", ".github"];

type Options = { yes?: boolean; description?: string; appVersion?: string; author?: string; email?: string; chasi?: string; install: boolean };
type Answers = { name: string; description: string; version: string; author: string; email: string };

/** Makes a project next to its place first, and moves it there when it is complete. A folder with work in it is never touched. */
export async function init(given: string | undefined, options: Options) {
  const cwd = process.cwd(), here = given === ".";
  if (options.appVersion !== undefined) check(versionProblem(options.appVersion));
  const wanted = options.chasi?.replace(/^v/, "");
  if (given !== undefined && !here) check(projectProblem(given) ?? placeProblem(path.join(cwd, given), false));
  if (here) check(placeProblem(cwd, true));

  const answers = await ask(given, options, cwd), target = here ? cwd : path.join(cwd, answers.name);
  await git(["--version"], cwd).catch(() => { throw fail("Chasi needs git, and it was not found. Install it from https://git-scm.com, open a new terminal and try again"); });
  const tag = await step("Looking up the version of Chasi", () => findTag(cwd, wanted));

  const temp = fs.mkdtempSync(path.join(cwd, ".chasi-")), away = () => fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }), done = onQuit(away);
  try {
    const made = path.join(temp, "project");
    await step(`Downloading Chasi ${tag}`, () => git(["-c", "advice.detachedHead=false", "clone", "--quiet", "--depth", "1", "--branch", tag, SOURCE, made], cwd));
    // the history of Chasi, that was cloned a moment ago
    fs.rmSync(path.join(made, ".git"), { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    prepare(made, answers);
    check(placeProblem(target, here, path.basename(temp))); // it can have changed while the user was typing
    const ignore = path.join(made, ".gitignore"), wanted = fs.existsSync(ignore) ? fs.readFileSync(ignore, "utf8") : "";
    await move(made, target);
    const added = addIgnores(path.join(target, ".gitignore"), wanted);
    if (added) note(`${paint("green", "done")} Adding ${added} ${added === 1 ? "line" : "lines"} to your .gitignore, so that git leaves out passwords and packages`);
  } finally {
    away();
    done();
  }

  // from here on the project is complete, so it stays when something fails
  const enter = here ? "" : `cd ${answers.name} && `, hasKey = JSON.parse(fs.readFileSync(path.join(target, "package.json"), "utf8")).scripts?.key !== undefined;
  const inGit = await git(["rev-parse", "--is-inside-work-tree"], target).then(() => true, () => false);
  if (!inGit) await step("Starting a git repository", () => git(["init", "--quiet"], target));
  // .env gets the key for logins, so ask git itself
  if (fs.existsSync(path.join(target, ".env")) && !(await git(["check-ignore", "--quiet", "--no-index", ".env"], target).then(() => true, () => false))) note(paint("yellow", "Careful: git does not ignore .env, and that file holds the key for logins. Add .env to .gitignore before you commit"));
  if (options.install) {
    const rest = (e: unknown, commands: string) => { throw fail(`${(e as Error).message}\nThe project is in ${target}, but it is not finished. When this is solved, run: ${enter}${commands}`); };
    await step("Installing packages, this can take a minute", () => npm("install", target)).catch((e) => rest(e, `npm install${hasKey ? " && npm run key" : ""}`));
    if (hasKey) await step("Making the key for logins", () => npm("run key", target)).catch((e) => rest(e, "npm run key"));
  }

  say(`${paint("green", "Your project is ready", process.stdout)}: ${target} (Chasi ${tag})\n\nNext:`);
  for (const line of [here ? "" : `cd ${answers.name}`, options.install ? "" : "npm install", options.install || !hasKey ? "" : "npm run key", "npm run dev"]) if (line) say(`  ${line}`);
}

function check(problem: string | null) {
  if (problem) throw fail(problem);
}

/** Why a project can't go into this folder, or null. */
function placeProblem(folder: string, here: boolean, temp?: string): string | null {
  let names: string[];
  try { names = fs.readdirSync(folder); } catch (e) {
    const { code } = e as NodeJS.ErrnoException;
    return code === "ENOENT" ? null : code === "ENOTDIR" ? `There is a file called ${path.basename(folder)} already. Use another name` : (e as Error).message;
  }
  const work = names.filter((n) => n !== temp && !(here && KEEPS.includes(n.toLowerCase())));
  if (!work.length) return null;
  // after a power cut. It could also belong to another run that is still busy, so only the user can know
  if (work.every((n) => n.startsWith(".chasi-"))) return `This folder has a download that did not finish (${work.join(", ")}), so nothing was changed. When no other chasi is running here, delete it and try again`;
  return here ? `This folder is not empty (${work.slice(0, 3).join(", ")}${work.length > 3 ? ", ..." : ""}), so nothing was changed. Use an empty folder, or give a name to make a new one` : `The folder ${path.basename(folder)} exists already and is not empty, so nothing was changed. Use another name`;
}

async function ask(given: string | undefined, options: Options, cwd: string): Promise<Answers> {
  const folder = given === "." ? nameOfFolder(cwd) : null, known = folder && !projectProblem(folder) ? folder : given === "." ? undefined : given;
  const answers = { name: known ?? "", description: options.description ?? "A Chasi project", version: options.appVersion ?? "1.0.0", author: options.author ?? "", email: options.email ?? "" };
  if (options.yes || !process.stdin.isTTY) {
    if (!known) throw fail(given === "." ? "The name of this folder can't be the name of a project. Rename it first" : "Give the project a name: chasi init my-app --yes");
    return answers;
  }
  // stderr, so that the questions are also there when stdout goes to a file
  const lines = readline.createInterface({ input: process.stdin, output: process.stderr });
  let ended = () => {};
  const closed = new Promise<never>((_, stop) => { ended = () => { note(""); stop(fail("Stopped, nothing was made")); }; });
  closed.catch(() => {});
  lines.on("SIGINT", () => { note(""); quit(130); });
  lines.on("close", ended);
  const question = async (text: string, standard: string, problem: (answer: string) => string | null = () => null): Promise<string> => {
    for (;;) {
      const typed = new Promise<string>((done) => lines.question(`${paint("magenta", text)}${standard ? ` (${standard})` : ""}: `, done));
      const answer = (await Promise.race([typed, closed])).trim() || standard, wrong = problem(answer);
      if (!wrong) return answer;
      note(paint("yellow", wrong));
    }
  };
  try {
    if (!known) answers.name = await question("Name of the project", "", (n) => projectProblem(n) ?? (given === "." ? null : placeProblem(path.join(cwd, n), false)));
    if (options.description === undefined) answers.description = await question("Short description", answers.description);
    if (options.appVersion === undefined) answers.version = await question("Version", answers.version, versionProblem);
    if (options.author === undefined) answers.author = await question("Author", "");
    if (options.email === undefined) answers.email = await question("Email", "");
  } finally {
    lines.off("close", ended);
    lines.close();
  }
  return answers;
}

/** The newest version that is not a test version, or the one that was asked for. */
async function findTag(cwd: string, wanted?: string): Promise<string> {
  // what the user typed is only compared with this list, so git never gets it
  const list = await git(["ls-remote", "--tags", "--refs", SOURCE], cwd), tags = [...list.matchAll(/refs\/tags\/(v?(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.-]+)?)$/gm)].map((m) => ({ tag: m[1]!, n: [m[2], m[3], m[4]].map(Number), test: !!m[5] }));
  const newest = tags.filter((t) => !t.test).sort((a, b) => b.n[0]! - a.n[0]! || b.n[1]! - a.n[1]! || b.n[2]! - a.n[2]!)[0]?.tag;
  const found = wanted !== undefined ? tags.find((t) => t.tag.replace(/^v/, "") === wanted)?.tag : newest;
  if (!found) throw fail(wanted !== undefined ? `There is no version ${wanted} of Chasi. You can choose: ${tags.map((t) => t.tag.replace(/^v/, "")).join(", ")}` : "No version of Chasi was found");
  return found;
}

/** Turns the copy of Chasi into the project of the user. */
function prepare(folder: string, { name, description, version, author, email }: Answers) {
  for (const name of ONLY_CHASI) fs.rmSync(path.join(folder, name), { recursive: true, force: true });
  const file = path.join(folder, "package.json"), pkg = JSON.parse(fs.readFileSync(file, "utf8"));
  Object.assign(pkg, { name, version, description, author, email });
  // these are about Chasi and not about this project
  for (const key of ["repository", "bugs", "homepage", ...(author ? [] : ["author"]), ...(email ? [] : ["email"])]) delete pkg[key];
  fs.writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
  const [template, env] = [path.join(folder, "template.env"), path.join(folder, ".env")];
  if (fs.existsSync(template) && !fs.existsSync(env)) fs.copyFileSync(template, env);
}

/** Moves the project to its place. Files that are there already stay as they are. */
async function move(from: string, to: string) {
  if (!fs.existsSync(to)) return rename(from, to);
  const there = new Set(fs.readdirSync(to).map((n) => n.toLowerCase()));
  for (const name of fs.readdirSync(from)) if (!there.has(name.toLowerCase())) await rename(path.join(from, name), path.join(to, name));
}
/** Adds what Chasi wants git to leave out below the lines of the user, and says how many lines. */
function addIgnores(file: string, wanted: string): number {
  // not through a link, because that file is somewhere else
  if (!fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) return 0;
  const own = fs.readFileSync(file, "utf8"), lines = (text: string) => text.replace(/^\ufeff/, "").split("\n").map((l) => l.trimEnd());
  if (own.includes("\0")) return 0; // UTF-16, which git can't read either
  const has = lines(own), missing: string[] = [];
  let took = false;
  for (const line of lines(wanted)) {
    if (!line || line.startsWith("#")) continue;
    // "!name" is an exception to the line before it, so it only comes along with that one
    if (!line.startsWith("!")) took = !has.includes(line) || has.lastIndexOf(`!${line}`) > has.lastIndexOf(line);
    if (took && !missing.includes(line)) missing.push(line);
  }
  if (!missing.length) return 0;
  const end = own.includes("\r\n") ? "\r\n" : "\n";
  fs.appendFileSync(file, `${!own ? "" : own.endsWith("\n") ? end : end + end}${["# Added by chasi init", ...missing].join(end)}${end}`);
  return missing.length;
}
/** On Windows, a virus scanner can hold new files for a moment. */
async function rename(from: string, to: string) {
  for (let left = 10; ; left--) {
    try { return fs.renameSync(from, to); } catch (e) {
      if (!left || !["EPERM", "EACCES", "EBUSY"].includes((e as NodeJS.ErrnoException).code ?? "")) throw e;
      await new Promise((done) => setTimeout(done, 200));
    }
  }
}
