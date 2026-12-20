import {
  ChatCompletionsCompatibleProvider,
  EchoModelProvider,
  OmegaRuntime,
  ProviderRegistry
} from "@future-agi/omega-core";

export function createAgentRuntime() {
  const apiKey = process.env.GROQ_API_KEY || process.env.OMEGA_MODEL_API_KEY;
  const baseUrl = process.env.OMEGA_MODEL_BASE_URL || "https://api.groq.com/openai/v1";
  const modelId = process.env.OMEGA_MODEL || "openai/gpt-oss-120b";

  const providers = new ProviderRegistry();
  const hasRealKey = Boolean(apiKey && !apiKey.startsWith("your_"));

  if (hasRealKey) {
    providers.register(
      new ChatCompletionsCompatibleProvider({
        id: "groq",
        baseUrl,
        apiKey,
        model: modelId
      })
    );
  } else {
    providers.register(new EchoModelProvider());
  }

  return {
    runtime: new OmegaRuntime({ providers }),
    activeModel: hasRealKey ? "groq" : "echo"
  };
}

export async function runAgentWithRetry(runtime, agentSpec, prompt, maxRetries = 4) {
  let attempt = 0;
  while (attempt <= maxRetries) {
    try {
      const result = await runtime.run(agentSpec, {
        input: prompt,
        sessionId: "night-shift-" + agentSpec.id,
        userId: "night-shift-operator",
        workspaceId: "night-shift-agents"
      });
      return result.content || "";
    } catch (err) {
      attempt += 1;
      if (attempt > maxRetries) throw err;
      const backoffMs = Math.min(60000, 3000 * (2 ** attempt));
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }
  return "";
}
