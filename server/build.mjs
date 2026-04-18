#!/usr/bin/env node
/**
 * build.mjs — Bundles all TypeScript server files into a single
 * Nakama-compatible JavaScript file using esbuild.
 *
 * Usage:
 *   node build.mjs            # one-shot build
 *   node build.mjs --watch    # watch mode
 */

import esbuild from "esbuild";
import { mkdirSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const watch = process.argv.includes("--watch");

mkdirSync(resolve(__dirname, "build"), { recursive: true });

const ctx = await esbuild.context({
  entryPoints: [resolve(__dirname, "src/main.ts")],
  bundle: true,
  platform: "node",
  target: "es2020",
  outfile: resolve(__dirname, "build/index.js"),
  // Nakama runtime types are injected by the server — don't bundle them
  external: [],
  // Nakama expects a single self-executing file; no ES module syntax
  format: "iife",
  globalName: "GoNakamaRuntime",
  sourcemap: false,
  treeShaking: true,
  logLevel: "info",
});

if (watch) {
  await ctx.watch();
  console.log("Watching for changes...");
} else {
  await ctx.rebuild();
  await ctx.dispose();
  console.log("Build complete → server/build/index.js");
}
