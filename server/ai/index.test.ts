// Tests for getProvider. Creating the Anthropic provider makes no network
// call, so these tests need no real key and no network.
import { describe, expect, it } from "vitest";
import { getProvider } from "@/server/ai/index";

describe("getProvider", () => {
  it("uses Anthropic when a key is set (the default)", () => {
    expect(getProvider({ ANTHROPIC_API_KEY: "test-key" }).name).toBe("anthropic");
    expect(getProvider({ AI_PROVIDER: "anthropic", ANTHROPIC_API_KEY: "test-key" }).name).toBe("anthropic");
  });

  it("uses the rules provider when the key is missing or empty (Req 5.3)", () => {
    expect(getProvider({}).name).toBe("rules");
    expect(getProvider({ AI_PROVIDER: "anthropic", ANTHROPIC_API_KEY: "  " }).name).toBe("rules");
  });

  it("uses the rules provider when asked, even with a key", () => {
    expect(getProvider({ AI_PROVIDER: "rules", ANTHROPIC_API_KEY: "test-key" }).name).toBe("rules");
    expect(getProvider({ AI_PROVIDER: " Rules " }).name).toBe("rules");
  });

  it("uses the rules provider for an unknown provider name", () => {
    expect(getProvider({ AI_PROVIDER: "gemini", ANTHROPIC_API_KEY: "test-key" }).name).toBe("rules");
  });
});
