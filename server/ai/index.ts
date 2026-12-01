// Picks the AI provider from the environment variables (Req 5.2, 5.3):
//   AI_PROVIDER=rules      → the rules provider (plan B, no AI)
//   AI_PROVIDER=anthropic  → Claude, when ANTHROPIC_API_KEY is set (the default)
// Without a key it uses the rules provider, so the Ask page always works.
// Adding a provider later (Gemini, Groq…) means one more file and one more case here.
import "server-only";
import { createAnthropicProvider } from "@/server/ai/anthropic";
import { rulesProvider } from "@/server/ai/rules";
import type { AiProvider } from "@/server/ai/types";

export { rulesProvider };

type Env = Record<string, string | undefined>;

export function getProvider(env: Env = process.env): AiProvider {
  const choice = (env.AI_PROVIDER ?? "anthropic").trim().toLowerCase();
  if (choice === "rules") return rulesProvider;

  const key = env.ANTHROPIC_API_KEY?.trim();
  if (choice === "anthropic" && key) return createAnthropicProvider(key);

  // Unknown provider name or no key: plan B.
  return rulesProvider;
}
