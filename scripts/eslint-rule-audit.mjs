#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

// NOTE: This script assumes it is run against the REPOSITORY ROOT (where the git root /
// top-level node_modules lives), not an individual workspace package. findUpPackageVersion()
// and the eslint-entry resolver walk upward from each package dir but stop at targetRoot —
// if you point this script at a single workspace package in a monorepo with hoisted
// dependencies at the true repo root (a parent of targetRoot), eslint/typescript-eslint
// resolution will incorrectly report "no-eslint-bin" / missing versions. Always invoke this
// script with the repo root as argv[2] (or omit argv[2] to use the current working directory,
// provided you cd to the repo root first).
//
// It runs the target repository's own ESLint and loads its config files, which are code running
// with your permissions. Point it only at a repository you trust.

const args = process.argv.slice(2);

const usageLine =
  "Usage: node eslint-rule-audit.mjs [repository-root] [--cwd <dir>] [--config <file>] [--flag <name>]...";
const optionHelp = [
  "Without options, ESLint is run from each package folder with no --config or --flag.",
  "Copy the lint command's folder and options with --cwd, --config and --flag (repeatable). They apply",
  "to every package found and are listed in the report. A relative --cwd is read from the repository",
  "root; a relative --config from --cwd, or from the repository root when there is no --cwd.",
].join("\n");
const trustWarning =
  "WARNING: this runs the repository's own ESLint and config files, which can do anything you can.\n" +
  "Run it only on a repository you trust; otherwise read its config files without running them.";

if (args.includes("--help") || args.includes("-h")) {
  console.log(usageLine);
  console.log(optionHelp);
  console.log("Writes a resolved ESLint configuration audit to <repository-root>/.craftsman/lint-audit.");
  console.log(trustWarning);
  process.exit(0);
}

function usageError(message) {
  if (message) console.error(`FAIL: ${message}`);
  console.error(usageLine);
  console.error(trustWarning);
  process.exit(2);
}

let parsedArgs;
try {
  parsedArgs = parseArgs({
    args,
    allowPositionals: true,
    options: {
      cwd: { type: "string" },
      config: { type: "string" },
      flag: { type: "string", multiple: true },
    },
  });
} catch (error) {
  usageError(error.message);
}
const { values: options, positionals } = parsedArgs;
if (positionals.length > 1) usageError();

const targetRoot = path.resolve(positionals[0] || process.cwd());
let targetStats;
try {
  targetStats = fs.statSync(targetRoot);
} catch {
  console.error(`FAIL: repository root does not exist: ${targetRoot}`);
  process.exit(2);
}
if (!targetStats.isDirectory()) {
  console.error(`FAIL: repository root is not a directory: ${targetRoot}`);
  process.exit(2);
}

function statOrNull(filePath) {
  try {
    return fs.statSync(filePath);
  } catch {
    return null;
  }
}

const lintCwd = options.cwd === undefined ? null : path.resolve(targetRoot, options.cwd);
if (lintCwd && !statOrNull(lintCwd)?.isDirectory()) {
  usageError(`--cwd is not an existing directory: ${lintCwd}`);
}
const lintConfig =
  options.config === undefined ? null : path.resolve(lintCwd || targetRoot, options.config);
