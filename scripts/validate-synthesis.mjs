#!/usr/bin/env node
// Read-only synthesis validator for a Craftsman workspace.
// Checks two things: the deduplication map behind the tracker's totals, and that every grade in
// the tracker is the one its findings files give. Maintainer/CI tool only — never shipped in the
// plugin. The shipped skill carries these same rules in writing, in
// plugins/craftsman/skills/craft-audit/references/synthesis.md ("Synthesis gate" and "Tracker
// check") and templates.md ("Grade rules"); keep them in step.
//
// In discovery.md every line under "## Scopes" is one "- <scope> — <path> — <shape> — <purpose>" entry.
//
// Limit: it does not detect content deliberately packed inside another field's free text, where a
// reader would see it as part of that field (a sentence in a Purpose cell that describes another app).
// Nor a scope, section name or readiness claim spelled with look-alike characters or written through a
// renderer feature this script does not model, nor a section name written as text on the line after a
// heading that holds only a number. And a finding whose Deployment-state is left out
// altogether cannot be told from one that never needed it.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exitCode = 1;
}

function usage(message) {
  console.error(`FAIL: ${message}`);
  process.exit(2);
}

function workspaceFrom(input) {
  if (!existsSync(input)) usage(`path does not exist: ${input}`);
  if (!statSync(input).isDirectory()) usage(`not a directory: ${input}`);
  if (existsSync(join(input, "audits"))) return input;
  const nested = join(input, ".craftsman");
  if (existsSync(join(nested, "audits"))) return nested;
  usage(`no .craftsman workspace found at ${input}`);
}

// Line ends, tabs, no-break spaces and invisible characters do not change what a reader sees.
const readText = (path) =>
  readFileSync(path, "utf8").replace(/\p{Cf}/gu, "").replace(/\r\n?/g, "\n").replace(/[\t\u00A0]/g, " ");

// Comments are not shown, so every check reads the text without them, its line breaks kept. What only
// looks like a comment inside code stays.
const CODE_OR_COMMENT = /^ {0,3}(```|~~~)[\s\S]*?^ {0,3}\1.*$|(`+)(?:(?!\2)[^\n])+\2|<!--(?:-?>|[\s\S]*?-->)/gm;
const visible = (text) =>
  text.replace(CODE_OR_COMMENT, (found) => (found.startsWith("<!--") ? found.replace(/[^\n]/g, "") : found));

// Raw HTML joins, hides or restates what is read line by line, so a file that is read has none outside
// code. Comments are the exception (coverage notes). Returns the indexes of the lines that have it.
const RAW_HTML_RE =
  /<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?\/?>|<\/?[A-Za-z][A-Za-z0-9-]*(?:\s+[A-Za-z-]+=[^<>]*)?\s*$|<[!?]|&(?:#\d+|#x[0-9a-f]+|[A-Za-z][A-Za-z0-9]*);/i;
function rawHtmlLines(text) {
  const blank = (found) => found.replace(/[^\n]/g, "");
  const shown = visible(text)
    .replace(/^ {0,3}(```|~~~)[\s\S]*?^ {0,3}\1.*$/gm, blank)
    .replace(/(`+)(?:(?!\1)[^\n])+\1/g, "");
  return shown.split("\n").flatMap((line, i) => (RAW_HTML_RE.test(line) ? [i] : []));
}

// What this run read, for test-validator-mutations.mjs: a rewrite that still passes must read the same.
const reading = {};

function findingsFiles(workspace) {
  const root = join(workspace, "audits");
  const out = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && entry.name === "findings.md") out.push(path);
    }
  };
  walk(root);
  return out;
}

// Scope and domain come from the path, audits/<scope...>/<domain>/findings.md. Never from an ID:
// apps/web-admin and apps/web/admin give the same label.
function pathParts(workspace, file) {
  const parts = relative(join(workspace, "audits"), file).split(sep);
  return { scope: parts.slice(0, -2).join("/"), domain: parts.at(-2) };
}

const FINDING_HEADING = /^## \S+ · severity (?:🔴|🟡|🟢) · status (?:open|fixed|regressed|wontfix \(.*\S.*\)|fixed \(merged into .*\S.*\))$/u;

