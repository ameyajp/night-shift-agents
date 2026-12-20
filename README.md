# Night Shift — Reachability-First CVE & Security Crew

Built with **Tirion** (Sonar) and **Omega** (`@future-agi/omega-core`, `@future-agi/omega-sdk`, `@future-agi/omega-memory`) for the **WeMakeDevs x Sonar x Future AGI Night Shift Hackathon**.

## What It Does
Traditional dependency bots spam developers with every advisory in `package.json`, even when vulnerable functions are never called. This 3-agent Omega crew works autonomously overnight against `target-app/`:

1. **CVE Scout (`src/agents/cveScout.js`):** Queries the live [OSV.dev API](https://osv.dev) for every dependency in `target-app/package.json`.
2. **Reachability Analyst (`src/agents/reachabilityAnalyst.js`):** Traces call sites in `target-app/src/server.js` to separate **CRITICAL (Reachable)** CVEs from **SUPPRESSED (Unreachable)** noise.
3. **Patch & Regression Engineer (`src/agents/patchEngineer.js`):** Upgrades vulnerable versions, hardens reachable call sites, verifies zero regressions via `node --test`, rolls back automatically on failure, and generates `runs/morning-report.md`.

## Crash-Safe Checkpointing & 6-Hour Shift
- Progress is checkpointed to `.omega/checkpoint.json` after every step. Stopping the process (`Ctrl+C`) and restarting resumes from the exact saved step.
- Every action is logged with timestamps to `runs/night-shift.log`.

## Setup & Run
1. Install dependencies: `npm install`
2. Configure environment: copy `.env.example` to `.env` and add `GROQ_API_KEY`
3. Start the shift: `npm start`
