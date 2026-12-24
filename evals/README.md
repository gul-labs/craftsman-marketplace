# Skill-routing evals

`craftsman-routing/` checks that a plain-language request makes Claude invoke the right
`craftsman` skill, and not a named wrong one. It does not judge the quality of the answer.
Each case is one prompt plus free `tool_used: Skill` graders (no judge model). Cases
tagged `no-skill` require that no craftsman skill fires.

The suite lives outside `plugins/craftsman/` on purpose: the published plugin is
restricted in what it may ship. Each `prompt.md` points back with
`plugins: ["../../../plugins/craftsman"]` (relative to the case directory).

**Every run makes real model calls** on your account, so this is not part of CI.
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

### Not yet verified

These commands follow the documentation but have not been run: the CLI has no dry run.
The docs describe the target as a plugin directory and do not say whether the repository
root (a marketplace, not a plugin) is accepted when each case names its plugin. If it is
refused, run one case by file, which the docs list as a target:

```bash
claude plugin eval evals/craftsman-routing/ux-buttons-inconsistent/prompt.md \
  --ablation none --runs 1 --max-cost-usd 1 --no-publish
```

`claude --plugin-dir ./plugins/craftsman plugin eval craftsman@inline` is the CLI's other
way to load a local plugin, but it reads cases from inside the plugin folder, so it will
not find this suite.

## Results

Written to `craftsman-routing/results/<timestamp>/` (`aggregate-result.json`,
`report.html`), and ignored by git.

## Reading a failure

One run is noisy. Re-run a failing case with `--runs 3` before editing a skill's
`description`. Runs start in an empty directory, so Claude may sometimes answer by asking
for code without invoking any skill.