// Every finding that is still open, with what grading and counting need to know about it.
function openFindings(file) {
  const lines = visible(readText(file)).split("\n");
  const headings = [];
  for (let i = 0; i < lines.length; i++) {
    if (/^## .+ · severity [🔴🟡🟢] · status /u.test(lines[i])) headings.push(i);
  }
  const out = [];
  headings.forEach((start, index) => {
    const m = lines[start].match(/^## (\S+) · severity ([🔴🟡🟢]) · status (open|regressed)$/u);
    if (!m) return;
    const end = headings[index + 1] ?? lines.length;
    // Trim the value as validate-findings.mjs does, so extra spaces do not make it eligible.
    const eligible = !lines.slice(start, end).some((line) => {
      const [label, value] = line.trim().split("**Confidence:**");
      return label === "" && value?.trim() === "unverified-from-repo";
    });
    out.push({ id: m[1], severity: m[2], eligible });
  });
  return out;
}

// Worst first. Mirrors "Grade rules" in templates.md.
const GRADES = [
  { mark: "🔴", name: "Blocked" },
  { mark: "🟡", name: "At risk" },
  { mark: "❔", name: "Unaudited" },
  { mark: "❔", name: "Incomplete" },
  { mark: "⚪", name: "Unconfirmed" },
  { mark: "🟢", name: "Solid" },
];

function gradeOf(open) {
  if (open === null) return "❔";
  if (open.some((f) => f.eligible && f.severity === "🔴")) return "🔴";
  if (open.some((f) => f.eligible && f.severity === "🟡")) return "🟡";
  if (open.some((f) => !f.eligible && f.severity !== "🟢")) return "⚪";
  return "🟢";
}

// Every parser below reads one shape of Markdown. Another shape must fail, never be passed over.
function headingOf(line) {
  const m = line.match(/^ {0,3}(#{1,6})(?:\s+(.*?))?(?:\s+#+)?\s*$/);
  return m && { level: m[1].length, title: (m[2] ?? "").replace(/\s+/g, " ") };
}

// A heading or phrase as a reader sees it: link targets and emphasis, code and escape marks gone.
const rendered = (text) => text.replace(/!?\[([^\]]*)\](?:\([^)]*\)|\[[^\]]*\])/g, "$1").replace(/[`*_~\\[\]]/g, "");

// Whether a title names a section, however it is spaced, marked up or numbered.
const namesSection = (title, name) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${name.toLowerCase()}(?![\\p{L}\\p{N}])`, "u").test(
    rendered(title).replace(/\s+/g, " ").toLowerCase(),
  );

function sectionOf(text, heading) {
  const lines = text.split("\n");
  // However a heading is spaced, marked up, numbered, closed or levelled, a second one that names the
  // section is a second section.
  const starts = lines.flatMap((line, i) => {
    const found = headingOf(line);
    if (!found) return [];
    return namesSection(found.title, heading) ? [i] : [];
  });
  if (starts.length === 0) return null;
  if (starts.length > 1) fail(`more than one "## ${heading}" section: only one is read`);
  const rest = lines.slice(starts[0] + 1);
  const end = rest.findIndex((line) => headingOf(line)?.level <= 2);
  return (end === -1 ? rest : rest.slice(0, end)).join("\n");
}

// A workspace file as a reader sees it, without HTML comments.
function readRecord(workspace, name) {
  const path = join(workspace, name);
  if (!existsSync(path)) return "";
  const raw = readText(path);
  for (const i of rawHtmlLines(raw)) fail(`${name}: raw HTML outside a code span: ${raw.split("\n")[i].trim()}`);
  const text = visible(raw);
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    // A quoted, listed or pipeless table row would be passed over. Every table has a "--- | ---" row,
    // which finds a two-column one that has a single "|" to a line.
    const bare = line.replace(/^[\s>]*(?:(?:[-*+]|\d+[.)])\s+)?/, "");
    const divider = bare.includes("|") && bare.includes("-") && /^[\s|:-]*$/.test(bare);
    if (!/^\s*\|/.test(line) && (divider || line.replace(/`[^`]*`|\\\|/g, "").split("|").length > 2)) {
      fail(`${name}: this table row does not start with "|": ${line.trim()}`);
    }
    // A heading broken over two lines names nothing that is read.
    if (headingOf(line) && !/\p{L}/u.test(headingOf(line).title)) fail(`${name}: this heading has no words: ${line.trim()}`);
    if (joinsHeading(/#\s*$/.test(line) ? `${line} ${lines[i + 1] ?? ""}` : line)) fail(`${name}: a section heading starts its own line: ${line.trim()}`);
    // Such a heading ends no section and starts none, so what is under it joins the section above.
    if (/^(?: {4,}| *(?:(?:>|(?:[-*+]|\d+[.)]) ) *)+)#{1,6} /.test(line)) fail(`${name}: this heading is listed, quoted or indented: ${line.trim()}`);
    if (/^ {0,3}(=+|-+) *$/.test(line) && /^(?!\s*\|)\s*\S/.test(lines[i - 1] ?? "")) {
      fail(`${name}: write headings with "#", not underlined: ${lines[i - 1].trim()}`);
    }
  });
  return text;
}

// Every section that is read.
const SECTIONS = ["Scopes", "Audit status", "Climb sequence", "Human verification required", "Exact-key groups", "Semantic reconciliation", "Attestation"];

// A section heading left at the end of the line above starts no section, so what follows is not read.
// What follows a "#" further along a line is tested as a heading's title is.
function joinsHeading(line) {
  if (headingOf(line)) return false;
  // Code that holds a "#" is a quoted heading. In a table row only what follows the last cell counts.
  const bare = line.replace(/`[^`]*`/g, (span) => (span.includes("#") ? "``" : span));
  const tail = /^\s*\|/.test(bare) ? bare.slice(bare.lastIndexOf("|") + 1) : bare;
  const title = tail.match(/(?:#{2,6}|(?<=\s)#(?=\s))(.*)$/)?.[1];
  return title !== undefined && SECTIONS.some((name) => namesSection(title, name));
}

// Rule B. Every line of the Scopes section is one entry written as the template writes it,
// "- <scope> — <path> — <shape> — <purpose>", and anything else there fails. A field holds no mark that
// would open another list entry, so a second entry cannot ride along.
function scopeOf(line) {
  const [first, ...fields] = line.split(" — ");
  const whole = fields.length === 3 && fields.every((field) => field.trim() && !/(?:^|\s)(?:[-*+]|\d+[.)])\s/.test(field));
  return whole ? first.match(/^- [`*]*([^\s`*:,]+)[`*]*$/)?.[1] : undefined;
}

// The tables of a text, each as the heading above it and its rows as { <header>: <cell> } objects.
function tablesIn(text, where) {
  const cells = (line) => line.trim().replace(/^\||(?<!\\)\|$/g, "").split(/(?<!\\)\|/).map((cell) => cell.trim());
  const tables = [];
  let heading = "";
  let block = [];
  for (const line of [...(text ?? "").split("\n"), ""]) {
    if (/^\s*\|/.test(line)) {
      block.push(line);
      continue;
    }
    if (block.length > 0) {
      const [first, separator = "", ...rest] = block;
      const header = cells(first);
      if (!/^\|?[\s:|-]*-[\s:|-]*$/.test(separator.trim())) fail(`${where}: a table has no "| --- |" row under its header: ${first.trim()}`);
      if (cells(separator).length !== header.length) fail(`${where}: the "| --- |" row does not match its header: ${first.trim()}`);
      // Rows are keyed by column name, so a repeated one would silently replace the cell before it.
      const names = header.map((cell) => cell.replace(/[`*_]/g, "").toLowerCase());
      const starting = (word) => names.filter((column) => column.startsWith(word)).length;
      if (new Set(names).size !== names.length || starting("grade") > 1 || starting("open") > 1) {
        fail(`${where}: a table names a column twice: ${first.trim()}`);
      }
      // Markdown reads a line straight under a table as one more row of it.
      if (line.trim() && !headingOf(line)) fail(`${where}: this line under a table needs a blank line or a "|": ${line.trim()}`);
      const rows = rest.map((row) => {
        const values = cells(row);
        if (values.length !== header.length) fail(`${where}: this row has ${values.length} cell(s), its header ${header.length}: ${row.trim()}`);
        return Object.fromEntries(values.map((cell, i) => [header[i] ?? `col${i}`, cell]));
      });
      tables.push({ heading, header, rows });
      block = [];
    }
    const next = headingOf(line);
    if (next?.level >= 2) heading = next.title;
  }
  return tables;
}

