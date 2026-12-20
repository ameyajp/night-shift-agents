import fs from "node:fs";
import path from "node:path";

export function loadEnvFile(envPath = ".env") {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function sanitizeLogText(value) {
  return String(value).replace(/[\r\n\x00-\x1f\x7f]/g, " ");
}

export function logShift(agentName, message, logFile = "runs/night-shift.log") {
  fs.mkdirSync(path.dirname(logFile), { recursive: true });
  const timeStr = new Date().toTimeString().slice(0, 8);
  const safeAgent = sanitizeLogText(agentName).padEnd(16);
  const safeMessage = sanitizeLogText(message);
  const entry = timeStr + " | " + safeAgent + " | " + safeMessage;
  console.log(entry);
  fs.appendFileSync(logFile, entry + "\n", "utf8");
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
