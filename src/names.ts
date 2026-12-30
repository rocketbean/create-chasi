import path from "node:path";
import { fail } from "./output.js";

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i; // Windows has devices with these names
/** What is wrong with a name for a project, or null. The rules of npm, and it has to be one folder. */
export function projectProblem(name: string): string | null {
  if (!name) return "A project needs a name";
  if (name.length > 214) return "This name is too long";
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(name) || name.endsWith(".")) return `"${name}" can't be the name of a project. Use small letters, digits, - and _, such as my-app`;
  if (RESERVED.test(name) || ["node_modules", "favicon.ico"].includes(name)) return `"${name}" is a reserved name`;
  return null;
}
/** The name of a folder, as far as it can be the name of a project. */
export const nameOfFolder = (folder: string) => path.basename(folder).toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");

export function versionProblem(version: string): string | null {
  return /^\d{1,9}\.\d{1,9}\.\d{1,9}(-[0-9A-Za-z.-]+)?$/.test(version) ? null : `"${version}" is not a version. Use one like 1.0.0`;
}

/** Cuts "v1/user-profile" into the folders and the name for a class: ["v1"] and "UserProfile". */
export function classParts(input: string): { folders: string[]; name: string } {
  const parts = input.trim().split(/[\\/]/), last = parts.pop()!;
  if (parts.some((p) => !/^[A-Za-z0-9_][A-Za-z0-9_-]*$/.test(p) || RESERVED.test(p))) throw fail(`"${input}" can't be used: the file has to stay in the project. Use a name like Post or v1/Post`);
  const name = /^[A-Za-z0-9_ -]+$/.test(last) ? last.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1)).join("") : "";
  if (!/^[A-Za-z]/.test(name) || RESERVED.test(name)) throw fail(`"${input}" can't be the name of a class. Start with a letter, and use letters and digits, such as BlogPost`);
  return { folders: parts, name };
}
