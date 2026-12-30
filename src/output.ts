/** A mistake that the user can understand and solve. Anything else is a bug of this tool. */
export class Fail extends Error {
  constructor(message: string, readonly code = 1) { super(message); }
}
export const fail = Object.assign((message: string, code = 1) => new Fail(message, code), { codeOf: (e: unknown) => (e instanceof Fail ? e.code : 1) });

const colours = { red: 31, green: 32, yellow: 33, magenta: 35, gray: 90 };
/** Colours only for a person at a terminal, and never with NO_COLOR (https://no-color.org). */
export function paint(colour: keyof typeof colours, text: string, stream: NodeJS.WriteStream = process.stderr) {
  return stream.isTTY && !process.env.NO_COLOR && process.env.TERM !== "dumb" ? `\x1b[${colours[colour]}m${text}\x1b[0m` : text;
}

/** The result, which other programs may read. */
export const say = (text: string) => void process.stdout.write(`${text}\n`);
/** What goes on meanwhile. */
export const note = (text: string) => void process.stderr.write(`${text}\n`);
export function problem(e: unknown) {
  note(`${paint("red", "error:")} ${e instanceof Error ? e.message : String(e)}`);
}

/** Shows a step while it runs. It is only "done" when the work did not fail. */
export async function step<T>(title: string, work: () => Promise<T>): Promise<T> {
  const live = process.stderr.isTTY && process.env.TERM !== "dumb", signs = ["|", "/", "-", "\\"];
  let i = 0;
  const draw = () => process.stderr.write(`\r\x1b[2K${signs[i++ % 4]} ${title}`);
  const timer = live ? setInterval(draw, 100) : null;
  const end = (line: string) => { if (timer) { clearInterval(timer); process.stderr.write("\r\x1b[2K"); } note(line); };
  try {
    const result = await work();
    end(`${paint("green", "done")} ${title}`);
    return result;
  } catch (e) {
    end(`${paint("red", "failed")} ${title}`);
    throw e;
  }
}

// ---- Ctrl+C

const undo = new Set<() => void>();
/** Something to clean up when the user stops the tool half way. Gives a function that takes it back. */
export function onQuit(clean: () => void) {
  undo.add(clean);
  return () => void undo.delete(clean);
}
export function quit(code: number): never {
  for (const clean of [...undo].reverse()) try { clean(); } catch { /* the rest still has to be cleaned */ }
  process.exit(code);
}
export function setQuitting() {
  process.once("SIGINT", () => quit(130));
  process.once("SIGTERM", () => quit(143));
}
