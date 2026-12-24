#!/usr/bin/env node
// Mechanical validator for craftsman `.craftsman/audits/<scope>/<domain>/findings.md` files.
//
// Maintainer/CI tool only — never shipped in the plugin (the Claude plugin directory accepts
// no executables). The shipped skill carries these same rules as a written checklist Claude
// applies by reading the files; keep the two in step.
// Authoritative spec, both under plugins/craftsman/skills/craft-audit/references/ —
//   - workspace.md, "Canonical findings.md emission format" (heading grammar, required labels,
//     optional Confidence/Deployment-state/Fix-attempt trailing labels, forbidden shapes)
//   - findings-gate.md (the written checklist this script mirrors)
// This script is read-only: it never rewrites, normalizes, or repairs a findings.md file.
//
// Labels. A label that starts a line has a space or nothing after it. The words confidence, deployment
// state, fix attempt, last checked and fingerprint are reserved: outside fenced code and code spans, what
// follows the label must not spell them in its letters and digits, up to the next label, line breaks and
// blank lines removed, comments included. So "**Technical:** the fix attempt failed" fails, as intended: write it another way or quote
// it in code. Technical, Fix and What breaks are ordinary words: elsewhere they fail only when written as
// a label, emphasised with a colon.
//
// Limit: it does not detect content deliberately packed inside another field's free text, where a
// reader would see it as part of that field. Nor a label spelled with look-alike characters, split by
// other words, quoted in code together with its value, split between a code span and the text beside it
// (`Deployment` state: pending), or written through a renderer feature this script does not model. And a finding whose Deployment-state is left out altogether cannot be told from one
// that never needed it.
//
// Checks implemented (all six from the spec):
//   1. Every finding heading matches the canonical `## ` heading grammar (severity + status,
//      non-empty wontfix reason / merged-into ID).
//   2. Per finding block: exactly one of each required label, in order — What breaks (plain
//      language), Technical, Fix, Fingerprint, Last-checked. Fingerprint and Last-checked value
//      grammar. Optional trailing Confidence (one value from a fixed set, absent = verified) then
//      optional repeatable Fix-attempt lines, in that order after Last-checked.
//   3. No `###` (or otherwise non-canonical) finding-shaped headings anywhere in the file.
//   4. No body bullets `- **Severity:**` / `- **Status:**` (those live in the heading only).
//   5. Every file carries the header stamp. A file with the stamp and zero findings is valid.
//   6. Path binding: for `audits/<scope>/<domain>/findings.md`, every finding's Fingerprint
//      `scope=`/`domain=` match the directory path, and the heading's scopeLabel/DOMAINCODE match
//      too (scopeLabel = scope.replaceAll('/', '-'), DOMAINCODE from the domain-code table below,
//      sourced from workspace.md — not invented here).
//
// Invocation:
//   node scripts/validate-findings.mjs <path-to-.craftsman-or-project-root>
// Accepts either the `.craftsman` directory itself or the project root that contains it.
//
// Exit codes: 0 = every file passed. 1 = at least one file failed a check. 2 = usage/IO error
// (no workspace found, unreadable path, etc).

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";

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

// ---------------------------------------------------------------------------
// Domain-code table — mirrors the table under "Finding identity" in workspace.md. The
// regexes below derive from it.
// ---------------------------------------------------------------------------
const DOMAIN_CODES = {
  ux: "UX",
  frontend: "FE",
  backend: "BE",
  db: "DB",
  security: "SEC",
  infra: "INFRA",
  observability: "OBS",
  testing: "TEST",
  lint: "LINT",
  ai: "AI",
  compliance: "COMP",
};
const DOMAIN_CODE_ALTERNATION = Object.values(DOMAIN_CODES).join("|");

// Canonical heading grammar (check 1). Full-line, column-0 `## `.
const HEADING_RE = new RegExp(
  `^## ([A-Za-z0-9][A-Za-z0-9-]*)-(${DOMAIN_CODE_ALTERNATION})-(\\d{3}) · severity ([🔴🟡🟢]) · status (open|fixed|regressed|wontfix \\(.*\\S.*\\)|fixed \\(merged into .*\\S.*\\))$`,
  "u",
);

