---
plugins: ["../../../plugins/craftsman"]
runs: 1
max_turns: 4
timeout_seconds: 120
allowed_tools: [Skill, Read, Glob, Grep]
tags: [craft-infra]
---

Bots are hammering my site. Block them with rate limiting on the Vercel firewall.
