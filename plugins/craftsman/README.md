# Craftsman

The engineering review you'd get from the technical co-founder you don't have.

`craftsman` is a whole-project production-readiness audit plugin: a front-door skill
(`craft-audit`), eleven domain craft skills (ux, frontend, backend, db, security, infra,
observability, testing, lint, ai, compliance), and an action companion (`craft-fix`) that drives
fixes off an existing audit. Security is one of the eleven domains, not the whole product.

`craft-compliance` checks the code for what gets small apps demand letters, blocked email or
rejected apps, and reports facts for the owner or a lawyer to decide. It gives no legal advice and
never says a product is compliant.

**Full docs, the skill table, and a worked example: see the [repo root README](../README.md).**

## Install

### Claude Code (verified)

You need Claude Code installed first: see
[code.claude.com/docs](https://code.claude.com/docs).

Type these into Claude Code's chat box, not a terminal:

```
/plugin marketplace add gul-labs/craftsman-marketplace
/plugin install craftsman@craftsman-marketplace
```

If you're working headlessly (running Claude Code without the interactive chat window, e.g. from a
script), use the terminal equivalents instead:

```bash
claude plugin marketplace add gul-labs/craftsman-marketplace
claude plugin install craftsman@craftsman-marketplace
```

Claude reads the manifest at `.claude-plugin/plugin.json`. See the root [README.md](../README.md)
for install details.

### Codex (verified)

Codex loads the same skills through the included `.codex-plugin/plugin.json` manifest. Add the
marketplace, then install the plugin:

```bash
codex plugin marketplace add gul-labs/craftsman-marketplace
codex plugin add craftsman@craftsman-marketplace
```

From a local clone, replace `gul-labs/craftsman-marketplace` with the absolute path to the clone.
If your Codex build predates marketplace support, use the direct-skill fallback instead:

```bash
for skill in craft-ai craft-backend craft-audit craft-compliance craft-fix craft-db craft-frontend craft-infra craft-lint craft-observability craft-security craft-testing craft-ux; do
  ln -sfn "/absolute/path/to/craftsman/skills/$skill" "$HOME/.codex/skills/$skill"
done
```

### Cursor / other skill-based agents (experimental)

Any tool that reads `SKILL.md`-based skill folders can, in principle, use the same
`skills/<skill-name>/` directories directly. This isn't verified against Cursor's actual skill
loader. The reliable fallback is the same symlink approach as above, pointed at that tool's skills
directory.

## Where the skills live

```text
craftsman/
├── .claude-plugin/plugin.json
├── .codex-plugin/plugin.json
├── skills/            ← SKILL.md + references/ per skill (source of truth for behavior)
└── examples/          ← a worked end-to-end .craftsman/ audit
```

The plugin ships no scripts. The maintainer checks for audit files and lint rules live in the
repository's top-level `scripts/`.

Incubating domains live in `drafts/` at the repository root, outside this directory — they are
neither loaded nor shipped.

## License

MIT