// Finding-shaped heading detector, for rejecting non-canonical Markdown headings (check 3).
// A bare ID-shaped line is ordinary prose unless it has Markdown heading structure; rejecting it
// makes a sentence such as "root-INFRA-002, ..." a false positive.
const FINDING_SHAPED_RE = new RegExp(
  `severity\\s*[🔴🟡🟢]|status\\s+(open|fixed|regressed|wontfix)|-(${DOMAIN_CODE_ALTERNATION})-\\d{3}\\b`,
  "iu",
);

const REQUIRED_LABELS = [
  "**What breaks (plain language):**",
  "**Technical:**",
  "**Fix:**",
  "**Fingerprint:**",
  "**Last-checked:**",
];

const CONFIDENCE_LABEL = "**Confidence:**";
const DEPLOYMENT_STATE_LABEL = "**Deployment-state:**";
const FIX_ATTEMPT_LABEL = "**Fix-attempt:**";
const CONFIDENCE_VALUES = new Set(["verified", "inferred", "unverified-from-repo"]);
const DEPLOYMENT_STATE_RE = /^(active|not-applicable|unverified-from-repo|pending \(.+\))$/;
// Date, identity, then what changed. Same grammar as check-invariants.mjs; keep the two in step.
const FIX_ATTEMPT_LINE_RE = /^\*\*Fix-attempt:\*\* \d{4}-\d{2}-\d{2} · (working-tree|[0-9a-f]{7,40}) · .+/;

const FP_RE = /`scope=([^·`]+)\s*·\s*domain=([^·`]+)\s*·\s*class=([^·`]+)\s*·\s*resource=([^`]+)`/;
const LAST_CHECKED_RE = /^\d{4}-\d{2}-\d{2} · ([0-9a-f]{4,40}|none \(no git\))$/;

// File header stamp (check 5): "> Generated: <date> · commit <sha|...> · driven by craft-<domain> · scope: <path>"
const HEADER_STAMP_RE = /^> Generated: .+ · commit .+ · driven by (.+) · scope: (.+?)\s*$/m;

const SEVERITY_ORDER = ["🔴", "🟡", "🟢"];
const STATUS_ORDER = ["open", "fixed", "regressed", "wontfix", "fixed (merged)"];

// ---------------------------------------------------------------------------
// Errors are collected as { line, message } and printed as <relative-path>:<line>: <message>
// ---------------------------------------------------------------------------

function usageError(message) {
  console.error(`FAIL: ${message}`);
  process.exit(2);
}

function resolveWorkspaceDir(inputPath) {
  const resolved = inputPath;
  if (!existsSync(resolved)) {
    usageError(`path does not exist: ${resolved}`);
  }
  let st;
  try {
    st = statSync(resolved);
  } catch (err) {
    usageError(`could not stat ${resolved}: ${err.message}`);
  }
  if (!st.isDirectory()) {
    usageError(`not a directory: ${resolved}`);
  }
  // Accept either the `.craftsman` directory itself, or a project root containing it.
  if (existsSync(join(resolved, "audits"))) {
    return resolved;
  }
  const nested = join(resolved, ".craftsman");
  if (existsSync(nested) && existsSync(join(nested, "audits"))) {
    return nested;
  }
  usageError(
    `no .craftsman workspace found at ${resolved} (expected ${resolved}/audits or ${resolved}/.craftsman/audits)`,
  );
}

// Walk `audits/` and find every findings.md, recording its (scope, domain) from the path —
// scope may contain slashes, so we walk the tree rather than assuming a fixed depth.
function findFindingsFiles(workspaceDir) {
  const auditsDir = join(workspaceDir, "audits");
  const results = [];
  if (!existsSync(auditsDir)) return results;

  // Recursively collect every findings.md under audits/, then derive scope/domain from the path
  // relative to auditsDir: <scope...>/<domain>/findings.md.
  // Any readdirSync failure (permission denied, race with deletion, etc.) must surface rather
  // than being silently skipped — a partial scan that reports success is worse than a hard stop.
  const walk = (dir) => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch (err) {
      throw new Error(`could not read directory ${dir}: ${err.message}`);
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name === "findings.md") {
        const relParts = relative(auditsDir, full).split(sep);
        // relParts = [...scopeParts, domain, "findings.md"]
        if (relParts.length < 3) continue; // not a valid <scope>/<domain>/findings.md shape
        const domain = relParts[relParts.length - 2];
        const scope = relParts.slice(0, -2).join("/");
        results.push({ path: full, scope, domain });
      }
    }
  };
  walk(auditsDir);
  return results;
}

