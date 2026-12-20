import fs from "node:fs";
import { runAgentWithRetry } from "../omegaClient.js";

const VULN_HINTS = {
  lodash: { symbol: "lodash.template", fixed: "4.17.21" },
  axios: { symbol: "axios.get (untrusted redirect)", fixed: "1.7.7" },
  jsonwebtoken: { symbol: "jwt.verify", fixed: "9.0.2" },
  minimist: { symbol: "minimist (prototype pollution)", fixed: "1.2.8" },
  qs: { symbol: "qs.parse", fixed: "6.13.0" },
  dotenv: { symbol: null, fixed: "16.4.5" },
  uuid: { symbol: null, fixed: "9.0.1" }
};

async function queryOsvApi(pkgName, version) {
  const cleanVersion = version.replace(/^[\^~]/, "");
  const res = await fetch("https://api.osv.dev/v1/query", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      version: cleanVersion,
      package: { name: pkgName, ecosystem: "npm" }
    })
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data.vulns) ? data.vulns : [];
}

export async function runCveScout(runtime, activeModel, pkgName, version) {
  const vulns = await queryOsvApi(pkgName, version);
  const topVuln = vulns[0];
  const hint = VULN_HINTS[pkgName] || { symbol: null, fixed: version };

  if (!topVuln) {
    return {
      package: pkgName,
      version,
      cveId: "NONE",
      summary: "No known advisories on OSV.dev",
      targetSymbol: null,
      fixedVersion: version
    };
  }

  const cveId = (topVuln.aliases && topVuln.aliases[0]) || topVuln.id;
  const spec = {
    id: "cve-scout",
    name: "CVE Scout",
    model: activeModel,
    instructions: "You are CVE Scout. Summarize the vulnerability and risky API symbol in one concise sentence."
  };

  const prompt = "Package " + pkgName + "@" + version + " has " + cveId + ": " +
    (topVuln.summary || "Security advisory") + ". Target symbol: " + (hint.symbol || "general") +
    ". Summarize risk in 1 sentence.";

  const summary = await runAgentWithRetry(runtime, spec, prompt);

  return {
    package: pkgName,
    version,
    cveId,
    totalAdvisories: vulns.length,
    summary: summary.replace(/\s+/g, " ").trim(),
    targetSymbol: hint.symbol,
    fixedVersion: hint.fixed
  };
}

export function readTargetDependencies(pkgPath = "target-app/package.json") {
  const raw = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  return Object.entries(raw.dependencies || {}).map(([name, version]) => ({ name, version }));
}
