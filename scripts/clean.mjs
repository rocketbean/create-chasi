import fs from "node:fs";
// so that a file that was removed from src does not stay in the package
fs.rmSync(new URL("../dist", import.meta.url), { recursive: true, force: true });