// Compute the 1-based line number of a given character offset in `content`.
function lineNumberAt(content, offset) {
  let line = 1;
  for (let i = 0; i < offset && i < content.length; i++) {
    if (content[i] === "\n") line++;
  }
  return line;
}

function unwrapMarkdownContainers(line) {
  let s = line;
  for (let guard = 0; guard < 12; guard++) {
    let next = s.replace(/^\s+/, "");
    next = next.replace(/^(?:> ?)+/, "");
    next = next.replace(/^(?:[-*+]|\d+[.)])\s+/, "");
    if (next === s) break;
    s = next;
  }
  return s;
}

// Scan for finding-shaped headings that are NOT canonical column-0 `## ` matches — these are
// malformed and must be rejected (check 3, and the "forbidden" shapes in the emission format).
function scanMalformedHeadings(lines) {
  const malformed = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (HEADING_RE.test(line)) continue; // canonical — fine

    const unwrapped = unwrapMarkdownContainers(line);
    if (!unwrapped) continue;

    const atx = unwrapped.match(/^(#{1,6})\s+(\S.*)$/);
    if (atx) {
      if (FINDING_SHAPED_RE.test(atx[2])) {
        malformed.push({ lineIdx: i, text: line.trimEnd() || unwrapped });
      }
      continue;
    }

    // Setext-style heading (title line followed by === or --- underline)
    if (i + 1 < lines.length) {
      const under = unwrapMarkdownContainers(lines[i + 1]);
      if (/^(=+|-+)\s*$/.test(under) && FINDING_SHAPED_RE.test(unwrapped) && unwrapped.trim() !== "") {
        malformed.push({ lineIdx: i, text: `${unwrapped.trim()} / ${under.trim()}` });
      }
    }
  }
  return malformed;
}

// Split content into finding blocks. Only column-0 `## ` lines start a block (canonical form) —
// any other finding-shaped heading is caught separately by scanMalformedHeadings.
function splitFindingBlocks(lines) {
  const blocks = [];
  let current = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("## ")) {
      if (current) blocks.push(current);
      current = { headingLineIdx: i, heading: line, bodyLines: [], bodyStartIdx: i + 1 };
    } else if (current) {
      current.bodyLines.push(line);
    }
  }
  if (current) blocks.push(current);
  return blocks;
}

// A label line is one whose content, after optional leading whitespace, STARTS with a
// `**...:**` token — not merely a line that mentions a label somewhere mid-sentence. This keeps
// prose like "this will require a **Fix:** eventually" from being misread as a label line.
const LABEL_LINE_RE = /^\*\*[^*\n]+:\*\*/;

// Rule A. Five labels change what is graded or verified, and their words are reserved: outside code, each
// stands only as the label that starts its own line, at the margin. Anywhere else it fails, however it is
// written or marked up, because the test is on the letters and digits alone.
const CANONICAL_LABELS = [...REQUIRED_LABELS, CONFIDENCE_LABEL, DEPLOYMENT_STATE_LABEL, FIX_ATTEMPT_LABEL];
const lettersOf = (text) => text.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
const GUARDED_WORDS = [CONFIDENCE_LABEL, DEPLOYMENT_STATE_LABEL, FIX_ATTEMPT_LABEL, "**Fingerprint:**", "**Last-checked:**"].map(lettersOf);

// What a reader sees of a line: links and images as their text (every reference form too), and no
// footnote marks or task boxes, which would split a word.
function asShown(line) {
  let text = line.replace(/^\[[ xX]\]\s+/, "").replace(/\[\^[^\]]*\]/g, "");
  for (let before = ""; before !== text; ) {
    before = text;
    text = text.replace(/!?\[([^[\]]*)\](?:\((?:[^()]|\([^()]*\))*\)|\[[^[\]]*\])?/g, "$1");
  }
  return text;
}

const holdsGuardedWord = (line) =>
  [line, asShown(line)].some((view) => GUARDED_WORDS.some((word) => lettersOf(view).includes(word)));

