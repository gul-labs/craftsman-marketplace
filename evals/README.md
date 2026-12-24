# Skill-routing evals

`craftsman-routing/` checks that a plain-language request makes Claude invoke the right
`craftsman` skill, and not a named wrong one. It does not judge the quality of the answer.
Each case is one prompt plus free `tool_used: Skill` graders (no judge model). Cases
tagged `no-skill` require that no craftsman skill fires.

The suite lives outside `plugins/craftsman/` on purpose: the published plugin is
restricted in what it may ship. Each `prompt.md` points back with
`plugins: ["../../../plugins/craftsman"]` (relative to the case directory).

**Every run makes real model calls** on your account (about $0.08 a case on Sonnet), so this is
not part of CI.
Requires Claude Code v2.1.299 or later.

## Run it

From the repository root. All cases, one arm, one run each, with a spend cap:

```bash
claude plugin eval . --eval-dir evals/craftsman-routing \
  --ablation none --runs 1 --max-cost-usd 5 --scaffold --no-publish
```

`--scaffold` runs `fixture.sh` in the two `craft-fix` cases, which writes a small
`.craftsman/` workspace into the run's empty directory. The script runs as you, outside
the sandbox. Without the flag those two cases cannot pass.

One case:

```bash
claude plugin eval . --eval-dir evals/craftsman-routing \
  --case ux-buttons-inconsistent --ablation none --runs 1 --max-cost-usd 1 --no-publish
```

`--tag craft-db` runs one skill's cases.

### Verified 2026-12-24

Run on Claude Code 2.1.358 with `--model sonnet`: the repository root is accepted as the target
when each case names its plugin, so the commands above work as written. Add `-j 4` to run four
cases at once. The whole suite took 96 seconds and cost $3.55.

First result, one run per case: 37 of 43 passed, by the runner's own count. All six misses were "no
skill fired"; no case fired a wrong skill, and all four `no-skill` cases passed. One passing case
(`lint-biome-or-eslint`) fired the right skill and then hit the turn limit. The six misses were run
twice more:

| Case | Passed, of 3 runs |
| --- | --- |
| `ux-phone-sideways-scroll` | 2 |
| `frontend-spinner-forever` | 1 |
| `lint-next-upgrade` | 1 |
| `security-leaked-key` | 1 |
| `ai-model-retiring` | 0 |
| `frontend-connect-api` | 0 |

Both skills that missed three times already name the request in their `description` ("replacing
a retiring model", "wire up the API"), so no description was changed on this evidence. The
likelier cause is the empty directory: with no code to look at, Claude answers or asks for the
code without opening a skill. Giving those cases a small fixture project is the next step
before reading a miss as a routing fault.

`claude --plugin-dir ./plugins/craftsman plugin eval craftsman@inline` is the CLI's other
way to load a local plugin, but it reads cases from inside the plugin folder, so it will
not find this suite.

### What this suite does not cover

- Answer quality: it checks which skill fires, not what the skill then finds.
- About half the positive cases have no wrong-skill grader, so they pass if two skills fire.
- Returning to an audit, turning on row-level security (database or security), accessibility
  law (compliance or UX), and longer prompts that carry context have no case yet.
- One model. Results on Haiku or Opus are unknown.

## Results

Written to `craftsman-routing/results/<timestamp>/` (`aggregate-result.json`,
`report.html`), and ignored by git.

## Reading a failure

One run is noisy. Re-run a failing case with `--runs 3` before editing a skill's
`description`. Runs start in an empty directory, so Claude may sometimes answer by asking
for code without invoking any skill.
