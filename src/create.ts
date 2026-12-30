import fs from "node:fs";
import path from "node:path";
import { classParts } from "./names.js";
import { fail, say } from "./output.js";
import controller from "./templates/controller.js";
import event from "./templates/event.js";
import middleware from "./templates/middleware.js";
import model from "./templates/model.js";
import provider from "./templates/provider.js";

/** What a template gets: the name of the class, the name without its ending, and the way up to src/. */
export type Parts = { name: string; base: string; up: string };
type Spec = { flag: string; about: string; folder: string; ending: RegExp | null; add: string; make: (p: Parts) => string; flat?: boolean };
export type Kind = "controller" | "model" | "middleware" | "provider" | "event";

export const KINDS: Record<Kind, Spec> = {
  controller: { flag: "-c", about: "make a controller", folder: "controllers", ending: /Controller$/, add: "Controller", make: controller },
  model: { flag: "-m", about: "make a model", folder: "models", ending: null, add: "", make: model, flat: true },
  middleware: { flag: "-w", about: "make a middleware", folder: "middlewares", ending: null, add: "", make: middleware },
  provider: { flag: "-p", about: "make a service provider", folder: "services", ending: /(Service)?Provider$/, add: "ServiceProvider", make: provider },
  event: { flag: "-e", about: "make an event", folder: "events", ending: /Event$/, add: "Event", make: event },
};
/** Names that the templates import themselves. */
const TAKEN = ["Model", "Mongoose", "Controller", "Provider", "Event"];

/** The project that this folder belongs to, also when it is one of its subfolders. */
export function projectRoot(from: string): string {
  for (let at = path.resolve(from); ; at = path.dirname(at)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(at, "package.json"), "utf8"));
      if (pkg?.chasiVersion || fs.existsSync(path.join(at, "src/package/framework"))) return at;
    } catch { /* no package.json here, or not one that can be read */ }
    if (path.dirname(at) === at) throw fail("This is not a Chasi project. Go to the folder of your project first, or make one with: chasi init");
  }
}

function plan(root: string, kind: Kind, input: string) {
  const { ending, add, folder, make, flat } = KINDS[kind], { folders, name } = classParts(kind === "middleware" ? input.replace(/\.mw$/i, "") : input);
  if (flat && folders.length) throw fail("Chasi only loads models from src/container/models itself, so a model can't be in a folder of its own");
  const base = ending ? name.replace(ending, "") : name;
  if (!base || (!add && kind !== "middleware" && TAKEN.includes(base))) throw fail(`"${input}" can't be the name of a ${kind}, because Chasi uses it itself`);
  const full = base + add, file = path.join("src/container", folder, ...folders, `${full}${kind === "middleware" ? ".mw" : ""}.ts`);
  return { file, full: path.join(root, file), text: make({ name: full, base, up: "../".repeat(folders.length + 2) }) };
}
/** Also finds user.ts for User.ts: on Windows and macOS these are the same file. */
const existing = (full: string) => {
  try { return fs.readdirSync(path.dirname(full)).find((f) => f.toLowerCase() === path.basename(full).toLowerCase()); } catch { return undefined; }
};

export function create(input: string, options: Partial<Record<Kind, boolean>>) {
  const kinds = (Object.keys(KINDS) as Kind[]).filter((k) => options[k]);
  if (!kinds.length) throw fail(`Choose what to make: ${Object.entries(KINDS).map(([k, { flag }]) => `${flag} (${k})`).join(", ")}`);
  const root = projectRoot(process.cwd()), files = kinds.map((k) => plan(root, k, input));
  // look at all of them first, so that it makes all files or none
  const there = files.flatMap((f) => { const name = existing(f.full); return name ? [path.join(path.dirname(f.file), name)] : []; });
  if (there.length) throw fail(`${there.map(slashes).join(", ")} ${there.length > 1 ? "are" : "is"} there already, so nothing was made`);
  for (const f of files) {
    fs.mkdirSync(path.dirname(f.full), { recursive: true });
    fs.writeFileSync(f.full, f.text, { flag: "wx" });
    say(`created ${slashes(f.file)}`);
  }
}
const slashes = (p: string) => p.replaceAll("\\", "/");
