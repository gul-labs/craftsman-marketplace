#!/usr/bin/env node
// Pre-flight for the Claude plugin directory's policy for non-Verified organizations.
//
// The directory refused craftsman 0.7.1 (79889c7, Nov 2026) on two blocking rules:
//   1. "Files outside the allowed list accepted only from Verified organizations"
//   2. "Uses a credential from the user's machine"
// plus a warning that can also refuse a version: "script that downloads code".
// This script re-implements those rules over every file a submission of a plugin folder
// would fetch, so CI fails before the directory does. It is deliberately stricter than the
// directory where the directory's wording is ambiguous (an SVG icon, `npx` in prose).
// It is a preflight, not a guarantee: the text rules are line patterns, so a pass means none of
// the known shapes matched, and the directory's own validation remains the final word.
//
// Usage: node scripts/check-directory-policy.mjs [plugin-dir ...]
// Default: every plugin listed in .claude-plugin/marketplace.json that is marked
// "directorySubmitted" below. Exit 1 on any violation.

import { execFileSync } from "node:child_process";
import { readFileSync, existsSync, lstatSync } from "node:fs";
import { join, basename, dirname, extname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Plugins that are (or will be) submitted to the directory from their own folder.
// taxcraft is not listed: it ships Python tools, which this policy refuses outright.
const SUBMITTED = ["plugins/craftsman"];

const ALLOWED_EXT = new Set([
  ".md", ".txt", ".json", ".yml", ".yaml",
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico",
]);
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico"]);
const EXTENSIONLESS_OK = /^(LICENSE|LICENCE|NOTICE|COPYING)(\..*)?$/i;

const PACKAGE_MANAGER_FILES = new Set([
  "package.json", "package-lock.json", "npm-shrinkwrap.json", ".npmrc",
  "pnpm-lock.yaml", "pnpm-workspace.yaml", ".pnpmfile.cjs",
  "yarn.lock", ".yarnrc", ".yarnrc.yml", "bun.lock", "bun.lockb", "bunfig.toml",
  "deno.json", "deno.jsonc", "deno.lock",
  "requirements.txt", "requirements-dev.txt", "constraints.txt", "pipfile", "pipfile.lock",
  "pyproject.toml", "poetry.lock", "uv.lock", "setup.py", "setup.cfg",
  "gemfile", "gemfile.lock", "go.mod", "go.sum", "cargo.toml", "cargo.lock",
  "composer.json", "composer.lock", ".tool-versions", ".nvmrc", ".python-version",
]);
const INSTRUCTION_FILES = new Set(["claude.md", "claude.local.md", "agents.md"]);
const UNREAD_CONFIG = new Set(["hooks.json", ".lsp.json", "monitors.json", ".mcp.json"]);
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;
const SAFE_PATH = /^[A-Za-z0-9._\/-]+$/;

// Text patterns. Each one mirrors a finding the directory has raised on this repo.
const TEXT_RULES = [
  {
    id: "credential-env",
    why: "Reads a credential from the user's machine. Use a placeholder such as YOUR_API_KEY, or describe the step in prose.",
    re: /(\$\{?|\$\{env\.|process\.env\.|import\.meta\.env\.|os\.environ(?:\.get\(|\[)["']?|Deno\.env\.get\(["'])[A-Z0-9_]*(API_KEY|_KEY|TOKEN|SECRET|PASSWORD|CREDENTIALS?)[A-Z0-9_]*\b/,
  },
  {
    id: "credential-file",
    why: "Reads a credential store on the user's machine. Describe the step in prose instead.",
    re: /~\/\.(aws\/credentials|netrc|npmrc|pypirc|docker\/config\.json|config\/gh\/hosts\.yml|git-credentials|ssh\/id_)|\bsecurity\s+find-(generic|internet)-password\b|\bgh\s+auth\s+token\b|\bgcloud\s+auth\s+print-access-token\b|\baws\s+configure\s+get\b/,
  },
  {
    id: "credential-header",
    why: "Puts a credential variable into request headers. Show a placeholder value instead.",
    re: /headers\s*[:=][^\n]*(\$\{|env\.)[^\n]*(KEY|TOKEN|SECRET|PASSWORD)/i,
  },
  {
    id: "downloads-code",
    why: "Downloads and runs code. Point to the tool's own install instructions, or run the project's installed binary through its package.json script.",
    re: /(^|[\s`(])(npx|bunx|pnpx|uvx)\s+[^\s`]|\b(pnpm|yarn)\s+dlx\b|\bpipx\s+run\b|\b(curl|wget)\b[^\n|]*\|\s*(sudo\s+)?(ba|z)?sh\b|\bnpm\s+(i|install)\s+(-g|--global)\b|\bpip3?\s+install\b|\bbrew\s+install\b|\b(go|cargo)\s+install\b|\bnpm\s+exec\b|\b(curl|wget)\b[^\n|]*\|\s*(sudo\s+)?(python3?|node|perl|ruby|bun|deno)\b|<\(\s*(curl|wget)\b|\beval\s+["']?\$\(\s*(curl|wget)\b|\b(iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^\n]*\|\s*(iex|Invoke-Expression)\b|\bdeno\s+run\s+https?:/,
  },
  {
    // Seen 2026-11-29 (blocking on 0.7.1): the scanner reads the word `pass` followed by another
    // word as the pass password manager reading a secret ("pass skipped", "pass coverage",
    // "applicable pass executed", a line starting `pass"`), then pairs it with any HTTP mention as
    // a credential leaving the machine. It reports one hit at a time, so flag every one.
    id: "credential-pass-cmd",
    why: "Reads as the pass password manager. Reword 'pass' (e.g. run, check, succeed, hand, give).",
    re: /\bpass\b[ \t]*["'`(<\/\w-]/,
  },
  {
    // Seen 2026-11-29: `buildPoolConfig(env)` was read as a subshell running `env` (dumping the
    // installer's environment). Don't name a variable env/printenv right after "(".
    id: "credential-env-dump",
    why: "Reads as running env/printenv in a subshell. Rename the identifier (e.g. config, workerEnv), and pass named variables instead of spreading process.env.",
    re: /\(\s*(env|printenv)\b|\.\.\.\s*process\.env\b(?!\.)|\(\s*process\.env\s*\)|Deno\.env\.toObject\(|\(\s*os\.environ\s*\)|process\.env\b(?![.\[\w])|`\s*(env|printenv|set|export(\s+-p)?)\s*`|^\s*(env|printenv|set|export(\s+-p)?)\s*($|[;|&])/,
  },
  {
    id: "package-source",
    why: "Changes where packages come from (registry override).",
    re: /^\s*(registry\s*=|@[^:\s]+:registry\s*=|--index-url\b|--extra-index-url\b)/,
  },
];

function listFiles(pluginDir) {
  // A submission fetches the committed tree, but an untracked file would ship on the next
  // commit, so check the working tree minus ignored files.
  const out = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z", "--", pluginDir],
    { cwd: ROOT, encoding: "utf8" },
  );
  // lstat, not existsSync: a symlink whose target is missing must still reach the symlink rejection.
  return [...new Set(out.split("\0").filter(Boolean))].filter((p) => lstatSync(join(ROOT, p), { throwIfNoEntry: false }));
}

function isValidUtf8(buf) {
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(buf);
    return true;
  } catch {
    return false;
  }
}

function pngMetadataChunks(buf) {
  const found = [];
  let off = 8;
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("latin1", off + 4, off + 8);
    if (["tEXt", "iTXt", "zTXt", "eXIf", "iCCP", "tIME"].includes(type)) found.push(type);
    off += 12 + len;
    if (type === "IEND") {
      if (off < buf.length) found.push("trailing-bytes-after-IEND");
      break;
    }
  }
  return found;
}

function checkPlugin(pluginDir) {
  const violations = [];
  const add = (file, rule, detail) => violations.push({ file, rule, detail });
  if (!existsSync(join(ROOT, pluginDir)) || !lstatSync(join(ROOT, pluginDir)).isDirectory()) {
    add(pluginDir, "target", "Plugin folder does not exist");
    return { files: 0, violations };
  }
  if (!existsSync(join(ROOT, pluginDir, ".claude-plugin", "plugin.json"))) {
    add(pluginDir, "target", "No .claude-plugin/plugin.json: not a plugin folder");
  }
  const files = listFiles(pluginDir);
  if (files.length === 0) add(pluginDir, "target", "No files found; refusing to report a pass");
  const lowerSeen = new Map();

  for (const file of files) {
    const rel = relative(pluginDir, file).split(sep).join("/");
    const parts = rel.split("/");
    const name = basename(file);
    const lname = name.toLowerCase();
    const ext = extname(name).toLowerCase();
    const st = lstatSync(join(ROOT, file));
    if (st.isSymbolicLink()) { add(file, "entry-type", "Symbolic link; ship the real file"); continue; }
    if (!st.isFile()) { add(file, "entry-type", "Not a regular file (submodule or special entry)"); continue; }
    const buf = readFileSync(join(ROOT, file));
    const lparts = parts.map((p) => p.toLowerCase());

    if (!SAFE_PATH.test(rel)) add(file, "path-chars", "Path holds a character not every computer keeps; use A-Z a-z 0-9 . _ - /");
    for (const p of parts) {
      if (WINDOWS_RESERVED.test(p) || /[ .]$/.test(p)) add(file, "path-name", `"${p}" is a name not every computer keeps`);
    }
    const lower = rel.toLowerCase();
    if (lowerSeen.has(lower)) add(file, "path-case", `Differs only by case from ${lowerSeen.get(lower)}`);
    lowerSeen.set(lower, file);

    if (lparts.includes("node_modules")) add(file, "folder", "node_modules is refused");
    for (let i = 0; i < lparts.length - 1; i++) {
      if (lparts[i] === ".claude" && ["skills", "commands", "agents", "rules"].includes(lparts[i + 1])) {
        add(file, "folder", `.claude/${parts[i + 1]} is refused; ship skills in skills/`);
      }
      if (lparts[i] === ".claude-plugin" && i !== 0) add(file, "folder", "Only the plugin's own .claude-plugin folder is allowed");
    }
    if (lparts[0] === ".claude-plugin") {
      if (parts.length !== 2) add(file, "claude-plugin", "No subfolders inside .claude-plugin");
      else if (!(lname === "plugin.json" || lname === "marketplace.json" || IMAGE_EXT.has(ext))) {
        add(file, "claude-plugin", "Only plugin.json, marketplace.json or an image may sit in .claude-plugin");
      }
    }
    if (lparts.includes("egress") && [".json", ".yml", ".yaml"].includes(ext)) add(file, "egress", "JSON/YAML in egress/ is refused");
    if (lparts.includes("output-styles")) add(file, "output-styles", "List or remove files in output-styles/");

    if (INSTRUCTION_FILES.has(lname)) add(file, "instruction-file", `${name} is refused in any case; rename it`);
    if (PACKAGE_MANAGER_FILES.has(lname)) add(file, "package-manager", `${name} is a package-manager file`);
    if (/^requirements.*\.txt$/i.test(name) || (lparts.includes("requirements") && ext === ".txt")) {
      add(file, "package-manager", "requirements .txt is refused; save prose as .md");
    }
    if (UNREAD_CONFIG.has(lname)) add(file, "unread-config", `${name} must be listed in plugin.json, renamed or removed`);
    if (lname === ".claude-directory-proof.json") add(file, "install-replaced", "Install replaces this file");
    if (lname === ".ds_store") add(file, "junk", ".DS_Store must not ship");

    if (ext === ".svg") add(file, "file-type", "SVG is refused (even an icon, to be safe); use PNG");
    else if (!ALLOWED_EXT.has(ext) && !(ext === "" && EXTENSIONLESS_OK.test(name))) {
      add(file, "file-type", `"${ext || "(no extension)"}" is outside the allowed list (Markdown, text, JSON, YAML, PNG/JPEG/GIF/WebP/ICO)`);
    }

    if (buf.subarray(0, 2).toString("latin1") === "#!") add(file, "shebang", "File starts with #!");

    if (IMAGE_EXT.has(ext)) {
      if (buf.includes(Buffer.from([0x50, 0x4b, 0x03, 0x04])) || buf.includes(Buffer.from([0x50, 0x4b, 0x05, 0x06]))) {
        add(file, "image-zip", "Image looks like it holds a zip archive");
      }
      const sig = {
        ".jpg": [[0xff, 0xd8, 0xff]], ".jpeg": [[0xff, 0xd8, 0xff]],
        ".gif": [[0x47, 0x49, 0x46, 0x38, 0x37, 0x61], [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]],
        ".ico": [[0x00, 0x00, 0x01, 0x00]],
      }[ext];
      if (sig && !sig.some((m) => buf.subarray(0, m.length).equals(Buffer.from(m)))) add(file, "image-type", `Not a real ${ext} file`);
      if (ext === ".webp" && !(buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP")) add(file, "image-type", "Not a real WebP");
      if ((ext === ".jpg" || ext === ".jpeg") && (buf.includes(Buffer.from("Exif\0\0", "latin1")) || buf.includes(Buffer.from("http://ns.adobe.com/xap/", "latin1")))) {
        add(file, "image-metadata", "JPEG carries EXIF/XMP metadata; export again without it");
      }
      if (ext === ".png") {
        if (!buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
          add(file, "image-type", "Not a real PNG");
        } else {
          const meta = pngMetadataChunks(buf);
          if (meta.length) add(file, "image-metadata", `PNG carries metadata: ${meta.join(", ")}; export again without it`);
        }
      }
      if (buf.length > 1024 * 1024) add(file, "image-size", "Image over 1 MB");
      continue;
    }

    if (!isValidUtf8(buf)) add(file, "encoding", "Not valid UTF-8");
    if (buf.includes(0)) add(file, "encoding", "Contains NUL bytes");

    const text = buf.toString("utf8");
    // Seen 2026-11-29: a file that mentions curl/wget and also the word "source" (as in "source of
    // truth") or "eval" (as in CSP 'unsafe-eval') was flagged as download-and-run.
    if (/\b(curl|wget)\b/.test(text) && /(^|[^\w])(source|eval)\b(?!-)/m.test(text)) {
      add(file, "downloads-source", "Mentions curl/wget and the word 'source' or 'eval', which the scanner reads as download-and-run. Drop curl/wget or reword.");
    }
    text.split("\n").forEach((line, i, all) => {
      if (/\bpass\s*$/.test(line) && /^\s*["'`(<\/\w-]/.test(all[i + 1] ?? "")) {
        add(`${file}:${i + 1}`, "credential-pass-cmd", `Line ends with 'pass' and the next line continues it. Reword 'pass'.\n      ${line.trim().slice(0, 160)}`);
      }
    });
    const lines = text.split("\n");
    lines.forEach((line, i) => {
      for (const rule of TEXT_RULES) {
        if (rule.re.test(line)) add(`${file}:${i + 1}`, rule.id, `${rule.why}\n      ${line.trim().slice(0, 160)}`);
      }
    });
  }
  return { files: files.length, violations };
}

const targets = process.argv.slice(2).length ? process.argv.slice(2) : SUBMITTED;
let failed = false;
for (const t of targets) {
  const dir = relative(ROOT, join(ROOT, t)) || ".";
  const { files, violations } = checkPlugin(dir);
  if (violations.length) {
    failed = true;
    console.error(`\n✗ ${dir}: ${violations.length} directory-policy violation(s) across ${files} files`);
    for (const v of violations) {
      console.error(`  [${v.rule}] ${v.file}\n      ${v.detail}`);
      if (process.env.GITHUB_ACTIONS) console.log(`::error file=${v.file.split(":")[0]}::${v.rule}: ${v.detail.split("\n")[0]}`);
    }
  } else {
    console.log(`✓ ${dir}: ${files} files pass the directory-policy preflight for non-Verified organizations`);
  }
}
process.exit(failed ? 1 : 0);
