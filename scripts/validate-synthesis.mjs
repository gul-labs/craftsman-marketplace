#!/usr/bin/env node
// Read-only synthesis validator for a Craftsman workspace.
// Checks two things: the deduplication map behind the tracker's totals, and that every grade in
// the tracker is the one its findings files give. Maintainer/CI tool only — never shipped in the
// plugin. The shipped skill carries these same rules in writing, in
// plugins/craftsman/skills/craft-audit/references/synthesis.md ("Synthesis gate" and "Tracker
// check") and templates.md ("Grade rules"); keep them in step.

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

// Every finding that is still open, with what grading and counting need to know about it.
function openFindings(file) {
  const lines = readFileSync(file, "utf8").split("\n");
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

function sectionOf(text, heading) {
  const start = text.split("\n").findIndex((line) => line.startsWith(`## ${heading}`));
  if (start === -1) return null;
  const rest = text.split("\n").slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith("## "));
  return (end === -1 ? rest : rest.slice(0, end)).join("\n");
}

// Table rows of a section, as { <header>: <cell> } objects.
function tableRows(section) {
  const lines = (section ?? "").split("\n").filter((line) => /^\s*\|/.test(line));
  const cells = (line) => line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
  if (lines.length < 2) return [];
  const header = cells(lines[0]);
  return lines.slice(2).map((line) => Object.fromEntries(cells(line).map((cell, i) => [header[i] ?? `col${i}`, cell])));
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
  const tables = [];
  let heading = "";
  let block = [];
  for (const line of [...text.split("\n"), ""]) {
    if (/^\s*\|/.test(line)) {
      block.push(line);
      continue;
    }
    const rows = tableRows(block.join("\n"));
    if (rows.some((row) => "Domain" in row && "Verdict" in row)) tables.push({ heading, rows });
    block = [];
    heading = line.match(/^#{2,}\s+(.*)/)?.[1] ?? heading;
  }
  return tables.flatMap(({ heading, rows }) => {
    const scope = tableScope(heading, scopes, tables.length === 1);
    return rows
      .filter((row) => plain(row.Domain))
      .map((row) => ({ domain: plain(row.Domain), verdict: plain(row.Verdict), scope: plain(row.Scope) || scope }));
  });
}

// A finding may be left off the climb sequence only when dedup-map.md rolls it up, directly or through
// other roll-ups, with one that is on it.
function checkNothingDropped(map, findings, climb) {
  const key = (scope, id) => `${scope} ${id}`;
  let groups = [];
  for (const line of map.split("\n")) {
    if (!/^\s*\|/.test(line) || !line.split("|").some((cell) => /^\W*roll(ed)?[ -]up\b/i.test(cell.trim()))) continue;
    // Two scopes can share a label, so an ID that both use counts only for a scope the row also names.
    const words = line.split(/[\s`*():,;|·]+/).map((word) => word.replace(/\.$/, ""));
    const members = (line.match(/[A-Za-z0-9][A-Za-z0-9-]*-[A-Z]+-\d{3}/g) ?? []).flatMap((id) => {
      const same = findings.filter((f) => f.id === id);
      const meant = same.length > 1 ? same.filter((f) => words.includes(f.scope)) : same;
      return meant.map((f) => key(f.scope, f.id));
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
  const path = join(workspace, "master-tracker.md");
  if (!existsSync(path)) {
    fail("missing master-tracker.md");
    return;
  }
  const tracker = readFileSync(path, "utf8");
  const byPair = new Map();
  const scopes = new Set();
  const partialPairs = new Set();
  for (const file of findingsFiles(workspace)) {
    const { scope, domain } = pathParts(workspace, file);
    const pair = `${scope} ${domain}`;
    scopes.add(scope);
    byPair.set(pair, openFindings(file).map((finding) => ({ ...finding, scope })));
    // rerun.md keeps the older form with one more word, `<!-- pass coverage: -->`, valid.
    if (/^<!--\s*(?:[\w-]+\s+)?coverage:/m.test(readFileSync(file, "utf8"))) partialPairs.add(pair);
  }

  const statusRows = tableRows(sectionOf(tracker, "Audit status"));
  if (statusRows.length === 0) fail("master-tracker.md has no Audit status table");

  // A scope is known from the tracker, the findings folders, or the Scopes list in discovery.md.
  for (const row of statusRows) if (row.Scope) scopes.add(row.Scope);
  const discoveryPath = join(workspace, "discovery.md");
  if (existsSync(discoveryPath)) {
    for (const line of (sectionOf(readFileSync(discoveryPath, "utf8"), "Scopes") ?? "").split("\n")) {
      const scope = line.match(/^-\s+[`*]*([^\s`*:]+)/)?.[1];
      if (scope) scopes.add(scope);
    }
  }
  const applicabilityPath = join(workspace, "applicability.md");
  const verdicts = existsSync(applicabilityPath) ? verdictRows(readFileSync(applicabilityPath, "utf8"), [...scopes]) : [];
  if (verdicts.length === 0) fail("applicability.md is missing or has no Domain / Verdict table");
  if (verdicts.some((v) => v.scope === null)) {
    fail("applicability.md: a table cannot be tied to one scope; put each under a `## <scope>` heading");
  }
  // Every surface that applies has a row, so that one nobody audited still reads Unaudited.
  for (const v of verdicts) {
    if (!/^(applies|partial|n-a)\b/i.test(v.verdict)) {
      fail(`applicability.md: the ${v.domain} verdict is "${v.verdict}", not applies, partial or N-A`);
      continue;
    }
    if (/^n-a/i.test(v.verdict) || v.scope === null) continue;
    if (statusRows.some((row) => row.Domain === v.domain && row.Scope === v.scope)) continue;
    fail(`master-tracker.md: applicability.md says ${v.domain} applies in ${v.scope}, but there is no Audit status row for it`);
  }
  const seen = new Set();
  const grades = [];
  for (const row of statusRows) {
    const pair = `${row.Scope} ${row.Domain}`;
    seen.add(pair);
    if (/^N-A/i.test(row.Applies ?? "")) {
      // N-A takes a row out of grading, so it has to agree with applicability.md and the findings.
      // Only this scope's verdict counts. A deleted scope has no table left: rerun.md marks it archived.
      const about = verdicts.filter((v) => v.domain === row.Domain && v.scope === row.Scope);
      const unmarked = about.length === 0 && !/archived/i.test(row.Applies);
      if (unmarked || !about.every((v) => /^N-A/i.test(v.verdict))) {
        fail(`master-tracker.md: ${pair} is marked N-A, but applicability.md does not mark ${row.Domain} N-A for that scope`);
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
  const headline = tracker.match(/\*\*Overall readiness: ([^*]+)\*\*/)?.[1].trim();
  if (!headline) fail("master-tracker.md has no **Overall readiness: ...** line");
  else if (overall && headline !== `${overall.mark} ${overall.name}`) {
    fail(`master-tracker.md: overall readiness is "${headline}", but the worst surface is ${overall.mark} ${overall.name}`);
  }

  const all = [...byPair.values()].flat();
  const climb = tableRows(sectionOf(tracker, "Climb sequence"));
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
  checkNothingDropped(map, all, climb);
  const human = tableRows(sectionOf(tracker, "Human verification required"));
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

const map = readFileSync(mapPath, "utf8");
const summary = map.match(/Raw eligible findings:\s*(\d+)\s*·\s*Exact-key groups:\s*(\d+)\s*·\s*Semantic candidates reviewed:\s*(\d+)\s*·\s*Distinct eligible defects:\s*(\d+)/);
if (!summary) {
  fail("dedup-map.md is missing the required raw/exact/semantic/distinct summary line");
} else {
  const raw = Number(summary[1]);
  const semantic = Number(summary[3]);
  const actualRaw = findingsFiles(workspace).reduce((total, file) => total + openFindings(file).filter((f) => f.eligible).length, 0);
  if (raw !== actualRaw) fail(`dedup-map raw eligible count ${raw} does not match workspace count ${actualRaw}`);
  if (!map.includes("## Semantic reconciliation")) fail("dedup-map.md is missing the Semantic reconciliation section");
  if (!map.includes("## Attestation")) fail("dedup-map.md is missing the Attestation section");
  if (raw > 1 && semantic === 0 && !/search basis.+0 candidates after review/is.test(map)) {
    fail("zero semantic candidates requires an attestation with search basis and '0 candidates after review'");
  }
  if (semantic > 0) {
    const semanticSection = map.split("## Semantic reconciliation")[1]?.split("## Attestation")[0] ?? "";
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
console.log(`OK: synthesis evidence and tracker grades validated for ${relative(process.cwd(), workspace) || "."}`);
