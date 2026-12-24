---
plugins: ["../../../plugins/craftsman"]
runs: 1
max_turns: 4
timeout_seconds: 120
allowed_tools: [Skill, Read, Glob, Grep]
tags: [craft-backend]
---

Add rate limiting to the /api/contact route in my server code so one person can't call it over and over.
