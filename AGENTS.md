<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project rules

Work on the `dev` branch; `main` only receives releases ([docs/RELEASING.md](./docs/RELEASING.md)).

Read [docs/TECHNICAL.md](./docs/TECHNICAL.md) before making changes — it is the single source of truth for the architecture, conventions, and verification steps of this project.

**Test first (TDD), always.** For a bug, first write a test that fails because of it, run it and see it fail, then fix the code and see it pass. For a feature or any other change, write its tests first, see them fail, then write the code. Never add the tests afterwards. This holds on both sides: web (Vitest) and Android (JUnit / Robolectric).

**The web is the same app as Android.** Unless the owner explicitly says otherwise, a screen, behaviour, text or fix on one side has the same on the other, in the same change. Android is the reference: when they differ, bring the web to Android's behaviour. Deliberate differences are written down in docs/TECHNICAL.md.
