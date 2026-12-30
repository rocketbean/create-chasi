import fs from "node:fs";
import { Command } from "commander";
import { create, KINDS, type Kind } from "./create.js";
import { init } from "./init-project.js";
import { fail, problem, setQuitting } from "./output.js";

const version: string = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;

function addInit(command: Command): Command {
  return command
    .allowExcessArguments(false) // "init my app" is a mistake, and not a project called "my"
    .description("make a new Chasi project")
    .argument("[name]", 'name of the project and its new folder, or "." for this folder')
    .option("-y, --yes", "ask nothing, and use the defaults")
    .option("--description <text>", "short description")
    .option("--app-version <version>", "version of your project (default: 1.0.0)")
    .option("--author <name>", "author")
    .option("--email <email>", "email of the author")
    .option("--chasi <version>", "version of Chasi to start with (default: the newest)")
    .option("--no-install", "do not install the packages")
    .action(init);
}

function addCreate(command: Command): Command {
  command.allowExcessArguments(false).description("make new files in a Chasi project").argument("<name>", 'name, such as Post or "v1/Post"');
  for (const [kind, { flag, about }] of Object.entries(KINDS)) command.option(`${flag}, --${kind}`, about);
  return command.action((name: string, options: Partial<Record<Kind, boolean>>) => create(name, options));
}

/** Runs the tool. Every failure ends with one line on stderr and a code that is not 0. */
export async function main(args: string[], only?: "init") {
  const program = new Command(only ? "create-chasi-ts" : "chasi").version(version);
  if (only) addInit(program);
  else {
    program.description("Makes Chasi projects, and new files in them");
    addInit(program.command("init"));
    addCreate(program.command("create"));
  }
  // a pipe that closes early, such as "chasi --help | head -1", is not a mistake
  process.stdout.on("error", (e: NodeJS.ErrnoException) => { if (e.code !== "EPIPE") throw e; });
  setQuitting();
  try {
    await program.parseAsync(args, { from: "user" });
  } catch (e) {
    problem(e);
    process.exitCode = fail.codeOf(e);
  }
}