// A section that is read holds one table. A second one would add rows its reader may take as other ones.
function sectionRows(text, heading, where) {
  const tables = tablesIn(sectionOf(text, heading), where);
  if (tables.length > 1) fail(`${where}: "## ${heading}" holds more than one table`);
  return tables.flatMap((table) => table.rows);
}

// Markdown emphasis around a cell does not change what it says.
const plain = (cell) => (cell ?? "").replace(/[`*]/g, "").trim();

// The one scope a table is for, from the `## <scope>` heading above it. null when that cannot be told.
function tableScope(heading, scopes, onlyTable) {
  const words = heading.split(/[\s`*():,]+/);
  const named = scopes.filter((scope) => words.includes(scope));
  if (named.length > 0) return named.length === 1 ? named[0] : null;
  // A heading that spells a path names that scope, even when nothing else has heard of it.
  const path = words.find((word) => word.includes("/"));
  if (path) return path;
  // With several tables each heading is a scope; a lone table may go unheaded when there is one scope.
  if (!onlyTable) return plain(heading) || null;
  return scopes.length === 1 ? scopes[0] : null;
}

// The Domain / Verdict rows of applicability.md, each with its scope (a Scope column wins).
function verdictRows(text, scopes) {
  const tables = tablesIn(text, "applicability.md").filter(({ header }) => {
    const known = header.includes("Domain") && header.includes("Verdict");
    if (!known) fail(`applicability.md: a table without Domain and Verdict columns: ${header.join(" | ")}`);
    return known;
  });
  return tables.flatMap(({ heading, rows }) => {
    const scope = tableScope(heading, scopes, tables.length === 1);
    return rows
      .filter((row) => plain(row.Domain))
      .map((row) => ({ domain: plain(row.Domain), verdict: plain(row.Verdict), scope: plain(row.Scope) || scope }));
  });
}

// The domains applicability.md gives a verdict for, as workspace.md lists them.
const DOMAINS = ["ux", "frontend", "backend", "db", "security", "infra", "observability", "testing", "lint", "ai", "compliance"];

// An ID in a dedup-map.md cell, with the scope written beside it: `<ID> (<scope>)`.
const NAMED_ID = String.raw`([A-Za-z0-9][A-Za-z0-9-]*-[A-Z]+-\d{3})(?!\d)(?:\s*\(([^()]*)\))?`;

// The rows of dedup-map.md that merge findings, each as the IDs it merges and the scopes written beside
// them. The Decision column alone says whether a row merges. Only the ID cells and the ID a decision
// names are members: prose may cite a finding it does not merge.
function rollUpRows(map) {
  const rollUp = new RegExp(`^roll(?:ed)?[ -]up(?: under ${NAMED_ID})?\\.?$`, "i");
  return tablesIn(map, "dedup-map.md").flatMap(({ header, rows }) => {
    const decisionColumn = header.find((name) => /^decision$/i.test(plain(name)));
    if (!decisionColumn) {
      fail(`dedup-map.md: a table has no Decision column: ${header.join(" | ")}`);
      return [];
    }
    return rows.flatMap((row) => {
      const decision = plain(row[decisionColumn]);
      // A placeholder row, with nothing in it to decide.
      if (!Object.values(row).some((cell) => /[\p{L}\p{N}]/u.test(cell))) return [];
      if (/^keep separate\b/i.test(decision)) return [];
      if (!rollUp.test(decision)) {
        fail(`dedup-map.md: the Decision "${decision}" is not "roll up", "roll up under <ID>" or "keep separate"`);
        return [];
      }
      const named = new Map();
      for (const [name, value] of Object.entries(row)) {
        const [column, cell] = [plain(name), plain(value)];
        let found = [];
        if (/\bIDs\b/i.test(column)) found = [...cell.matchAll(new RegExp(NAMED_ID, "g"))];
        else if (/decision|canonical/i.test(column)) {
          found = [cell.match(new RegExp(`^(?:roll(?:ed)?[ -]up under )?${NAMED_ID}`, "i"))].filter(Boolean);
        }
        for (const [, id, beside] of found) {
          if (!named.has(id)) named.set(id, new Set());
          if (beside !== undefined) named.get(id).add(beside.trim());
        }
      }
      return [named];
    });
  });
}

// A finding may be left off the climb sequence only when dedup-map.md rolls it up, directly or through
// other roll-ups, with one that is on it.
function checkNothingDropped(map, findings, climb, scopes) {
  const key = (scope, id) => `${scope} ${id}`;
  let groups = [];
  const rollUps = rollUpRows(map);
  reading.rollUps = rollUps.map((named) => [...named].map(([id, beside]) => [id, ...beside]));
  for (const named of rollUps) {
    const members = [...named].flatMap(([id, beside]) => {
      const same = findings.filter((f) => f.id === id);
      // Words in brackets that are no scope are a description, not an association.
      const written = [...beside].filter((word) => scopes.has(word));
      if (written.length > 0) return same.filter((f) => written.includes(f.scope)).map((f) => key(f.scope, f.id));
      // Two scopes can share a label, and then an ID alone does not say which finding is meant.
      if (same.length > 1) fail(`dedup-map.md: ${id} is open in more than one scope; write it as "${id} (<scope>)" in its roll up row`);
      return same.length === 1 ? [key(same[0].scope, id)] : [];
    });
    const joined = groups.filter((group) => members.some((member) => group.has(member)));
    const merged = new Set([...members, ...joined.flatMap((group) => [...group])]);
    groups = [...groups.filter((group) => !joined.includes(group)), merged];
  }
  for (const f of findings) {
    if (!f.eligible || climb.some((row) => row.ID === f.id && row.Scope === f.scope)) continue;
    const onClimb = (group) => climb.some((row) => group.has(key(row.Scope, row.ID)));
    if (groups.some((group) => group.has(key(f.scope, f.id)) && onClimb(group))) continue;
    fail(`master-tracker.md: ${f.id} (scope ${f.scope}) is not on the climb sequence, and dedup-map.md does not roll it up with a finding that is`);
  }
}

function checkTracker(workspace, map, distinct) {
  if (!existsSync(join(workspace, "master-tracker.md"))) {
    fail("missing master-tracker.md");
    return;
  }
  const tracker = readRecord(workspace, "master-tracker.md");
  const byPair = new Map();
  const scopes = new Set();
  const partialPairs = new Set();
  for (const file of findingsFiles(workspace)) {
    const { scope, domain } = pathParts(workspace, file);
    const pair = `${scope} ${domain}`;
    scopes.add(scope);
    byPair.set(pair, openFindings(file).map((finding) => ({ ...finding, scope })));
    // A heading openFindings cannot read would count as no finding.
    const content = readText(file);
    for (const line of visible(content).split("\n")) {
      if (line.startsWith("## ") && !FINDING_HEADING.test(line)) fail(`audits/${scope}/${domain}: unrecognized finding heading: ${line.trim()}`);
    }
    // rerun.md keeps the older form with one more word, `<!-- pass coverage: -->`, valid.
    // Any comment that speaks of coverage counts: the safe reading of an odd one is "not finished".
    if (/<!--(?:(?!-->)[\s\S])*?\bcoverage\b/i.test(content)) partialPairs.add(pair);
  }

  const statusRows = sectionRows(tracker, "Audit status", "master-tracker.md");
  if (statusRows.length === 0) fail("master-tracker.md has no Audit status table");

  // A scope is known from the tracker, the findings folders, or the Scopes list in discovery.md.
  for (const row of statusRows) if (row.Scope) scopes.add(row.Scope);
  const discovered = (sectionOf(readRecord(workspace, "discovery.md"), "Scopes") ?? "")
    .split("\n")
    .filter((line) => line.trim())
    .flatMap((line) => {
      const scope = scopeOf(line);
      if (!scope) fail(`discovery.md: this line under ## Scopes is not "- <scope> — <path> — <shape> — <purpose>": ${line.trim()}`);
      return scope ?? [];
    });
  if (discovered.length === 0) fail("discovery.md is missing or lists no scope under ## Scopes");
  for (const scope of discovered) scopes.add(scope);
  const verdicts = verdictRows(readRecord(workspace, "applicability.md"), [...scopes]);
  if (verdicts.length === 0) fail("applicability.md is missing or has no Domain / Verdict table");
  if (verdicts.some((v) => v.scope === null)) {
    fail("applicability.md: a table cannot be tied to one scope; put each under a `## <scope>` heading");
  }
  const judged = verdicts.map((v) => `${v.scope} ${v.domain}`);
  if (new Set(judged).size !== judged.length) fail("applicability.md gives one domain two verdicts in a scope");
  // A scope in use has a verdict for every domain, or it could drop out of grading unnoticed. A scope
  // that only an archived row still names is gone.
  const active = new Set([
    ...discovered,
    ...[...byPair.keys()].map((pair) => pair.slice(0, pair.lastIndexOf(" "))),
    ...statusRows.filter((row) => row.Scope && !/archived/i.test(row.Applies ?? "")).map((row) => row.Scope),
    ...verdicts.flatMap((v) => v.scope ?? []),
  ]);
  for (const scope of active) {
    const missing = DOMAINS.filter((domain) => !verdicts.some((v) => v.domain === domain && v.scope === scope));
    if (missing.length > 0) fail(`applicability.md: scope ${scope} has no verdict for ${missing.join(", ")}`);
  }
  // Every surface that applies has a row, so that one nobody audited still reads Unaudited.
  for (const v of verdicts) {
    if (!DOMAINS.includes(v.domain)) fail(`applicability.md: "${v.domain}" is not a domain`);
    if (!/^(applies|partial|n-a)(\s*\(.*\))?$/i.test(v.verdict)) {
      fail(`applicability.md: the ${v.domain} verdict is "${v.verdict}", not applies, partial or N-A`);
      continue;
    }
    if (v.scope === null) continue;
    const rows = statusRows.filter((row) => row.Domain === v.domain && row.Scope === v.scope);
    if (/^n-a/i.test(v.verdict)) {
      // The other direction of the N-A row check below: what does not apply is neither graded nor open.
      if (rows.some((row) => !/^N-A/i.test(row.Applies ?? ""))) {
        fail(`master-tracker.md: applicability.md marks ${v.domain} N-A in ${v.scope}, but its Audit status row does not say N-A`);
      }
      const open = byPair.get(`${v.scope} ${v.domain}`)?.length ?? 0;
      if (open > 0) fail(`applicability.md marks ${v.domain} N-A in ${v.scope}, but its findings file has ${open} open finding(s)`);
      continue;
    }
    if (rows.length > 0) continue;
    fail(`master-tracker.md: applicability.md says ${v.domain} applies in ${v.scope}, but there is no Audit status row for it`);
  }
  const seen = new Set();
  const grades = [];
  for (const row of statusRows) {
    const pair = `${row.Scope} ${row.Domain}`;
    if (seen.has(pair)) fail(`master-tracker.md: ${pair} has two Audit status rows`);
    seen.add(pair);
    if (!/^(yes|partial|n-a( \(archived\))?)$/i.test(plain(row.Applies))) {
      fail(`master-tracker.md: ${pair} has Applies "${row.Applies ?? ""}", not yes, partial, N-A or N-A (archived)`);
    }
    if (/^N-A/i.test(row.Applies ?? "")) {
      // N-A takes a row out of grading, so it has to agree with applicability.md and the findings.
      // Only this scope's verdict counts. A deleted scope has no table left: rerun.md marks it archived.
      const about = verdicts.filter((v) => v.domain === row.Domain && v.scope === row.Scope);
      const unmarked = about.length === 0 && !/archived/i.test(row.Applies);
      if (unmarked || !about.every((v) => /^N-A/i.test(v.verdict))) {
        fail(`master-tracker.md: ${pair} is marked N-A, but applicability.md does not mark ${row.Domain} N-A for that scope`);
      }
      const shown = Object.entries(row).find(([key]) => key.startsWith("Grade"))?.[1] ?? "";
      if (GRADES.some((grade) => shown.includes(grade.mark) || shown.includes(grade.name))) {
        fail(`master-tracker.md: ${pair} is marked N-A, but is graded "${shown}"`);
      }
      const hidden = byPair.get(pair)?.length ?? 0;
      if (hidden > 0) fail(`master-tracker.md: ${pair} is marked N-A, but its findings file has ${hidden} open finding(s)`);
      continue;
    }
    const open = byPair.get(pair) ?? null;
    // A findings file with a coverage note was only partly checked: no readiness grade, though
    // what it did find still counts towards the overall one.
    const partial = partialPairs.has(pair);
    const found = gradeOf(open);
    const want = partial ? "❔" : found;
    const wantName = partial ? "Incomplete" : GRADES.find((grade) => grade.mark === found).name;
    grades.push(wantName);
    if (partial && (found === "🔴" || found === "🟡")) grades.push(GRADES.find((grade) => grade.mark === found).name);
    const gradeCell = Object.entries(row).find(([key]) => key.startsWith("Grade"))?.[1] ?? "";
    if (!gradeCell.startsWith(`${want} ${wantName}`)) {
      fail(`master-tracker.md: ${pair} is graded "${gradeCell}", but its findings give ${want} ${wantName}`);
    }
    if (open === null) continue;
    const eligible = open.filter((f) => f.eligible);
    const human = open.length - eligible.length;
    if (row["Eligible findings"] !== String(eligible.length)) {
      fail(`master-tracker.md: ${pair} shows ${row["Eligible findings"]} eligible finding(s), the file has ${eligible.length}`);
    }
    if (row["Human checks"] !== String(human)) {
      fail(`master-tracker.md: ${pair} shows ${row["Human checks"]} human check(s), the file has ${human}`);
    }
    const counts = ["🔴", "🟡", "🟢"].map((mark) => eligible.filter((f) => f.severity === mark).length).join(" / ");
    const countCell = Object.entries(row).find(([key]) => key.startsWith("Open"))?.[1];
    if (countCell !== counts) fail(`master-tracker.md: ${pair} shows open counts "${countCell}", the file has "${counts}"`);
  }
  for (const pair of byPair.keys()) {
    if (!seen.has(pair)) fail(`master-tracker.md: ${pair} has findings but no Audit status row`);
  }

  const overall = GRADES.find((grade) => grades.includes(grade.name));
  // A second statement of readiness, however it is written, is one a reader may believe.
  // Claims are counted, not lines: two of them can share one.
  if ((rendered(tracker).match(/overall[\s-]+readiness/gi) ?? []).length > 1) {
    fail("master-tracker.md states overall readiness more than once");
  }
  const headline = tracker.match(/^\*\*Overall readiness: ([^*]+)\*\*/m)?.[1].trim();
  if (!headline) fail("master-tracker.md has no **Overall readiness: ...** line");
  else if (overall && headline !== `${overall.mark} ${overall.name}`) {
    fail(`master-tracker.md: overall readiness is "${headline}", but the worst surface is ${overall.mark} ${overall.name}`);
  }

  const all = [...byPair.values()].flat();
  const climb = sectionRows(tracker, "Climb sequence", "master-tracker.md");
  if (climb.length !== distinct) {
    fail(`master-tracker.md: climb sequence has ${climb.length} row(s), dedup-map.md records ${distinct} distinct eligible defects`);
  }
  // A finding is named by its scope and ID together.
  const keys = climb.map((row) => `${row.Scope} ${row.ID}`);
  if (new Set(keys).size !== keys.length) fail("master-tracker.md: the climb sequence lists an ID twice");
  for (const { Scope: scope, ID: id } of climb) {
    const finding = all.find((f) => f.id === id && f.scope === scope);
    if (!finding) fail(`master-tracker.md: climb sequence lists ${id} in scope "${scope ?? ""}", which is not an open finding`);
    else if (!finding.eligible) fail(`master-tracker.md: ${id} is unverified-from-repo and belongs under Human verification required`);
  }
  checkNothingDropped(map, all, climb, scopes);
  const human = sectionRows(tracker, "Human verification required", "master-tracker.md");
  Object.assign(reading, {
    findings: all.map((f) => `${f.scope} ${f.id} ${f.severity} ${f.eligible}`).sort(),
    partial: [...partialPairs].sort(),
    scopes: discovered,
    verdicts: verdicts.map((v) => `${v.scope} ${v.domain} ${v.verdict.toLowerCase()}`),
    rows: statusRows.map((row) => `${row.Scope} ${row.Domain} ${plain(row.Applies).toLowerCase()}`),
    grades,
    headline,
    climb: keys,
    human: human.map((row) => `${row.Scope} ${row.ID}`),
  });
  for (const f of all) {
    if (!f.eligible && !human.some((row) => row.ID === f.id && row.Scope === f.scope)) {
      fail(`master-tracker.md: ${f.id} (scope ${f.scope}) is missing from Human verification required`);
    }
  }
}

const input = process.argv[2];
if (!input || process.argv.length !== 3) usage("usage: node scripts/validate-synthesis.mjs <path-to-.craftsman-or-project-root>");

const workspace = workspaceFrom(input);
const mapPath = join(workspace, "dedup-map.md");
if (!existsSync(mapPath)) {
  fail("missing dedup-map.md — semantic reconciliation cannot be assumed from findings alone");
  process.exit(process.exitCode ?? 0);
}

const map = readRecord(workspace, "dedup-map.md");
if (map.split("Raw eligible findings:").length > 2) fail("dedup-map.md has more than one summary line");
const summary = map.match(/Raw eligible findings:\s*(\d+)\s*·\s*Exact-key groups:\s*(\d+)\s*·\s*Semantic candidates reviewed:\s*(\d+)\s*·\s*Distinct eligible defects:\s*(\d+)/);
if (!summary) {
  fail("dedup-map.md is missing the required raw/exact/semantic/distinct summary line");
} else {
  const raw = Number(summary[1]);
  const semantic = Number(summary[3]);
  const actualRaw = findingsFiles(workspace).reduce((total, file) => total + openFindings(file).filter((f) => f.eligible).length, 0);
  if (raw !== actualRaw) fail(`dedup-map raw eligible count ${raw} does not match workspace count ${actualRaw}`);
  for (const name of ["Exact-key groups", "Semantic reconciliation"]) sectionRows(map, name, "dedup-map.md");
  sectionOf(map, "Attestation");
  if (!map.includes("## Semantic reconciliation")) fail("dedup-map.md is missing the Semantic reconciliation section");
  if (!map.includes("## Attestation")) fail("dedup-map.md is missing the Attestation section");
  if (raw > 1 && semantic === 0 && !/search basis.+0 candidates after review/is.test(map)) {
    fail("zero semantic candidates requires an attestation with search basis and '0 candidates after review'");
  }
  if (semantic > 0) {
    const semanticSection = sectionOf(map, "Semantic reconciliation") ?? "";
    const rows = semanticSection.split("\n").filter((line) => /^\|/.test(line) && !/^\|\s*-/.test(line)).slice(1);
    // A row counts only with all four cells: candidate IDs, evidence, decision, canonical ID or reason.
    const decided = rows.filter((line) => {
      const cells = line.trim().replace(/^\||\|$/g, "").split("|");
      return cells.length >= 4 && cells.slice(0, 4).every((cell) => /[\p{L}\p{N}]/u.test(cell));
    });
    if (decided.length < semantic) fail(`dedup-map records ${semantic} semantic candidates but only ${decided.length} complete decision row(s)`);
  }
  checkTracker(workspace, map, Number(summary[4]));
}

if (process.exitCode) process.exit(process.exitCode);
if (process.env.CRAFTSMAN_PRINT_READING) console.log(`READING ${JSON.stringify(reading)}`);
console.log(`OK: synthesis evidence and tracker grades validated for ${relative(process.cwd(), workspace) || "."}`);
