#!/usr/bin/env node
/**
 * Публікація проєкту на GitHub «по лабах»: кожна лаба — окрема гілка з власним комітом.
 * Потім у браузері для кожної гілки відкриваєте Pull Request і натискаєте Merge.
 *
 * Використання (запускати з папки-клону ПОРОЖНЬОГО репозиторію на GitHub):
 *   node <шлях-до-проєкту>/scripts/publish-by-labs.js <шлях-до-проєкту> --phase=1
 *   ... змерджити PR-и етапу 1 на GitHub ...
 *   node <шлях-до-проєкту>/scripts/publish-by-labs.js <шлях-до-проєкту> --phase=2
 */
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const LABS = [
  { phase: 1, branch: "lab1-4-5-backend-client", msg: "Lab 1, 4, 5: backend, client, CRUD, resilience",
    paths: ["package.json", "package-lock.json", "eslint.config.js", "src", "public", "test", "data/.gitkeep"] },
  { phase: 1, branch: "lab2-docs", msg: "Lab 2: business document, architecture diagram, roadmap",
    paths: ["docs/business_doc.md", "docs/roadmap.md", "docs/architecture.md", "docs/architecture_diagram.png",
      "docs/diagrams/architecture.dot", "docs/diagrams/architecture.png"] },
  { phase: 1, branch: "lab3-ddd", msg: "Lab 3: domain model, glossary, context map",
    paths: ["docs/domain", "docs/diagrams/context_map.dot", "docs/diagrams/context_map.png"] },
  { phase: 1, branch: "lab4-api-adr", msg: "Lab 4: OpenAPI contract and ADRs",
    paths: ["docs/api", "docs/adr"] },
  { phase: 1, branch: "lab6-docker", msg: "Lab 6: Dockerfile and .dockerignore",
    paths: ["Dockerfile", ".dockerignore"] },
  { phase: 2, branch: "lab7-ci", msg: "Lab 7: GitHub Actions CI/CD (lint, test, GHCR delivery)",
    paths: [".github"] },
  { phase: 2, branch: "lab9-k8s-scheme", msg: "Lab 9: Kubernetes theoretical scheme",
    paths: ["docs/k8s", "docs/diagrams/k8s.dot", "docs/diagrams/k8s.png"] },
  { phase: 2, branch: "bonus-k8s-manifests", msg: "Bonus: Kubernetes manifests for CampusTasks",
    paths: ["k8s"] },
  { phase: 2, branch: "docs-readme", msg: "README, lab index, screenshots folder, publish script",
    paths: ["README.md", "docs/labs", "docs/screenshots", "scripts"] },
];
const INITIAL = [".gitignore"];
const IGNORE_DIRS = new Set(["node_modules", "coverage", ".git"]);

const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
const gitShow = (...args) => execFileSync("git", args, { stdio: "inherit" });
const die = (m) => { console.error("\n✖ " + m); process.exit(1); };

const srcArg = process.argv[2];
const phaseArg = (process.argv.find((a) => a.startsWith("--phase=")) || "--phase=1").split("=")[1];
const phase = Number(phaseArg);
if (!srcArg || ![1, 2].includes(phase)) die("Використання: node scripts/publish-by-labs.js <папка-проєкту> --phase=1|2");
const SRC = path.resolve(srcArg);
const DST = process.cwd();
if (!fs.existsSync(path.join(SRC, "package.json"))) die(`У ${SRC} немає package.json — вкажіть папку проєкту.`);
if (path.resolve(SRC) === path.resolve(DST)) die("Запускайте з папки-КЛОНУ репозиторію, а не з папки проєкту (це дві різні папки).");
try { git("rev-parse", "--is-inside-work-tree"); } catch { die("Поточна папка не є git-репозиторієм. Спершу: git clone <url-вашого-порожнього-репо>"); }
let origin; try { origin = git("remote", "get-url", "origin"); } catch { die("Немає remote origin. Виконайте git clone <url> або git remote add origin <url>"); }
if (!execFileSync("git", ["config", "user.name"], { encoding: "utf8" }).trim()) die("Не налаштовано git config user.name / user.email.");

// 1) Перевірка, що кожен файл проєкту потрапить у якусь лабу
function walk(dir, rel = "") {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (IGNORE_DIRS.has(e.name)) return [];
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) return walk(path.join(dir, e.name), r);
    if (/\.db(-wal|-shm)?$/.test(e.name)) return [];
    return [r];
  });
}
const all = [...INITIAL, ...LABS.flatMap((l) => l.paths)];
const uncovered = walk(SRC).filter((f) => !all.some((p) => f === p || f.startsWith(p + "/")));
if (uncovered.length) die("Ці файли не входять до жодної лаби (додайте у LABS або видаліть):\n  " + uncovered.join("\n  "));

const copy = (rel) => {
  const from = path.join(SRC, rel);
  if (!fs.existsSync(from)) return false;
  const to = path.join(DST, rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true, force: true });
  return true;
};

// 2) Початкова структура (лаба 1, п. 5a) — один раз
let hasCommits = true;
try { git("rev-parse", "HEAD"); } catch { hasCommits = false; }
if (!hasCommits) {
  console.log("→ Початкова структура проєкту (main)");
  INITIAL.forEach(copy);
  fs.writeFileSync(path.join(DST, "README.md"), "# CampusTasks\n\nТрекер завдань для студентів і викладачів.\n");
  git("add", "--", ...INITIAL, "README.md");
  git("commit", "-m", "Initial project structure");
  git("branch", "-M", "main");
  git("push", "-u", "origin", "main");
} else {
  git("checkout", "main");
  if (phase === 2) gitShow("pull", "origin", "main");
}

// 3) Гілка на кожну лабу
const pushed = [];
for (const lab of LABS.filter((l) => l.phase === phase)) {
  console.log(`\n→ ${lab.branch}`);
  git("checkout", "main");
  git("checkout", "-B", lab.branch);
  const present = lab.paths.filter(copy);
  git("add", "--", ...present);
  if (!git("status", "--porcelain")) { console.log("  (нічого змінювати, пропускаю)"); continue; }
  git("commit", "-m", lab.msg);
  git("push", "-u", "origin", lab.branch, "--force-with-lease");
  pushed.push(lab.branch);
}
git("checkout", "main");

// 4) Підсумок
const base = origin.replace(/\.git$/, "").replace(/^git@github\.com:/, "https://github.com/");
console.log(`\n✔ Готово (етап ${phase}). Тепер у браузері відкрийте Pull Request для кожної гілки та натисніть Merge:\n`);
pushed.forEach((b) => console.log(`  ${base}/compare/main...${b}?expand=1`));
console.log(phase === 1
  ? "\nПісля мерджу ВСІХ цих PR виконайте етап 2 (--phase=2)."
  : "\nПісля мерджу виконайте: git pull origin main");
