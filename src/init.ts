#!/usr/bin/env node
import { main } from "./cli.js";

// "npm init @rocketbean/chasi-ts my-app" is the same as "chasi init my-app"
await main(process.argv.slice(2), "init");
