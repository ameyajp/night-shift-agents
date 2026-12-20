import fs from "node:fs";
import { runAgentWithRetry } from "../omegaClient.js";

function findSymbolLine(sourceText, symbolHint) {
  if (!symbolHint) return null;
  const cleanCall = symbolHint.split(" ")[0];
  const lines = sourceText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim().startsWith("//") && line.includes(cleanCall)) {
      return { lineNumber: i + 1, snippet: line.trim() };
    }
  }
  return null;
}

export async function runReachabilityAnalyst(runtime, activeModel, finding, sourcePath = "target-app/src/server.js") {
  if (finding.cveId === "NONE") {
    return { ...finding, status: "CLEAN", reachable: false, evidence: "Package has zero known CVEs" };
  }

  const sourceCode = fs.readFileSync(sourcePath, "utf8");
  const hit = findSymbolLine(sourceCode, finding.targetSymbol);
  const reachable = Boolean(hit);

  const spec = {
    id: "reachability-analyst",
    name: "Reachability Analyst",
    model: activeModel,
    instructions: "You are Reachability Analyst. Confirm in one concise sentence why this CVE is reachable or unreachable based on code evidence."
  };

  const evidenceText = hit
    ? "Active call found at " + sourcePath + ":" + hit.lineNumber + " -> " + hit.snippet
    : "Vulnerable symbol (" + (finding.targetSymbol || finding.package) + ") is never invoked in " + sourcePath;

  const prompt = "CVE " + finding.cveId + " in " + finding.package + "@" + finding.version +
    ". Static trace: " + evidenceText + ". Provide a 1-sentence security verdict.";

  const reasoning = await runAgentWithRetry(runtime, spec, prompt);

  return {
    ...finding,
    status: reachable ? "CRITICAL (Reachable)" : "SUPPRESSED (Unreachable)",
    reachable,
    lineNumber: hit ? hit.lineNumber : null,
    evidence: evidenceText + " | " + reasoning.replace(/\s+/g, " ").trim()
  };
}
