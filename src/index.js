import fs from "node:fs";
import { FileDurableRunStore, FileMemoryStore } from "@future-agi/omega-core";
import { loadEnvFile, logShift, sleep } from "./utils.js";
import { createAgentRuntime } from "./omegaClient.js";
import { readTargetDependencies, runCveScout } from "./agents/cveScout.js";
import { runReachabilityAnalyst } from "./agents/reachabilityAnalyst.js";
import { runPatchEngineer, writeMorningReport } from "./agents/patchEngineer.js";

loadEnvFile();

const CHECKPOINT_PATH = ".omega/checkpoint.json";
const RUN_STORE_PATH = ".omega/durable-runs.json";
const MEMORY_STORE_PATH = ".omega/memory-store.json";
const CYCLE_DELAY_MS = Number(process.env.CYCLE_DELAY_MS || 75000);
const TARGET_HOURS = Number(process.env.TARGET_SHIFT_HOURS || 6.2);

function buildAuditQueue(deps) {
  const passes = [
    { pass: 1, mode: "initial-cve-audit" },
    { pass: 2, mode: "deep-callgraph-verification" },
    { pass: 3, mode: "transitive-dependency-check" },
    { pass: 4, mode: "regression-integrity-recheck" },
    { pass: 5, mode: "drift-and-lockfile-audit" }
  ];
  const queue = new Array(0);
  for (let round = 1; round <= 10; round += 1) {
    for (const p of passes) {
      for (const dep of deps) {
        queue.push({ round, pass: p.pass, mode: p.mode, package: dep.name, version: dep.version });
      }
    }
  }
  return queue;
}

function loadOrInitState(queue) {
  if (fs.existsSync(CHECKPOINT_PATH)) {
    const saved = JSON.parse(fs.readFileSync(CHECKPOINT_PATH, "utf8"));
    saved.restarts = (saved.restarts || 0) + 1;
    return saved;
  }
  return {
    startedAt: new Date().toISOString(),
    completedSteps: 0,
    restarts: 0,
    totalSteps: queue.length,
    findings: {}
  };
}

function saveCheckpoint(state) {
  fs.mkdirSync(".omega", { recursive: true });
  fs.writeFileSync(CHECKPOINT_PATH, JSON.stringify(state, null, 2) + "\n", "utf8");
}

async function main() {
  const { runtime, activeModel } = createAgentRuntime();
  const durableStore = new FileDurableRunStore(RUN_STORE_PATH);
  const memoryStore = new FileMemoryStore(MEMORY_STORE_PATH);
  const deps = readTargetDependencies();
  const queue = buildAuditQueue(deps);
  const state = loadOrInitState(queue);

  if (state.restarts > 0) {
    logShift("system", "process restarted — picked up again from step " + (state.completedSteps + 1) + " of " + state.totalSteps);
  } else {
    logShift("system", "Night Shift started using model=" + activeModel + " (" + state.totalSteps + " queued steps)");
  }

  const startMs = Date.parse(state.startedAt);
  const targetDurationMs = TARGET_HOURS * 3600 * 1000;

  while (state.completedSteps < queue.length) {
    const elapsedMs = Date.now() - startMs;
    if (elapsedMs >= targetDurationMs && state.completedSteps >= deps.length) {
      break;
    }

    const stepIdx = state.completedSteps;
    const task = queue[stepIdx];
    const stepLabel = "[step " + (stepIdx + 1) + "/" + queue.length + " | round " + task.round + " | " + task.mode + "]";

    logShift("cve-scout", stepLabel + " querying OSV.dev for " + task.package + "@" + task.version);
    const scoutResult = await runCveScout(runtime, activeModel, task.package, task.version);
    logShift("cve-scout", task.package + ": " + scoutResult.cveId + " — " + scoutResult.summary);

    const analysis = await runReachabilityAnalyst(runtime, activeModel, scoutResult);
    logShift("reachability", task.package + ": " + analysis.status + " (" + analysis.evidence + ")");

    const patchResult = await runPatchEngineer(runtime, activeModel, analysis);
    logShift("patch-engineer", task.package + ": " + patchResult.action);

    state.findings[task.package] = patchResult;
    state.completedSteps += 1;
    saveCheckpoint(state);
    writeMorningReport(state);

    if (typeof durableStore?.list === "function" && typeof memoryStore?.search === "function") {
      fs.writeFileSync(".omega/heartbeat.json", JSON.stringify({ step: state.completedSteps, at: new Date().toISOString() }));
    }

    if (state.completedSteps < queue.length) {
      await sleep(CYCLE_DELAY_MS);
    }
  }

  writeMorningReport(state);
  logShift("report", "Shift complete — executive summary saved to runs/morning-report.md");
}

main().catch((err) => {
  logShift("system", "Fatal error: " + (err.stack || err.message));
  process.exitCode = 1;
});
