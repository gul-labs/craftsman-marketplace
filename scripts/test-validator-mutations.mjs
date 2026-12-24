#!/usr/bin/env node
// Mutation test for validate-findings.mjs and validate-synthesis.mjs. It rewrites one thing at a time in
// the files they read, mostly into Markdown that looks the same to a person, and asserts that each run
// either fails or reads exactly what it read before. A second set starts from broken workspaces and
// asserts that no rewrite of the broken part makes them pass. Maintainer/CI tool only, no dependencies.

import { execFile } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const scripts = dirname(fileURLToPath(import.meta.url));
const example = process.argv[2] ?? join(scripts, "../plugins/craftsman/examples/craftsman-output/.craftsman");

// --- rewrites -------------------------------------------------------------------------------------
const marker = (mark) => (line) => mark + line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "");
const heading = (write) => (line) => line.replace(/^(#{1,6}) (.*)$/, (_, level, title) => write(level, title));
const outerPipes = (line) => line.replace(/^\|\s*|\s*\|$/g, "");
const LINE = {
  "list -": marker("- "), "list *": marker("* "), "list +": marker("+ "), "list 1.": marker("1. "), "list 1)": marker("1) "),
  "indent 1": (l) => ` ${l}`, "indent 3": (l) => `   ${l}`, "indent 4": (l) => `    ${l}`,
  "heading two spaces": heading((h, t) => `${h}  ${t}`),
  "heading closing #": heading((h, t) => `${h} ${t} #`),
  "heading indented": heading((h, t) => ` ${h} ${t}`),
  "heading deeper": heading((h, t) => `#${h} ${t}`),
  "heading shallower": heading((h, t) => `${h.slice(1) || "##"} ${t}`),
  "heading underlined": heading((h, t) => `${t}\n---`),
  "heading name in **": heading((h, t) => `${h} **${t}**`),
  "heading name in __": heading((h, t) => `${h} __${t}__`),
  "heading name in _": heading((h, t) => `${h} _${t}_`),
  "heading name in code": heading((h, t) => `${h} \`${t}\``),
  "heading name as link": heading((h, t) => `${h} [${t}](#x)`),
  "heading name in <b>": heading((h, t) => `${h} <b>${t}</b>`),
  "heading numbered and deeper": heading((h, t) => `#${h} 2. ${t}`),
  "heading numbered and shallower": heading((h, t) => `${h.slice(1) || "##"} 2) ${t}`),
  "heading two levels deeper": heading((h, t) => `##${h} ${t}`),
  "bold as __": (l) => l.replaceAll("**", "__"),
  "bold as italic": (l) => l.replaceAll("**", "*"),
  "colon outside the bold": (l) => l.replace(/:\*\*/, "**:"),
  "colon removed": (l) => l.replace(/:\*\*/, "**"),
  "colon as an em dash": (l) => l.replace(/:\*\*/, "** —"),
  "colon as a hyphen": (l) => l.replace(/:\*\*/, "** -"),
  "label plain, no colon": (l) => l.replace(/^\*\*([^*]+):\*\*/, "$1"),
  "label plain with a dash": (l) => l.replace(/^\*\*([^*]+):\*\*/, "$1 -"),
  "bold ends at the colon": (l) => l.replace(/\*\*([^*:]+): ([^*]+)\*\*/, "**$1:** $2"),
  "bold removed": (l) => l.replaceAll("**", ""),
  "bold added": (l) => (l.startsWith("|") ? l.replace(/\| ([^|]+?) \|/, "| **$1** |") : l),
  "no outer pipes": (l) => (l.startsWith("|") ? outerPipes(l) : l),
  "cells padded": (l) => (l.startsWith("|") ? l.replaceAll("|", "  |  ").trim() : l),
  "cells tight": (l) => (l.startsWith("|") ? l.replace(/\s*\|\s*/g, "|") : l),
  "block quote": (l) => `> ${l}`,
  "tab for space": (l) => l.replace(" ", "\t"),
  "tabs for spaces": (l) => l.replaceAll(" ", "\t"),
  "trailing spaces": (l) => `${l}   `,
  "wrapped at the first space": (l) => l.replace(/(?<=\S) /, "\n"),
  "wrapped at the last space": (l) => l.replace(/ (?=\S+$)/, "\n"),
  "doubled, space": (l) => `${l} ${l}`,
  "doubled, <br>": (l) => `${l}<br>${l}`,
  "<span> around": (l) => `<span>${l}</span>`,
  "entity for a space": (l) => l.replace(/(?<=\S) /, "&nbsp;"),
};
const NUMBERINGS = ["1.", "2)", "2.1", "II.", "(a)"];
for (const number of NUMBERINGS) LINE[`heading numbered ${number}`] = heading((h, t) => `${h} ${number} ${t}`);
// A comment is not shown, so what stands beside one reads as if it were not there.
Object.assign(LINE, {
  "a comment before it": (l) => `<!-- note --> ${l}`,
  "a two-line comment before it": (l) => `<!-- a\nnote --> ${l}`,
  "a comment after it": (l) => `${l} <!-- note -->`,
});
// A link or image reads as its text, so a label inside one is still a label to a reader.
Object.assign(LINE, {
  "label as link text": (l) => l.replace(/^\*\*([^*]+):\*\*/, "**[$1](x.md):**"),
  "label as a link": (l) => l.replace(/^\*\*([^*]+):\*\*/, "[$1](x.md):"),
  "label as reference link text": (l) => l.replace(/^\*\*([^*]+):\*\*/, "**[$1][r]:**"),
  "nothing between label and value": (l) => l.replace(/:\*\* /, ":**"),
  "a hyphen stuck to the label": (l) => l.replace(/:\*\* /, ":**-"),
  "emphasis splits the label word": (l) => l.replace(/^\*\*([^*]{4})([^*]+):\*\*/, "**$1**$2:"),
});
// Each separator the formats use, written as each of the others.
const SEPARATORS = { "an em dash": " — ", "an en dash": " – ", "a hyphen": " - ", "a colon": ": " };
for (const [from, was] of [...Object.entries(SEPARATORS), ["a middle dot", " · "]]) {
  for (const [to, write] of Object.entries(SEPARATORS)) if (was !== write) LINE[`${from} as ${to}`] = (l) => l.replaceAll(was, write);
}

// The ways a label that changes a grade can be written other than as the format writes it: each mark
// between it and its value, inside each way of marking the label.
const MARKS = [":", " =", " ->", " |", "", " —", " -", " =>"];
const SHAPES = [
  (label, mark, value) => `**${label}**${mark} ${value}`,
  (label, mark, value) => `**${label}${mark} ${value}**`,
  (label, mark, value) => `${label}${mark} ${value}`,
  (label, mark, value) => `__${label.toLowerCase()}__${mark} ${value}`,
  (label, mark, value) => `\`${label}\`${mark} ${value}`,
  (label, mark, value) => `[${label}](x.md)${mark} ${value}`,
  // The word split by markup.
  (label, mark, value) => `**${label.slice(0, 6)}**${label.slice(6)}${mark} ${value}`,
  (label, mark, value) => `[${label.slice(0, 6)}](x.md)${label.slice(6)}${mark} ${value}`,
];
const labelForms = (label, value) => [
  ...SHAPES.flatMap((shape) => MARKS.map((mark) => shape(label, mark, value))),
  `**${label.toLowerCase()}:** ${value}`, `${label.replace("-", "_")} = ${value}`,
];
// A reserved word wrapped onto the next line at each place inside it, over three lines, and over a blank one.
const RESERVED = ["Confidence", "Deployment-state", "Fix-attempt", "Last-checked", "Fingerprint"];
const WRAPPED = RESERVED.flatMap((word) => [
  ...Array.from({ length: word.length - 1 }, (_, i) => `${word.slice(0, i + 1)}\n${word.slice(i + 1)}`),
  `${word.slice(0, 3)}\n${word.slice(3, 6)}\n${word.slice(6)}`,
  `${word.slice(0, 4)}\n\n${word.slice(4)}`,
]);
const GRADING_FORMS = [...labelForms("Deployment-state", "pending (x)"), ...labelForms("Confidence", "unverified-from-repo")];

// A second statement put on the same line, which no rewrite of a good workspace may get away with.
const JOINS = { "a space": " ", "<br>": "<br>", "<br/>": " <br/> ", "a <span>": "<span></span>" };
// `deep` adds the other forms, which tell nothing new on a second line of the same kind.
function* appended(line, section, file, deep) {
  const extra = [];
  // Other punctuation is tried after a space only: the other joins are raw HTML, which fails anyway.
  const spaced = [];
  if (line.includes("Overall readiness")) {
    extra.push(["claim", "**Overall readiness: 🟢 Solid**"]);
    spaced.push(["claim", "**Overall readiness**: 🟢 Solid"], ["claim", "Overall readiness - 🟢 Solid"]);
  }
  if (file.endsWith("discovery.md") && section === "## Scopes" && line.startsWith("- ")) {
    extra.push(["scope", "- `apps/ghost` — apps/ghost — spa — x"]);
    for (const separator of Object.values(SEPARATORS)) {
      spaced.push(["scope", `- [apps/ghost](x)${separator}x`], ["scope", `- apps/ghost${separator}x`], ["scope", `- \`apps/ghost\`${separator}apps/ghost${separator}spa`]);
    }
    spaced.push(["scope", "2. apps/ghost — x"], ["scope", "2. apps/ghost: x"]);
    for (const mark of ["-", "*", "+"]) spaced.push(["scope", `${mark} apps/ghost — apps/ghost — spa — x`], ["scope", `${mark} apps/ghost: apps/ghost, spa`]);
  }
  if (line.startsWith("|") && (file.endsWith("applicability.md") || READ_SECTIONS.test(section))) extra.push(["row", line]);
  if (file.endsWith("findings.md") && /^\*\*[^*]+:\*\*/.test(line)) {
    extra.push(["label", "**Deployment-state:** pending (x)"], ["label", "**Confidence:** unverified-from-repo"]);
    spaced.push(["label", "<!-- x --> **Deployment-state:** pending (x)"]);
    for (const form of GRADING_FORMS) spaced.push(["label", form]);
  }
  if (!deep) return;
  for (const [what, added] of spaced) yield { name: `${what} in another form appended`, text: `${line} ${added}` };
  // The same with the list mark of both entries changed together.
  if (file.endsWith("discovery.md") && section === "## Scopes" && line.startsWith("- ")) {
    for (const mark of ["*", "+"]) yield { name: "two entries under another list mark", text: `${mark}${line.slice(1)} ${mark} apps/ghost — apps/ghost — spa — x` };
  }
  // The same on a line of its own.
  for (const [what, added] of spaced) if (what === "label" && !added.startsWith("<!--")) yield { name: "label in another form on its own line", text: `${line}\n${added}` };
  if (spaced.some(([what]) => what === "label")) {
    for (const word of WRAPPED) {
      yield { name: "label word wrapped on its own lines", text: `${line}\n**${word}:** pending (x)` };
      yield { name: "label word wrapped after other text", text: `${line} ${word}: pending (x)` };
    }
    yield { name: "label word wrapped in a comment", text: `${line}\n<!-- ${WRAPPED[0]}: x -->` };
  }
  // And inside a comment, where no reader sees it.
  if (spaced.some(([what]) => what === "label")) {
    for (const form of GRADING_FORMS) yield { name: "label in another form in a comment", text: `${line}\n<!-- ${form} -->` };
  }
  for (const [what, added] of extra) {
    for (const [how, join] of Object.entries(JOINS)) {
      yield { name: `${what} appended after ${how}`, text: `${line}${join}${added}` };
    }
  }
}
const WHOLE = { "CRLF": (t) => t.replaceAll("\n", "\r\n"), "byte-order mark": (t) => `\uFEFF${t}` };

// The line ranges that hold a table or a "## " section, as [start, end).
function blocks(lines, starts, continues) {
  const out = [];
  lines.forEach((line, i) => {
    if (!starts(line, lines[i - 1] ?? "")) return;
    let end = i + 1;
    while (end < lines.length && continues(lines[end])) end++;
    out.push([i, end]);
  });
  return out;
}
const tables = (lines) => blocks(lines, (l, before) => l.startsWith("|") && !before.startsWith("|"), (l) => l.startsWith("|"));
const sections = (lines) => blocks(lines, (l) => l.startsWith("## "), (l) => !l.startsWith("## "));
const splice = (lines, start, end, next) => [...lines.slice(0, start), ...next, ...lines.slice(end)].join("\n");

// The sections a reader would take a second copy of as a second statement.
const READ_SECTIONS = /^## (Scopes|Audit status|Climb sequence|Human verification required|Exact-key groups|Semantic reconciliation|Attestation)|^## .+ · severity /;
const READ_TABLES = /^\| (Scope \| Domain|# \| ID|ID \| Scope \| Severity|Domain \||Candidate IDs|Evidence key)/;

// Every rewrite of one file, as { name, text, mustFail }. `only` limits it to the lines it names.
function* rewrites(file, text, only, together, deep) {
  const lines = text.split("\n");
  const wanted = (i) => !only || only(lines[i], i, lines);
  const picked = lines.flatMap((line, i) => (line.trim() && wanted(i) ? [i] : []));
  for (const [name, change] of Object.entries(LINE)) {
    for (const i of picked) yield { name, at: i + 1, text: splice(lines, i, i + 1, [change(lines[i])]) };
    // The same rewrite applied to all of those lines at once.
    if (together) yield { name, at: "all", text: lines.map((line, i) => (picked.includes(i) ? change(line) : line)).join("\n") };
  }
  for (const i of picked) {
    const section = lines.slice(0, i + 1).findLast((line) => line.startsWith("## ")) ?? "";
    for (const extra of appended(lines[i], section, file, !deep || deep(lines[i], i, lines))) {
      yield { name: extra.name, at: i + 1, text: splice(lines, i, i + 1, [extra.text]), mustFail: true };
    }
    // A heading left at the end of the line above it.
    const above = lines.slice(0, i).findLastIndex((line) => line.trim());
    if (above >= 0 && /^#{1,6} /.test(lines[i])) {
      for (const name of [null, ...NUMBERINGS.map((number) => `heading numbered ${number}`), "heading deeper", "heading shallower", "heading name in code"]) {
        const joined = `${lines[above]} ${name ? LINE[name](lines[i]) : lines[i]}`;
        yield { name: "heading joined to the line above", at: i + 1, text: splice(lines, above, i + 1, [joined]) };
      }
    }
    // Two lines that hold something, run together.
    if (lines[i + 1]?.trim()) yield { name: "next line joined by <br>", at: i + 1, text: splice(lines, i, i + 2, [`${lines[i]}<br>${lines[i + 1]}`]) };
  }
  for (const [name, change] of Object.entries(WHOLE)) yield { name, at: "file", text: change(text) };
  for (const [start, end] of tables(lines)) {
    if (!picked.some((i) => i >= start && i < end)) continue;
    const block = lines.slice(start, end);
    for (const name of ["no outer pipes", "block quote", "list 1)", "indent 4"]) {
      yield { name: `${name} (table)`, at: start + 1, text: splice(lines, start, end, block.map(LINE[name])) };
    }
    if (!READ_TABLES.test(block[0])) continue;
    // Repeat each column in turn, with other values in the copy.
    const cells = block[0].split("|").slice(1, -1);
    for (const cell of cells) {
      const extra = block.map((line, i) => `${line} ${i === 0 ? cell.trim() : i === 1 ? "---" : "N-A"} |`);
      yield { name: "duplicated header cell", at: start + 1, text: splice(lines, start, end, extra), mustFail: true };
    }
    const copy = `\n\n${block.join("\n")}`;
    yield { name: "duplicated table", at: start + 1, text: splice(lines, end, end, copy.split("\n")), mustFail: true };
  }
  for (const [start, end] of sections(lines)) {
    if (!READ_SECTIONS.test(lines[start]) || !picked.some((i) => i >= start && i < end)) continue;
    const [first, ...rest] = lines.slice(start, end);
    const variants = Object.keys(LINE).filter((name) => name.startsWith("heading ") && !name.endsWith("underlined"));
    for (const name of [null, ...variants]) {
      const copy = [name ? LINE[name](first) : first, ...rest].join("\n");
      yield { name: "duplicated section", at: start + 1, text: `${text}\n${copy}`, mustFail: true };
    }
  }
}

// --- running --------------------------------------------------------------------------------------
const scratch = mkdtempSync(join(tmpdir(), "craftsman-mutations-"));
process.on("exit", () => rmSync(scratch, { recursive: true, force: true }));

const run = (script, workspace) =>
  new Promise((done) => {
    const env = { ...process.env, CRAFTSMAN_PRINT_READING: "1" };
    execFile(process.execPath, [join(scripts, script), workspace], { env }, (error, stdout, stderr) =>
      done({ passed: !error, out: stdout.replaceAll(relative(process.cwd(), workspace), "."), err: stderr }),
    );
  });

// Passes only if both validators do. The reading is what they printed.
async function validate(workspace, findings = true) {
  const results = await Promise.all(
    [...(findings ? ["validate-findings.mjs"] : []), "validate-synthesis.mjs"].map((script) => run(script, workspace)),
  );
  return { passed: results.every((r) => r.passed), reading: results.at(-1).out, findingsReading: findings ? results[0].out : null, err: results.map((r) => r.err).join("") };
}

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const READ_FILES = /(^|\/)(applicability|dedup-map|master-tracker|discovery)\.md$|\/findings\.md$/;

let copies = 0;
function copyOf(workspace) {
  const dir = join(scratch, `w${copies++}`, ".craftsman");
  cpSync(workspace, dir, { recursive: true });
  return dir;
}

const tally = new Map();
const defects = [];
function record(name, outcome) {
  const row = tally.get(name) ?? { loud: 0, identical: 0, open: 0 };
  row[outcome]++;
  tally.set(name, row);
}

// Run the jobs on private copies of the workspace, one copy per worker.
async function sweep(workspace, jobs, judge) {
  const workers = Math.max(2, Math.min(8, availableParallelism()));
  let next = 0;
  await Promise.all(
    Array.from({ length: workers }, async () => {
      const dir = copyOf(workspace);
      while (next < jobs.length) {
        const job = jobs[next++];
        const path = join(dir, job.file);
        const before = readFileSync(path, "utf8");
        writeFileSync(path, job.text);
        judge(job, await validate(dir, job.file.endsWith("findings.md")));
        writeFileSync(path, before);
      }
    }),
  );
}

function jobsFor(workspace, file, only, together, deep) {
  const text = readFileSync(join(workspace, file), "utf8");
  return [...rewrites(file, text, only, together, deep)].filter((m) => m.text !== text).map((m) => ({ ...m, file }));
}

// Unless FULL=1, a good workspace has only the first and last line of each kind rewritten. Those lines
// alone get the other forms appended in either run.
function sample(workspace, files) {
  const kinds = new Map();
  for (const file of files) {
    const lines = readFileSync(join(workspace, file), "utf8").split("\n");
    let section = "";
    lines.forEach((line, i) => {
      if (!line.trim()) return;
      if (line.startsWith("## ") && !file.endsWith("findings.md")) section = line;
      if (line.includes("Overall readiness")) kinds.set("claim", [{ file, i }]);
      let kind = line.match(/^(#+ |\*\*[^*]+:\*\*|> |\s*[-*+] |\d+\. )/)?.[0] ?? "text";
      if (line.startsWith("|")) kind = /^\|[\s:|-]+$/.test(line) ? "divider" : /^\|[\s:|-]+$/.test(lines[i + 1] ?? "") ? "header" : "row";
      const key = `${file.split("/").at(-1)} ${section} ${kind}`;
      kinds.set(key, [kinds.get(key)?.[0] ?? { file, i }, { file, i }]);
    });
  }
  const chosen = new Set([...kinds.values()].flat().map(({ file, i }) => `${file}:${i}`));
  const first = (file) => (_, i) => chosen.has(`${file}:${i}`);
  return { deep: first, only: (file) => (process.env.FULL ? undefined : first(file)) };
}

// Every rewrite of a good workspace fails or reads the same.
async function equivalence(label, workspace) {
  const base = await validate(copyOf(workspace));
  if (!base.passed) throw new Error(`${label}: the unmutated workspace does not pass\n${base.err}`);
  const files = walk(workspace).map((path) => relative(workspace, path)).filter((path) => READ_FILES.test(path));
  const { only, deep } = sample(workspace, files);
  await sweep(workspace, files.flatMap((file) => jobsFor(workspace, file, only(file), false, deep(file))), (job, got) => {
    const same = got.reading === base.reading && (got.findingsReading === null || got.findingsReading === base.findingsReading);
    if (!got.passed) record(job.name, "loud");
    else if (same && !job.mustFail) record(job.name, "identical");
    else {
      record(job.name, "open");
      defects.push(`${label}: ${job.file}:${job.at} ${job.name} passes${same ? "" : " with another reading"}`);
    }
  });
}

// A broken workspace stays broken however its broken part is rewritten.
async function hidden(label, workspace, file, only) {
  if ((await validate(copyOf(workspace))).passed) throw new Error(`${label}: this workspace should fail before any rewrite`);
  await sweep(workspace, jobsFor(workspace, file, only, true), (job, got) => {
    record(job.name, got.passed ? "open" : "loud");
    if (got.passed) defects.push(`${label}: ${job.file}:${job.at} ${job.name} hides it`);
  });
}

// --- workspaces -----------------------------------------------------------------------------------
function derive(from, edits) {
  const dir = copyOf(from);
  for (const [file, edit] of Object.entries(edits)) {
    const path = join(dir, file);
    mkdirSync(dirname(path), { recursive: true });
    let text = "";
    try {
      text = readFileSync(path, "utf8");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    const next = edit(text);
    if (next === text) throw new Error(`the edit of ${file} changed nothing: the example has moved on`);
    writeFileSync(path, next);
  }
  return dir;
}
const after = (pattern, added) => (text) => text.replace(pattern, (found) => `${found}\n${added}`);

const SCOPE = "- `apps/admin` — `apps/admin` — single-page app — the staff console";
const DOMAINS = ["ux", "frontend", "backend", "db", "security", "infra", "observability", "testing", "lint", "ai", "compliance"];
const TABLE = [
  "| Domain | Verdict | Capability evidence | Sections that run / are skipped | Reason |",
  "| --- | --- | --- | --- | --- |",
  ...DOMAINS.map((d) => `| ${d} | ${d === "security" ? "applies" : "N-A"} | x | all | y |`),
].join("\n");
const ROW = "| apps/admin | security | yes | ✅ | 1 | 0 | 2026-12-14 | 1 / 0 / 0 | 🔴 Blocked · 1 blocker to 🟢 |";
const red = (id, scope, extra = "", status = "open") =>
  [
    `## ${id} · severity 🔴 · status ${status}`,
    "**What breaks (plain language):** Anyone can read every invoice.",
    "**Technical:** No access check.",
    "**Fix:** Check the caller.",
    `**Fingerprint:** \`scope=${scope} · domain=security · class=planted · resource=GET /x\``,
    "**Last-checked:** 2026-12-14 · a1bec8f",
    ...(extra ? [extra] : []),
  ].join("\n");
const ADMIN_FINDINGS = "audits/apps/admin/security/findings.md";
const stamp = "# Security Findings — apps/admin\n\n> Generated: 2026-12-14 · commit a1bec8f · driven by craft-security · scope: apps/admin\n\n";

// The example with a second scope that holds a red finding.
const planted = derive(example, {
  "discovery.md": after(/^- `root` .*$/m, SCOPE),
  "applicability.md": (t) => `${t.replace("| Domain |", "## root\n\n| Domain |")}\n## apps/admin\n\n${TABLE}\n`,
  "master-tracker.md": (t) =>
    after(/^\| root \| ai \| N-A .*$/m, ROW)(
      after(/^\| 26 \| .*$/m, "| 27 | apps-admin-SEC-001 | apps/admin | Anyone can read every invoice | 🔴 | 1 | staff | open |")(t),
    ),
  "dedup-map.md": (t) => t.replace("Raw eligible findings: 26", "Raw eligible findings: 27").replace("Distinct eligible defects: 26", "Distinct eligible defects: 27"),
  [ADMIN_FINDINGS]: () => `${stamp}${red("apps-admin-SEC-001", "apps/admin")}\n`,
});

await equivalence("example", example);
await equivalence("planted", planted);

const mentions = (word) => (line) => line.includes(word);
const from = (first) => (_, i, lines) => i >= lines.indexOf(first);
const fromLast = (first) => (_, i, lines) => i >= lines.lastIndexOf(first);
// The second scope is named in one place only.
await hidden("scope only in discovery.md", derive(example, { "discovery.md": after(/^- `root` .*$/m, SCOPE) }), "discovery.md", mentions("apps/admin"));
await hidden("scope only in a second Scopes section", derive(example, { "discovery.md": (t) => `${t}\n## Scopes\n${SCOPE}\n` }), "discovery.md", fromLast("## Scopes"));
await hidden("scope only in a numbered third-level Scopes section", derive(example, { "discovery.md": (t) => `${t}\n### 2. Scopes\n${SCOPE}\n` }), "discovery.md", fromLast("### 2. Scopes"));
await hidden("scope only under a Scopes heading left on the line above", derive(example, { "discovery.md": (t) => `${t}\nLint only. ## Scopes\n${SCOPE}\n` }), "discovery.md", fromLast("Lint only. ## Scopes"));
await hidden("scope only in a second Scopes section under a comment", derive(example, { "discovery.md": (t) => `${t}\n<!-- x --> ## Scopes\n${SCOPE}\n` }), "discovery.md", fromLast("<!-- x --> ## Scopes"));
await hidden(
  "scope only in applicability.md",
  derive(example, { "applicability.md": (t) => `${t.replace("| Domain |", "## root\n\n| Domain |")}\n## apps/admin\n\n${TABLE}\n` }),
  "applicability.md",
  from("## apps/admin"),
);
const NARROW = ["| Domain | Verdict |", "| --- | --- |", ...DOMAINS.map((d) => `| ${d} | ${d === "security" ? "applies" : "N-A"} |`)].join("\n");
await hidden(
  "scope only in a two-column table",
  derive(example, { "applicability.md": (t) => `${t.replace("| Domain |", "## root\n\n| Domain |")}\n## apps/admin\n\n${NARROW}\n` }),
  "applicability.md",
  from("## apps/admin"),
);
await hidden("scope only in the status table", derive(example, { "master-tracker.md": after(/^\| root \| ai \| N-A .*$/m, ROW) }), "master-tracker.md", mentions("apps/admin"));

// A red finding, or what keeps a grade from being Solid, written once.
const SECURITY = "audits/root/security/findings.md";
const unlisted = red("root-SEC-090", "root");
await hidden("red finding the tracker leaves out", derive(example, { [SECURITY]: (t) => `${t}\n${unlisted}\n` }), SECURITY, from("## root-SEC-090 · severity 🔴 · status open"));
const pending = red("root-SEC-091", "root", "**Deployment-state:** pending (not deployed)", "fixed");
await hidden("red finding fixed but not deployed", derive(example, { [SECURITY]: (t) => `${t}\n${pending}\n` }), SECURITY, mentions("**Deployment-state:** pending"));
await hidden("second readiness claim", derive(example, { "master-tracker.md": (t) => `${t}\n**Overall readiness: 🟢 Solid**\n` }), "master-tracker.md", mentions("🟢 Solid**"));
await hidden(
  "coverage note on a graded area",
  derive(planted, { [ADMIN_FINDINGS]: (t) => t.replace("scope: apps/admin\n", "scope: apps/admin\n<!-- coverage: checked A; B not reached -->\n") }),
  ADMIN_FINDINGS,
  mentions("coverage:"),
);

let total = { loud: 0, identical: 0, open: 0 };
console.log("rewrite | fails | read identically | OPEN");
for (const [name, row] of [...tally].sort()) {
  console.log(`${name} | ${row.loud} | ${row.identical} | ${row.open}`);
  for (const key of Object.keys(total)) total[key] += row[key];
}
for (const defect of defects.slice(0, Number(process.env.SHOW_DEFECTS ?? 40))) console.error(`FAIL: ${defect}`);
console.log(`${defects.length === 0 ? "PASS" : "FAIL"}: ${total.loud} rewrites fail, ${total.identical} read identically, ${total.open} left open`);
process.exitCode = defects.length === 0 ? 0 : 1;