// A code span quotes. One that holds nothing but such a word is the label itself in code font.
const unquoted = (line) =>
  line.replace(/(`+)((?:(?!\1)[^\n])+)\1/g, (span, ticks, inside) => (GUARDED_WORDS.includes(lettersOf(inside)) ? inside : " "));

// Fenced code is a quotation too. A closing fence carries no text, and backticks after an opening one
// make it a code span, not a fence. Its lines are marked, so that nothing is read across it.
const FENCED = "\u0000";
const withoutFences = (text) =>
  text.replace(/^ {0,3}(`{3,}(?=[^`\n]*$)|~{3,})[\s\S]*?^ {0,3}\1[`~]* *$/gm, (found) => found.replace(/[^\n]+/g, FENCED));

// Technical, Fix and What breaks are ordinary words, so only the emphasised, punctuated form is a label.
const COMMON_LABEL_RE = /(?<![\p{L}\p{N}])(?:\*\*|__|\*|_)\s*(?:what breaks[^:*_]*|technical|fix|severity|status)\s*(?:\*\*|__|\*|_)?\s*:/iu;

const prefixOf = (line) => CANONICAL_LABELS.find((label) => line.startsWith(label));

// The lines that hold a reserved word outside its label. The text from one label to the next is read as
// one line, so that a word split over lines, blank ones included, is still found.
function reservedWordLines(lines) {
  const runs = [[]];
  lines.forEach((line, i) => {
    if (line === FENCED) return runs.push([]);
    const prefix = prefixOf(line);
    if (prefix) runs.push([]);
    runs.at(-1).push({ i, text: unquoted(prefix ? line.slice(prefix.length) : line) });
  });
  return runs.flatMap((run) => {
    const holds = (from, to) => holdsGuardedWord(run.slice(from, to).map((part) => part.text).join("\n"));
    if (!holds(0, run.length)) return [];
    // The line the first such word starts on.
    let to = 1;
    while (!holds(0, to)) to++;
    let from = to - 1;
    while (!holds(from, to)) from--;
    return [run[from].i];
  });
}

// Whether a line holds a label other than the one it starts with, written as the format writes it.
function hasStrayLabel(line) {
  // "**Fix:**-attempt" would otherwise pass as the Fix label and a word of its own.
  const prefix = prefixOf(line);
  if (prefix && line.length > prefix.length && line[prefix.length] !== " ") return true;
  const own = CANONICAL_LABELS.find((label) => lineStartsWithLabel(line, label));
  const rest = own ? line.trimStart().slice(own.length) : unwrapMarkdownContainers(line);
  return COMMON_LABEL_RE.test(asShown(rest).replace(/`[^`]*`/g, "``"));
}

// Whether a line of a comment holds a label, however written, or a finding heading. No reader sees it,
// so nothing there is a quotation.
function holdsRecord(line) {
  const shown = unwrapMarkdownContainers(line);
  return (
    CANONICAL_LABELS.some((label) => shown.startsWith(label)) ||
    COMMON_LABEL_RE.test(asShown(shown)) ||
    /· *severity\b/i.test(shown) ||
    (/^#{1,6}\s/.test(shown) && FINDING_SHAPED_RE.test(shown))
  );
}

// Above the first finding a file holds its title, its stamp, comments, and at most "None found".
function preambleErrors(lines, end) {
  return lines.slice(0, end).flatMap((line, i) =>
    /^(\s*|# .*|> Generated: .*|\s*(?:none found|no findings)\.?\s*)$/i.test(line) ? [] : [i],
  );
}

function isLabelLine(line) {
  return LABEL_LINE_RE.test(line.replace(/^\s+/, ""));
}

function lineStartsWithLabel(line, label) {
  return line.replace(/^\s+/, "").startsWith(label);
}

// Positions of lines that START with `label` (not just contain it), within [startIdx, endIdx).
function labelPositions(lines, startIdx, endIdx, label) {
  const positions = [];
  for (let i = startIdx; i < endIdx; i++) {
    if (lineStartsWithLabel(lines[i], label)) positions.push(i);
  }
  return positions;
}

// Validate a single finding block. Pushes errors ({ line, message }) and returns
// { severity, status } on success (used for the per-domain summary), or null on failure.
function validateBlock(block, content, lines, scope, domain, errors, addError) {
  const hm = block.heading.match(HEADING_RE);
  if (!hm) {
    addError(block.headingLineIdx, `heading does not match canonical grammar: ${block.heading}`);
    return null;
  }
  const [, scopeLabel, domainCode, , severity, status] = hm;
  const expectedCode = DOMAIN_CODES[domain];
  const expectedScopeLabel = scope.replaceAll("/", "-");

  let ok = true;

  if (expectedCode && domainCode !== expectedCode) {
    addError(
      block.headingLineIdx,
      `heading DOMAINCODE "${domainCode}" does not match path domain "${domain}" (expected "${expectedCode}")`,
    );
    ok = false;
  }
  if (scopeLabel !== expectedScopeLabel) {
    addError(
      block.headingLineIdx,
      `heading scopeLabel "${scopeLabel}" does not match path scope "${scope}" (expected "${expectedScopeLabel}")`,
    );
    ok = false;
  }

  // check 4: forbidden body bullets
  for (let i = 0; i < block.bodyLines.length; i++) {
    const l = block.bodyLines[i];
    if (/^-\s+\*\*Severity:\*\*/.test(l) || /^-\s+\*\*Status:\*\*/.test(l)) {
      addError(
        block.bodyStartIdx + i,
        `forbidden body bullet (severity/status belong in the heading only): ${l.trim()}`,
      );
      ok = false;
    }
  }

  const bodyAbsoluteStart = block.bodyStartIdx;
  const blockEndIdx = bodyAbsoluteStart + block.bodyLines.length;

  // check 2: exactly one of each required label, in order
  let prevIdx = -1;
  let labelsOk = true;
  const labelIdx = {};
  for (const label of REQUIRED_LABELS) {
    const positions = labelPositions(lines, bodyAbsoluteStart, blockEndIdx, label);
    if (positions.length !== 1) {
      // Report at the actual duplicate occurrence when there is one (accurate line number for
      // e.g. a required label repeated after Last-checked); fall back to the heading when the
      // label is missing entirely (positions.length === 0, nothing else to point at).
      const errLine = positions.length > 1 ? positions[1] : block.headingLineIdx;
      addError(
        errLine,
        `label "${label}" appears ${positions.length} time(s) in ${block.heading.trim()} (want exactly 1)`,
      );
      labelsOk = false;
      ok = false;
      continue;
    }
    const idx = positions[0];
    labelIdx[label] = idx;
    if (idx < prevIdx) {
      addError(idx, `label "${label}" is out of order (expected after the previous required label)`);
      labelsOk = false;
      ok = false;
    }
    prevIdx = idx;
  }
  if (!labelsOk) return null;

  // Fingerprint grammar
  const fpLineIdx = labelIdx["**Fingerprint:**"];
  const fpLine = lines[fpLineIdx];
  const fpMatch = fpLine.match(FP_RE);
  if (!fpMatch) {
    addError(fpLineIdx, `Fingerprint line does not match grammar: ${fpLine.trim()}`);
    ok = false;
  } else {
    const [, fpScope, fpDomain, fpClass, fpResource] = fpMatch.map((s) => s.trim());
    if (!fpClass || !fpResource) {
      addError(fpLineIdx, `Fingerprint class and resource must not be blank: ${fpLine.trim()}`);
      ok = false;
    }
    if (fpScope !== scope) {
      addError(fpLineIdx, `Fingerprint scope="${fpScope}" does not match path scope="${scope}"`);
      ok = false;
    }
    if (fpDomain !== domain) {
      addError(fpLineIdx, `Fingerprint domain="${fpDomain}" does not match path domain="${domain}"`);
      ok = false;
    }
  }

  // Last-checked grammar
  const lcLineIdx = labelIdx["**Last-checked:**"];
  const lcLine = lines[lcLineIdx];
  const lcValue = lcLine.replace("**Last-checked:**", "").trim();
  if (!LAST_CHECKED_RE.test(lcValue)) {
    addError(lcLineIdx, `Last-checked value does not match grammar: ${lcValue}`);
    ok = false;
  }

  // Up to Last-checked only the required labels may start a line: not an optional one, not another.
  for (let i = bodyAbsoluteStart; i < lcLineIdx; i++) {
    if (!isLabelLine(lines[i]) || REQUIRED_LABELS.some((label) => lineStartsWithLabel(lines[i], label))) continue;
    addError(i, `unexpected label before "**Last-checked:**": ${lines[i].trim()}`);
    ok = false;
  }

  // Optional trailing labels: after `**Last-checked:**`, the ONLY labels permitted in the block
  // are `**Confidence:**` (at most one) and `**Fix-attempt:**` (zero or more, repeatable), and
  // every Confidence must precede every Fix-attempt. Any other label line appearing after
  // Last-checked is an error. Multi-line values are fine — only lines that are themselves label
  // lines (start with a `**...:**` token) are considered here; continuation prose is skipped.
  let confidenceIdx;
  let deploymentStateIdx;
  let sawFixAttempt = false;
  for (let i = lcLineIdx + 1; i < blockEndIdx; i++) {
    if (!isLabelLine(lines[i])) continue;
    const line = lines[i];

    if (lineStartsWithLabel(line, CONFIDENCE_LABEL)) {
      if (confidenceIdx !== undefined) {
        addError(i, `label "${CONFIDENCE_LABEL}" appears more than once (want at most 1)`);
        ok = false;
        continue;
      }
      if (deploymentStateIdx !== undefined || sawFixAttempt) {
        addError(
          i,
          `"${CONFIDENCE_LABEL}" must appear before "${DEPLOYMENT_STATE_LABEL}" and any "${FIX_ATTEMPT_LABEL}" line`,
        );
        ok = false;
        continue;
      }
      confidenceIdx = i;
      const confValue = line.replace(/^\s+/, "").replace(CONFIDENCE_LABEL, "").trim();
      if (!CONFIDENCE_VALUES.has(confValue)) {
        addError(
          i,
          `"${CONFIDENCE_LABEL}" value "${confValue}" is not one of: ${[...CONFIDENCE_VALUES].join(", ")}`,
        );
        ok = false;
      }
    } else if (lineStartsWithLabel(line, DEPLOYMENT_STATE_LABEL)) {
      if (deploymentStateIdx !== undefined) {
        addError(i, `label "${DEPLOYMENT_STATE_LABEL}" appears more than once (want at most 1)`);
        ok = false;
        continue;
      }
      if (sawFixAttempt) {
        addError(i, `"${DEPLOYMENT_STATE_LABEL}" must appear before any "${FIX_ATTEMPT_LABEL}" line`);
        ok = false;
        continue;
      }
      deploymentStateIdx = i;
      const value = line.replace(/^\s+/, "").replace(DEPLOYMENT_STATE_LABEL, "").trim();
      if (!DEPLOYMENT_STATE_RE.test(value)) {
        addError(i, `"${DEPLOYMENT_STATE_LABEL}" must be active, not-applicable, unverified-from-repo, or pending (reason)`);
        ok = false;
      } else if (status === "fixed" && value !== "active" && value !== "not-applicable") {
        // workspace.md, "Deployment-state": only these two let a finding become `fixed`.
        addError(i, `status fixed needs "${DEPLOYMENT_STATE_LABEL}" active or not-applicable, found "${value}"`);
        ok = false;
      }
    } else if (lineStartsWithLabel(line, FIX_ATTEMPT_LABEL)) {
      sawFixAttempt = true;
      if (!FIX_ATTEMPT_LINE_RE.test(line.trim())) {
        addError(
          i,
          `"${FIX_ATTEMPT_LABEL}" must be "<YYYY-MM-DD> · <working-tree or 7+ hex sha> · <what changed>": ${line.trim()}`,
        );
        ok = false;
      }
    } else {
      addError(
        i,
        `unexpected label after "**Last-checked:**": only "${CONFIDENCE_LABEL}" and "${DEPLOYMENT_STATE_LABEL}" ` +
          `(at most one each) then "${FIX_ATTEMPT_LABEL}" (repeatable) are permitted — found: ${line.trim()}`,
      );
      ok = false;
    }
  }

  if (!ok) return null;
  return { severity, status };
}

function validateFindingsFile(filePath, scope, domain, workspaceDir) {
  const rel = relative(workspaceDir, filePath);
  const errors = [];
  const addError = (lineIdx, message) => {
    // lineIdx is a 0-based index into `lines`; report 1-based line numbers.
    errors.push({ line: lineIdx + 1, message });
  };

  let raw;
  try {
    raw = readText(filePath);
  } catch (err) {
    return { rel, errors: [{ line: 1, message: `could not read file: ${err.message}` }], counts: null };
  }

  if (!(domain in DOMAIN_CODES)) {
    return {
      rel,
      errors: [{ line: 1, message: `unknown domain "${domain}" (not in the domain-code table)` }],
      counts: null,
    };
  }

  const content = visible(raw);
  const lines = content.split("\n");

  // Taking a comment out must not be how a finding or a field leaves the record.
  for (const found of raw.matchAll(CODE_OR_COMMENT)) {
    if (!found[0].startsWith("<!--")) continue;
    const held = found[0].replace(/^<!--|-->$/g, "");
    if (holdsGuardedWord(held) || held.split("\n").some(holdsRecord)) {
      addError(lineNumberAt(raw, found.index) - 1, "a comment holds a finding or a label, which no reader sees");
    }
  }

  // check 3: malformed finding-shaped headings anywhere in the file
  for (const m of scanMalformedHeadings(lines)) {
    addError(m.lineIdx, `malformed finding heading (must be canonical column-0 "## " grammar): ${m.text}`);
  }

  const blocks = splitFindingBlocks(lines);

  // A finding that lost its heading belongs to no block, and nothing below would see it.
  for (const i of preambleErrors(lines, blocks[0]?.headingLineIdx ?? lines.length)) {
    addError(i, `unrecognized text before the first "## " finding heading: ${lines[i].trim()}`);
  }
  const outsideCode = withoutFences(content).split("\n");
  const stray = new Set([...reservedWordLines(outsideCode), ...outsideCode.flatMap((line, i) => (hasStrayLabel(line) ? [i] : []))]);
  for (const i of stray) addError(i, `a label is written as the format shows, at the start of its own line: ${lines[i].trim()}`);
  for (const i of rawHtmlLines(content)) addError(i, `raw HTML outside a code span: ${lines[i].trim()}`);

  // check 5: header stamp, on every file (staleness on a re-run is measured from it)
  const stamp = content.match(HEADER_STAMP_RE);
  if (!stamp) {
    addError(1, `findings file is missing the file header stamp ("> Generated: ... · commit ... · driven by craft-<domain> · scope: ...")`);
  } else {
    const [, drivenBy, stampScope] = stamp;
    // rerun.md keeps the older "<domain>-craft" spelling valid.
    if ((drivenBy !== `craft-${domain}` && drivenBy !== `${domain}-craft`) || stampScope !== scope) {
      addError(
        lineNumberAt(content, stamp.index) - 1,
        `header stamp says "driven by ${drivenBy} · scope: ${stampScope}", but the file is audits/${scope}/${domain}`,
      );
    }
  }

  // Numbers are never reused, so an ID names one finding.
  const seenIds = new Set();
  for (const block of blocks) {
    const hm = block.heading.match(HEADING_RE);
    if (!hm) continue;
    const id = `${hm[1]}-${hm[2]}-${hm[3]}`;
    if (seenIds.has(id)) addError(block.headingLineIdx, `ID ${id} is used by two findings in this file`);
    seenIds.add(id);
  }
  if (blocks.length === 0) {
    return { rel, errors, counts: { total: 0, bySeverity: {}, byStatus: {} } };
  }

  const bySeverity = { "🔴": 0, "🟡": 0, "🟢": 0 };
  const byStatus = {};
  let total = 0;

  for (const block of blocks) {
    const result = validateBlock(block, content, lines, scope, domain, errors, addError);
    if (result) {
      total++;
      bySeverity[result.severity] = (bySeverity[result.severity] || 0) + 1;
      // Normalize "fixed (merged into X)" into "fixed (merged)" bucket for reporting brevity.
      const statusKey = result.status.startsWith("fixed (merged into")
        ? "fixed (merged)"
        : result.status.startsWith("wontfix")
          ? "wontfix"
          : result.status;
      byStatus[statusKey] = (byStatus[statusKey] || 0) + 1;
    }
  }

  return { rel, errors, counts: { total, bySeverity, byStatus } };
}

// A `merged into <ID>` record counts as closed, so its ID must lead, directly or through other merged
// records, to one that is not merged itself. Merges cross domains; the same scope is tried first. If
// that one is still open, it carries the higher severity, and is unverified-from-repo only if both are,
// so that a merge cannot lift a grade.
function mergeTargetErrors(files) {
  const records = files.flatMap(({ path: filePath, scope }) =>
    visible(readText(filePath))
      .split("\n")
      .flatMap((text, i, lines) => {
        const hm = text.match(HEADING_RE);
        if (!hm) return [];
        const into = hm[5].match(/^fixed \(merged into (.+)\)$/)?.[1].trim();
        const next = lines.findIndex((line, j) => j > i && line.startsWith("## "));
        const unverified = lines.slice(i + 1, next === -1 ? lines.length : next).some((line) => {
          const [label, value] = line.trim().split(CONFIDENCE_LABEL);
          return label === "" && value?.trim() === "unverified-from-repo";
        });
        return [{ id: `${hm[1]}-${hm[2]}-${hm[3]}`, severity: hm[4], status: hm[5], unverified, scope, into, filePath, line: i + 1 }];
      }),
  );
  return records.flatMap((start) => {
    const error = (message) => [{ filePath: start.filePath, line: start.line, message }];
    const seen = new Set();
    let record = start;
    while (record.into) {
      if (seen.has(record)) return error(`"merged into" runs in a circle from ${start.id}`);
      seen.add(record);
      const named = records.filter((r) => r.id === record.into);
      const near = named.filter((r) => r.scope === record.scope);
      const found = near.length > 0 ? near : named;
      if (found.length === 0) return error(`merged into ${record.into}, which is not a finding under audits/`);
      if (found.length > 1) return error(`merged into ${record.into}, an ID that more than one finding has`);
      record = found[0];
    }
    const open = record.status === "open" || record.status === "regressed";
    if (open && SEVERITY_ORDER.indexOf(start.severity) < SEVERITY_ORDER.indexOf(record.severity)) {
      return error(`${start.id} is ${start.severity}, merged into ${record.id}, which is open at only ${record.severity}; the record that remains carries the higher severity`);
    }
    if (open && record.unverified && !start.unverified) {
      return error(`${start.id} is merged into ${record.id}, which is open but unverified-from-repo; only two unverified records may merge into one`);
    }
    return [];
  });
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const argPath = process.argv[2];
if (!argPath) {
  usageError("usage: node scripts/validate-findings.mjs <path-to-.craftsman-workspace-or-project-root>");
}

const workspaceDir = resolveWorkspaceDir(argPath);
let files;
try {
  files = findFindingsFiles(workspaceDir);
} catch (err) {
  usageError(err.message);
}

if (files.length === 0) {
  usageError(`no audits/<scope>/<domain>/findings.md files found under ${workspaceDir}`);
}

let totalErrors = 0;
let filesPassed = 0;
let totalFindings = 0;

let mergeErrors = [];
try {
  mergeErrors = mergeTargetErrors(files);
} catch (err) {
  usageError(err.message);
}

for (const { path: filePath, scope, domain } of files) {
  const { rel, errors, counts } = validateFindingsFile(filePath, scope, domain, workspaceDir);
  errors.push(...mergeErrors.filter((e) => e.filePath === filePath));

  if (errors.length > 0) {
    for (const e of errors) {
      console.error(`${rel}:${e.line}: ${e.message}`);
    }
    totalErrors += errors.length;
    continue;
  }

  filesPassed++;
  totalFindings += counts.total;

  const sevParts = SEVERITY_ORDER.map((s) => `${s} ${counts.bySeverity[s] || 0}`).join(" / ");
  const statusParts =
    Object.keys(counts.byStatus).length > 0
      ? Object.entries(counts.byStatus)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([status, n]) => `${status}=${n}`)
          .join(", ")
      : "none";
  console.log(
    `OK: ${rel} — ${counts.total} finding(s) — severity: ${sevParts} — status: ${statusParts}`,
  );
}

console.log("");
console.log(
  `${filesPassed}/${files.length} findings.md file(s) passed, ${totalFindings} finding(s) validated, errors=${totalErrors}.`,
);

if (totalErrors > 0) {
  console.log(`FAIL: ${totalErrors} error(s) across ${files.length - filesPassed} file(s).`);
  process.exit(1);
}

console.log(`OK: all ${files.length} findings.md file(s) passed mechanical validation.`);
process.exit(0);