if (lintConfig && !statOrNull(lintConfig)?.isFile()) {
  usageError(`--config is not an existing file: ${lintConfig}`);
}
const lintFlags = options.flag || [];
const eslintOptions = [
  ...(lintConfig ? ["--config", lintConfig] : []),
  ...lintFlags.flatMap((flag) => ["--flag", flag]),
];
const shown = (filePath) => path.relative(targetRoot, filePath) || ".";
const runDescription =
  lintCwd || eslintOptions.length
    ? `ESLint was run from ${lintCwd ? `\`${shown(lintCwd)}\`` : "the package folder"} with ${
        lintConfig ? `--config \`${shown(lintConfig)}\`` : "no --config"
      } and ${
        lintFlags.length ? lintFlags.map((flag) => `--flag \`${flag}\``).join(" ") : "no --flag"
      }; these options apply to every package listed.`
    : "ESLint was run from the package folder with no --config; repeat with the lint command's folder and options if the gate runs elsewhere.";

const outDir = path.join(targetRoot, ".craftsman", "lint-audit");
const outputNames = [
  "resolved-print-config-results.json",
  "resolved-print-config-summary.json",
  "standard-rule-gap-matrix.json",
  "top-project-gap-summary.json",
  "standard-rule-gap-matrix.md",
];

// A link planted in the repository could send the output anywhere, so refuse to write through one.
for (const outPath of [
  path.dirname(outDir),
  outDir,
  ...outputNames.map((name) => path.join(outDir, name)),
]) {
  if (fs.lstatSync(outPath, { throwIfNoEntry: false })?.isSymbolicLink()) {
    console.error(`FAIL: refusing to write through a symbolic link: ${outPath}`);
    process.exit(2);
  }
}
fs.mkdirSync(outDir, { recursive: true });

function writeOutput(name, content) {
  const { O_WRONLY, O_CREAT, O_TRUNC, O_NOFOLLOW } = fs.constants;
  fs.writeFileSync(path.join(outDir, name), content, {
    flag: O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW,
  });
}

const skip = new Set([
  "node_modules",
  ".git",
  ".next",
  ".claude",
  "venv",
  "dist",
  "build",
  "coverage",
  ".turbo",
  ".vercel",
  ".output",
  ".svelte-kit",
  ".nuxt",
  "out",
  "vendor",
]);

const configNames = new Set([
  "eslint.config.js",
  "eslint.config.mjs",
  "eslint.config.cjs",
  "eslint.config.ts",
  "eslint.config.mts",
  "eslint.config.cts",
  ".eslintrc",
  ".eslintrc.js",
  ".eslintrc.cjs",
  ".eslintrc.json",
  ".eslintrc.yml",
  ".eslintrc.yaml",
]);

const standardRules = [
  "@typescript-eslint/no-explicit-any",
  "@typescript-eslint/ban-ts-comment",
  "@typescript-eslint/no-floating-promises",
  "@typescript-eslint/no-misused-promises",
  "@typescript-eslint/await-thenable",
  "@typescript-eslint/no-unsafe-assignment",
  "@typescript-eslint/no-unsafe-call",
  "@typescript-eslint/no-unsafe-member-access",
  "@typescript-eslint/no-unsafe-return",
  "@typescript-eslint/no-unsafe-argument",
  "@typescript-eslint/strict-boolean-expressions",
  "@typescript-eslint/no-unnecessary-condition",
  "@typescript-eslint/switch-exhaustiveness-check",
  "@typescript-eslint/no-non-null-assertion",
  "@typescript-eslint/consistent-type-imports",
  "@typescript-eslint/no-import-type-side-effects",
  "react-hooks/rules-of-hooks",
  "react-hooks/exhaustive-deps",
  "react-hooks/set-state-in-effect",
  "react-hooks/purity",
  "react/jsx-no-leaked-render",
  "jsx-a11y/alt-text",
  "jsx-a11y/anchor-is-valid",
  "eqeqeq",
  "curly",
  "no-debugger",
  "no-console",
  "no-restricted-properties",
  "no-restricted-imports",
  "no-restricted-syntax",
  "security/detect-eval-with-expression",
  "security/detect-object-injection",
];

// Folder names are judged relative to the repository root, so where the checkout sits on disk
// (say, under a folder called "dist" or "build") never changes the result.
function relativeSegments(filePath) {
  return path.relative(targetRoot, filePath).split(path.sep);
}

function excluded(filePath) {
  return relativeSegments(filePath).some((segment) => skip.has(segment));
}

function walk(dir, predicate, out = []) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (excluded(fullPath)) continue;
    if (entry.isDirectory()) walk(fullPath, predicate, out);
    else if (predicate(fullPath, entry.name)) out.push(fullPath);
  }
  return out;
}

function readPackage(dir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  } catch {
    return {};
  }
}

function findPackageDirs() {
  return walk(targetRoot, (_filePath, name) => name === "package.json").map((filePath) =>
    path.dirname(filePath),
  );
}

function findUpPackageVersion(start, packageName) {
  let current = start;
  while (current.startsWith(targetRoot)) {
    const packageFile = path.join(current, "node_modules", packageName, "package.json");
    if (fs.existsSync(packageFile)) {
      try {
        return JSON.parse(fs.readFileSync(packageFile, "utf8")).version;
      } catch {
        return null;
      }
    }
    const next = path.dirname(current);
    if (next === current) break;
    current = next;
  }
  return null;
}

function findEslintEntry(start) {
  let current = start;
  while (current.startsWith(targetRoot)) {
    const eslintDir = path.join(current, "node_modules", "eslint");
    const pkgFile = path.join(eslintDir, "package.json");
    if (fs.existsSync(pkgFile)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgFile, "utf8"));
        const bin = typeof pkg.bin === "string" ? pkg.bin : pkg.bin?.eslint;
        if (bin) return path.join(eslintDir, bin);
      } catch {
        return null;
      }
    }
    const next = path.dirname(current);
    if (next === current) break;
    current = next;
  }
  return null;
}

function hasLocalConfig(dir) {
  try {
    return fs.readdirSync(dir).some((name) => configNames.has(name));
  } catch {
    return false;
  }
}

function hasLintScript(dir) {
  const pkg = readPackage(dir);
  return Object.entries(pkg.scripts || {}).some(([name, value]) =>
    /lint|eslint/i.test(`${name} ${value}`),
  );
}

function findSourceFiles(dir) {
  return walk(
    dir,
    (_filePath, name) =>
      /\.(tsx|ts|mts|cts|jsx|js|mjs|cjs|vue|svelte|astro)$/.test(name) &&
      !/\.d\.[mc]?ts$/.test(name) &&
      !/eslint|prettier|postcss|tailwind|next\.config|vite\.config/i.test(name),
  );
}

// ESLint config is often scoped by extension, so one file is sampled for each kind present.
const sampleKinds = [/\.(tsx|jsx)$/, /\.(ts|mts|cts|js|mjs|cjs)$/, /\.vue$/, /\.svelte$/, /\.astro$/];

function findRepresentativeFiles(dir) {
  // A nested package has its own row, so its files must not stand in for this one's.
  const files = findSourceFiles(dir).filter(ownFileTest(dir));
  const sourceDirs = new Set(["src", "app", "apps", "packages", "lib", "server", "worker"]);
  const sourceLike = files.filter((filePath) =>
    relativeSegments(filePath).some((segment) => sourceDirs.has(segment)),
  );
  return sampleKinds.flatMap((kind) => {
    let ofKind = sourceLike.filter((filePath) => kind.test(filePath));
    if (ofKind.length === 0) ofKind = files.filter((filePath) => kind.test(filePath));
    // Typed rules are usually scoped to TypeScript, so it goes before JavaScript.
    const chosen = ofKind.find((filePath) => /\.([mc]?ts|tsx)$/.test(filePath)) || ofKind[0];
    return chosen ? [chosen] : [];
  });
}

// The `react` and `a11y` presets in craft-lint's standard.md are for React and user-facing UI code;
// a backend package needs neither, and Vue, Svelte and Astro use their own plugin's rules.
const uiRulePattern = /^(react|react-hooks|jsx-a11y)\//;

// A package's own files are those outside any package nested in it.
function ownFileTest(dir) {
  const nested = packageDirs.filter((other) => other.startsWith(dir + path.sep));
  return (filePath) => !nested.some((other) => filePath.startsWith(other + path.sep));
}

// `typescript-typechecked` is for TypeScript source. Astro frontmatter is TypeScript by default.
const typedRulePattern = /^@typescript-eslint\//;

function hasTypeScript(dir) {
  return findSourceFiles(dir)
    .filter(ownFileTest(dir))
    .some((filePath) => {
      if (/\.([mc]?ts|tsx|astro)$/.test(filePath)) return true;
      if (!/\.(vue|svelte)$/.test(filePath)) return false;
      try {
        return /<script[^>]*\blang=["']tsx?["']/.test(fs.readFileSync(filePath, "utf8"));
      } catch {
        return false;
      }
    });
}

function hasReactUi(dir, pkg) {
  const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
  if (deps.react || deps.next) return true;
  if (["vue", "nuxt", "svelte", "astro", "solid-js"].some((name) => deps[name])) return false;
  const own = ownFileTest(dir);
  return walk(dir, (filePath, name) => /\.(jsx|tsx)$/.test(name) && own(filePath)).length > 0;
}

function severity(value) {
  if (value == null) return "missing";
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === 2 || raw === "error") return "error";
  if (raw === 1 || raw === "warn") return "warn";
  if (raw === 0 || raw === "off") return "off";
  return String(raw);
}

// Replacement plugins that keep a rule's name under another prefix. A rule they name differently is
// not mapped.
const pluginAliases = [
  ["react/", "@eslint-react/"],
  ["jsx-a11y/", "jsx-a11y-x/"],
  ["import/", "import-x/"],
];

function aliasNames(rule) {
  return pluginAliases.flatMap(([first, second]) => {
    if (rule.startsWith(first)) return [second + rule.slice(first.length)];
    if (rule.startsWith(second)) return [first + rule.slice(second.length)];
    return [];
  });
}

const severityRank = { missing: 0, off: 1, warn: 2, error: 3 };
const stronger = (a, b) => (severityRank[severity(a)] || 0) > (severityRank[severity(b)] || 0);

// Each rule keeps the strongest setting any sampled file resolved to.
function mergeRules(ruleSets) {
  const merged = {};
  for (const rules of ruleSets) {
    for (const [rule, value] of Object.entries(rules)) {
      if (!(rule in merged) || stronger(value, merged[rule])) merged[rule] = value;
    }
  }
  return merged;
}

function printConfig(eslintEntry, file, cwd) {
  const sample = { status: "not-run", ruleCount: null, rules: {}, plugins: [], error: null };
  const printed = spawnSync(
    process.execPath,
    [eslintEntry, ...eslintOptions, "--print-config", file],
    { cwd, encoding: "utf8", timeout: 30000, maxBuffer: 20 * 1024 * 1024 },
  );

  if (printed.status !== 0 || printed.error) {
    sample.status = "print-config-failed";
    sample.error = printed.error
      ? String(printed.error)
      : (printed.stderr || printed.stdout || "").slice(0, 4000);
    if (printed.signal) {
      sample.error = `${sample.error} (terminated by signal: ${printed.signal})`;
    }
    sample.error = sample.error.slice(0, 4000);
    return sample;
  }

  // ESLint exits 0 and prints "undefined" for a file that is ignored or matched by no config block.
  if (["", "undefined"].includes(printed.stdout.trim())) {
    sample.status = "not-linted";
    sample.error = "ESLint printed no configuration: the file is ignored or no config block matches it.";
    return sample;
  }

  try {
    const config = JSON.parse(printed.stdout);
    sample.status = "ok";
    sample.rules = config.rules || {};
    sample.ruleCount = Object.keys(sample.rules).length;
    sample.plugins = config.plugins || [];
  } catch (error) {
    sample.status = "json-parse-failed";
    sample.error = String(error).slice(0, 1000);
  }
  return sample;
}

const packageDirs = findPackageDirs();
const targets = packageDirs.filter(
  (dir) => hasLocalConfig(dir) || hasLintScript(dir) || findUpPackageVersion(dir, "eslint"),
);

const results = [];
for (const dir of targets) {
  const pkg = readPackage(dir);
  const representatives = findRepresentativeFiles(dir);
  const eslintEntry = findEslintEntry(dir);
  const result = {
    dir,
    rel: path.relative(targetRoot, dir) || ".",
    name: pkg.name || path.basename(dir),
    eslintVersion: findUpPackageVersion(dir, "eslint"),
    tseslintVersion:
      findUpPackageVersion(dir, "typescript-eslint") ||
      findUpPackageVersion(dir, "@typescript-eslint/eslint-plugin"),
    representative: representatives.length ? path.relative(dir, representatives[0]) : null,
    samples: [],
    status: "not-run",
    ruleCount: null,
    rules: {},
    error: null,
  };

  if (!eslintEntry || representatives.length === 0) {
    result.status = !eslintEntry ? "no-eslint-bin" : "no-representative-file";
    results.push(result);
    continue;
  }

  result.samples = representatives.map((file) => ({
    file: path.relative(dir, file),
    ...printConfig(eslintEntry, file, lintCwd || dir),
  }));

  const resolved = result.samples.filter((sample) => sample.status === "ok");
  if (resolved.length > 0) {
    result.status = "ok";
    result.rules = mergeRules(resolved.map((sample) => sample.rules));
    result.ruleCount = Object.keys(result.rules).length;
    result.plugins = [...new Set(resolved.flatMap((sample) => sample.plugins))];
  } else {
    // A config that fails to load says more than a file that is not linted.
    const worst = result.samples.find((sample) => sample.status !== "not-linted") || result.samples[0];
    result.status = worst.status;
    result.error = worst.error;
  }
  results.push(result);
}

const sampleList = (result) => result.samples.map(({ file, status }) => ({ file, status }));

const rows = results.map((result) => {
  if (result.status !== "ok") {
    return {
      project: result.rel,
      name: result.name,
      status: result.status,
      eslintVersion: result.eslintVersion,
      tseslintVersion: result.tseslintVersion,
      representative: result.representative,
      samples: sampleList(result),
      ruleCount: result.ruleCount,
      errorRules: null,
      warn: null,
      off: null,
      missing: null,
      missingRules: [],
      warningRules: [],
      offRules: [],
      error: result.error,
    };
  }
  const reactUi = hasReactUi(result.dir, readPackage(result.dir));
  const typeScript = hasTypeScript(result.dir);
  const applicable = standardRules.filter(
    (rule) =>
      (reactUi || !uiRulePattern.test(rule)) && (typeScript || !typedRulePattern.test(rule)),
  );
  const aliasMatches = [];
  const ruleStatuses = Object.fromEntries(
    applicable.map((rule) => {
      let value = result.rules[rule];
      let matched = null;
      for (const alias of aliasNames(rule)) {
        if (stronger(result.rules[alias], value)) {
          value = result.rules[alias];
          matched = alias;
        }
      }
      if (matched) aliasMatches.push({ rule, alias: matched, level: severity(value) });
      return [rule, severity(value)];
    }),
  );
  const missingRules = applicable.filter((rule) => ruleStatuses[rule] === "missing");
  const warningRules = applicable.filter((rule) => ruleStatuses[rule] === "warn");
  const offRules = applicable.filter((rule) => ruleStatuses[rule] === "off");
  const errorRules = applicable.filter((rule) => ruleStatuses[rule] === "error");
  return {
    project: result.rel,
    name: result.name,
    status: result.status,
    eslintVersion: result.eslintVersion,
    tseslintVersion: result.tseslintVersion,
    representative: result.representative,
    samples: sampleList(result),
    aliasMatches,
    reactUi,
    typeScript,
    ruleCount: result.ruleCount,
    errorRules: errorRules.length,
    warn: warningRules.length,
    off: offRules.length,
    missing: missingRules.length,
    missingRules,
    warningRules,
    offRules,
    notApplicableRules: standardRules.filter((rule) => !applicable.includes(rule)),
    error: result.error,
  };
});

const topProjectSummaries = [];
const byTop = new Map();
for (const row of rows) {
  const top = row.project.split(path.sep)[0] || ".";
  if (!byTop.has(top)) byTop.set(top, []);
  byTop.get(top).push(row);
}
for (const [project, projectRows] of byTop) {
  const resolved = projectRows.filter((row) => row.status === "ok");
  const best = resolved
    .slice()
    .sort((a, b) => b.errorRules - a.errorRules || a.missing - b.missing)[0];
  topProjectSummaries.push({
    project,
    packages: projectRows.length,
    resolved: resolved.length,
    failed: projectRows.length - resolved.length,
    bestErrorRules: best?.errorRules || 0,
    bestRuleCount: best?.ruleCount || null,
    bestPackage: best?.project || null,
    commonGaps: best
      ? [
          ...best.missingRules.slice(0, 8),
          ...best.warningRules.slice(0, 4).map((rule) => `${rule} (warn)`),
          ...best.offRules.slice(0, 4).map((rule) => `${rule} (off)`),
        ].slice(0, 12)
      : ["no resolved config"],
  });
}

topProjectSummaries.sort(
  (a, b) => b.bestErrorRules - a.bestErrorRules || a.project.localeCompare(b.project),
);

writeOutput(
  "resolved-print-config-results.json",
  JSON.stringify(results, null, 2),
);
writeOutput(
  "resolved-print-config-summary.json",
  JSON.stringify(
    results.map((result) => ({
      project: result.rel,
      name: result.name,
      status: result.status,
      eslintVersion: result.eslintVersion,
      tseslintVersion: result.tseslintVersion,
      representative: result.representative,
      samples: sampleList(result),
      ruleCount: result.ruleCount,
      error: result.error?.split("\n").slice(0, 3).join(" "),
    })),
    null,
    2,
  ),
);
writeOutput(
  "standard-rule-gap-matrix.json",
  JSON.stringify(
    {
      options: {
        cwd: lintCwd && shown(lintCwd),
        config: lintConfig && shown(lintConfig),
        flags: lintFlags,
      },
      standardRules,
      rows,
    },
    null,
    2,
  ),
);
writeOutput(
  "top-project-gap-summary.json",
  JSON.stringify(topProjectSummaries, null, 2),
);

const markdown = [];
markdown.push("# ESLint Standard Rule Gap Matrix", "");
markdown.push(
  "Generated from `eslint --print-config` where possible. Failed/no-install projects require fallback config-file inspection.",
  "React and jsx-a11y rules are left out for packages with no React code. Vue, Svelte and Astro accessibility rules are not checked here.",
  "@typescript-eslint rules are left out for packages with no TypeScript source.",
  "One file is sampled for each kind present (.tsx/.jsx, .ts/.js, .vue, .svelte, .astro). A rule counts at the strongest level it has for any sampled file, so it may be weaker or absent for another.",
  "",
  runDescription,
  "",
);
markdown.push("| Project/package | ESLint | Status | Resolved rules | Standard errors | Warn | Off | Missing | Biggest gaps |");
markdown.push("| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- |");
for (const row of rows.sort((a, b) => a.project.localeCompare(b.project))) {
  const gaps =
    [
      ...row.missingRules.slice(0, 6),
      ...row.warningRules.slice(0, 3).map((rule) => `${rule} (warn)`),
      ...row.offRules.slice(0, 3).map((rule) => `${rule} (off)`),
    ]
      .map((rule) => `\`${rule}\``)
      .join("<br>") || "none";
  markdown.push(
    `| \`${row.project}\` | ${row.eslintVersion || "none"} | ${row.status} | ${row.ruleCount ?? ""} | ${row.errorRules ?? "—"} / ${standardRules.length - (row.notApplicableRules?.length ?? 0)} | ${row.warn ?? "—"} | ${row.off ?? "—"} | ${row.missing ?? "—"} | ${gaps} |`,
  );
}
markdown.push("", "## Sample files and notes", "");
for (const row of rows) {
  const notes = [];
  notes.push(
    row.samples.length
      ? `sampled ${row.samples.map((sample) => `\`${sample.file}\` (${sample.status})`).join(", ")}`
      : "no file sampled",
  );
  if (row.status === "ok" && row.samples.some((sample) => sample.status !== "ok")) {
    notes.push("rules set only for a file that is not ok may read as missing");
  }
  if (row.aliasMatches?.length) {
    notes.push(
      `matched through a replacement plugin: ${row.aliasMatches
        .map(({ rule, alias, level }) => `\`${rule}\` as \`${alias}\` (${level})`)
        .join(", ")}`,
    );
  }
  if (row.reactUi === false) notes.push("React and jsx-a11y rules left out (no React code)");
  if (row.typeScript === false) notes.push("@typescript-eslint rules left out (no TypeScript source)");
  markdown.push(`- \`${row.project}\`: ${notes.join("; ")}.`);
}
writeOutput("standard-rule-gap-matrix.md", markdown.join("\n"));

console.log(runDescription);
console.log(`Wrote lint audit to ${outDir}`);
console.log(`Resolved ${rows.filter((row) => row.status === "ok").length}/${rows.length} targets.`);
