#!/usr/bin/env node
/**
 * Architecture fitness functions for architecture-lab-3.
 *
 * Rules enforced:
 *  1. No module imports from another module's `internal` subfolder.
 *  2. Orders and Checkout do not write to Inventory storage directly.
 *  3. No dependency cycles among local imports.
 *
 * Exit code 0 → all rules pass.
 * Exit code 1 → at least one violation found (details printed to stdout).
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, dirname } from "node:path";

const SRC_DIR = new URL("../src", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");

// ── helpers ──────────────────────────────────────────────────────────────────

function walkTs(dir) {
  const entries = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) entries.push(...walkTs(full));
    else if (full.endsWith(".ts")) entries.push(full);
  }
  return entries;
}

function importsOf(filePath) {
  const src = readFileSync(filePath, "utf8");
  const re = /from\s+["']([^"']+)["']/g;
  const imports = [];
  let m;
  while ((m = re.exec(src)) !== null) imports.push(m[1]);
  return imports;
}

/** Resolve a relative import specifier to an absolute path (best-effort, .ts). */
function resolve(from, specifier) {
  if (!specifier.startsWith(".")) return null; // external package
  const base = dirname(from);
  let p = join(base, specifier);
  if (!p.endsWith(".ts")) p += ".ts";
  return p;
}

// ── violations collector ─────────────────────────────────────────────────────

const violations = [];

const allFiles = walkTs(SRC_DIR);

for (const file of allFiles) {
  const rel = relative(SRC_DIR, file).replaceAll("\\", "/");
  const imports = importsOf(file);

  for (const imp of imports) {
    // Rule 1: No cross-module internal imports
    // An import is "cross-module internal" if it resolves to another module's /internal/ subfolder.
    if (imp.includes("/internal/")) {
      // Determine the importing module (top-level folder under src/)
      const importingModule = rel.split("/")[0];
      // Determine the owning module of the internal path
      const internalMatch = imp.match(/\.\.\/([^/]+)\/internal\//);
      if (internalMatch) {
        const owningModule = internalMatch[1];
        if (importingModule !== owningModule) {
          violations.push(
            `[Rule 1] Cross-module internal import:\n  ${rel} imports "${imp}" (internal of "${owningModule}")`,
          );
        }
      }
    }

    // Rule 2: Orders and Checkout must not directly write to database.stock
    if (
      (rel.startsWith("orders/") || rel.startsWith("checkout/")) &&
      imp.includes("../database")
    ) {
      const src = readFileSync(file, "utf8");
      // Look for database.stock.set( pattern
      if (/database\.stock\.set\s*\(/.test(src)) {
        violations.push(
          `[Rule 2] Inventory boundary violation:\n  ${rel} writes to database.stock directly`,
        );
      }
    }
  }
}

// Rule 3: Dependency cycle detection (DFS)
{
  // Build adjacency map: file → [resolved local imports]
  const graph = new Map();
  for (const file of allFiles) {
    const imports = importsOf(file)
      .map((imp) => resolve(file, imp))
      .filter((p) => p !== null);
    graph.set(file, imports);
  }

  const visited = new Set();
  const inStack = new Set();

  function dfs(node, path) {
    if (inStack.has(node)) {
      const cycle = path.slice(path.indexOf(node)).map((p) => relative(SRC_DIR, p).replaceAll("\\", "/"));
      violations.push(`[Rule 3] Dependency cycle detected:\n  ${cycle.join(" → ")}`);
      return;
    }
    if (visited.has(node)) return;
    visited.add(node);
    inStack.add(node);
    for (const dep of graph.get(node) ?? []) {
      if (graph.has(dep)) dfs(dep, [...path, node]);
    }
    inStack.delete(node);
  }

  for (const file of allFiles) dfs(file, []);
}

// ── report ───────────────────────────────────────────────────────────────────

if (violations.length === 0) {
  console.log("✅  Architecture check passed — no violations found.");
  process.exit(0);
} else {
  console.error(`❌  Architecture check FAILED — ${violations.length} violation(s):\n`);
  for (const v of violations) console.error(v + "\n");
  process.exit(1);
}
