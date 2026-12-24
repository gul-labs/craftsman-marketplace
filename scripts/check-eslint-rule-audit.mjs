#!/usr/bin/env node
// Regression checks for craft-lint's user-facing helper. No dependencies.

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const helper = join(ROOT, "scripts", "eslint-rule-audit.mjs");
const testRoot = mkdtempSync(join(tmpdir(), "craftsman-lint-audit-"));
let failures = 0;

function check(condition, message) {
  if (condition) console.log(`OK: ${message}`);
  else {
    console.error(`FAIL: ${message}`);
    failures++;
  }
}

try {
  const help = spawnSync(process.execPath, [helper, "--help"], { encoding: "utf8" });
  check(help.status === 0, "--help exits successfully");
  check(help.stdout.includes("Usage: node eslint-rule-audit.mjs"), "--help prints usage");
  check(!existsSync(join(ROOT, "--help")), "--help does not create a workspace in the current directory");

  const missingRoot = join(testRoot, "does-not-exist");
  const invalid = spawnSync(process.execPath, [helper, missingRoot], { encoding: "utf8" });
  check(invalid.status === 2, "a missing root exits with a usage error");
  check(invalid.stderr.includes("repository root does not exist"), "a missing root explains the failure");
  check(!existsSync(missingRoot), "a missing root is never created");

  // A checkout whose own path holds a skipped folder name and a config-file word. No ESLint is
  // installed, so the helper stops at "no-eslint-bin" but still records the file it chose.
  const repo = join(testRoot, "dist", "eslint-prettier-demo");
  for (const rel of ["package.json", "root-script.js", "src/app.ts", "src/eslint.config.js", "dist/built.js"]) {
    mkdirSync(dirname(join(repo, rel)), { recursive: true });
    writeFileSync(join(repo, rel), rel === "package.json" ? '{"scripts":{"lint":"eslint ."}}' : "");
  }
  const run = spawnSync(process.execPath, [helper, repo], { encoding: "utf8" });
  check(run.status === 0, "a repository under a folder named like a skipped one is audited");
  const resultsFile = join(repo, ".craftsman", "lint-audit", "resolved-print-config-results.json");
  const results = existsSync(resultsFile) ? JSON.parse(readFileSync(resultsFile, "utf8")) : [];
  check(results.length === 1, "the package is found and its build output is not");
  check(
    results[0]?.representative === join("src", "app.ts"),
    "the representative file is judged by its path inside the repository and its file name",
  );

  // A stand-in ESLint: it prints a config for every file except .astro, which it treats as ESLint
  // treats a file it does not lint. One package per extension, so each must be picked to lint.
  const mixed = join(testRoot, "extensions");
  const extensions = ["mts", "cts", "vue", "svelte", "astro"];
  const files = {
    "package.json": "{}",
    "node_modules/eslint/package.json": '{"version":"9.0.0","bin":{"eslint":"cli.js"}}',
    "node_modules/eslint/cli.js":
      'console.log(process.argv[3].endsWith(".astro") ? "undefined" : JSON.stringify({ rules: {} }));',
  };
  for (const extension of extensions) {
    files[`${extension}/package.json`] = "{}";
    // Declaration files sort first and must be passed over.
    files[`${extension}/src/a.d.mts`] = "";
    files[`${extension}/src/b.d.cts`] = "";
    files[`${extension}/src/page.${extension}`] = "";
  }
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(dirname(join(mixed, rel)), { recursive: true });
    writeFileSync(join(mixed, rel), content);
  }
  const mixedRun = spawnSync(process.execPath, [helper, mixed], { encoding: "utf8" });
  const mixedFile = join(mixed, ".craftsman", "lint-audit", "resolved-print-config-results.json");
  const byPackage = new Map(
    (existsSync(mixedFile) ? JSON.parse(readFileSync(mixedFile, "utf8")) : []).map((r) => [r.rel, r]),
  );
  check(mixedRun.status === 0, "a repository with component and module files is audited");
  for (const extension of extensions) {
    check(
      byPackage.get(extension)?.representative === join("src", `page.${extension}`),
      `a .${extension} file is picked to lint`,
    );
  }
  check(byPackage.get("vue")?.status === "ok", "a printed configuration is read");
  check(
    byPackage.get("astro")?.status === "not-linted",
    "a file ESLint prints nothing for is reported as not linted, not as a parse failure",
  );

  // A stand-in ESLint whose rules depend on the file's extension and on --config and --flag.
  const scoped = join(testRoot, "scoped");
  const scopedFiles = {
    "package.json": "{}",
    "gate/lint.mjs": "",
    "node_modules/eslint/package.json": '{"version":"9.0.0","bin":{"eslint":"cli.js"}}',
    "node_modules/eslint/cli.js": `
      const args = process.argv.slice(2);
      const file = args.at(-1);
      const rules = file.endsWith(".tsx") ? { "@eslint-react/jsx-no-leaked-render": "error" } : { eqeqeq: 2 };
      if (args.includes("--config") && args.includes("one") && args.includes("two")) rules.curly = 2;
      console.log(JSON.stringify({ rules }));`,
    "ui/package.json": '{"dependencies":{"react":"19"}}',
    "ui/src/api.ts": "",
    "ui/src/page.tsx": "",
    "js/package.json": "{}",
    "js/src/index.js": "",
  };
  for (const [rel, content] of Object.entries(scopedFiles)) {
    mkdirSync(dirname(join(scoped, rel)), { recursive: true });
    writeFileSync(join(scoped, rel), content);
  }
  const matrixFile = join(scoped, ".craftsman", "lint-audit", "standard-rule-gap-matrix.json");
  const audit = (...extra) => {
    const result = spawnSync(process.execPath, [helper, scoped, ...extra], { encoding: "utf8" });
    const rows = result.status === 0 ? JSON.parse(readFileSync(matrixFile, "utf8")).rows : [];
    return { ...result, rows: new Map(rows.map((row) => [row.project, row])) };
  };

  const plain = audit();
  const ui = plain.rows.get("ui");
  check(
    ui?.samples.map((sample) => sample.file).join() === [join("src", "page.tsx"), join("src", "api.ts")].join(),
    "one file is sampled for each kind present",
  );
  check(ui?.errorRules === 2, "a rule set for either kind of file counts");
  check(
    ui?.aliasMatches[0]?.alias === "@eslint-react/jsx-no-leaked-render" &&
      !ui.missingRules.includes("react/jsx-no-leaked-render"),
    "a rule under a replacement plugin prefix is matched and named",
  );
  check(
    plain.rows.get("js")?.missingRules.every((rule) => !rule.startsWith("@typescript-eslint/")),
    "typed rules are left out for a package with no TypeScript",
  );
  check(plain.stdout.includes("run from the package folder with no --config"), "the default run is stated");

  const optioned = audit("--cwd", "gate", "--config", "lint.mjs", "--flag", "one", "--flag", "two");
  check(
    optioned.rows.get("js")?.errorRules === 2 && optioned.stdout.includes("--flag `two`"),
    "--cwd, --config and --flag are passed to ESLint and reported",
  );
  check(audit("--cwd", "nope").status === 2, "a missing --cwd is refused");
  check(audit("--config", "nope.mjs").status === 2, "a missing --config is refused");

  // The script's rule list and the skill reference must name the same rules in the same order.
  const reference = readFileSync(
    join(ROOT, "plugins/craftsman/skills/craft-lint/references/resolved-rule-extraction.md"),
    "utf8",
  );
  const documented = /## Standard rules\s+```text\n([\s\S]*?)\n```/.exec(reference)?.[1].split("\n") ?? [];
  const array = /const standardRules = \[([\s\S]*?)\];/.exec(readFileSync(helper, "utf8"))?.[1] ?? "";
  const scripted = [...array.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  check(
    scripted.length > 0 && JSON.stringify(documented) === JSON.stringify(scripted),
    "the helper's rule list matches the skill reference",
  );
} finally {
  rmSync(testRoot, { recursive: true, force: true });
}

if (failures > 0) process.exit(1);
