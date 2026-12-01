import { afterEach, describe, expect, it, vi, it as test } from "vitest";
import { checkTranslationAvailability, translatorManager } from "./translator";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("translates into the requested language when downloads overlap", async () => {
  vi.stubGlobal("Translator", {
    availability: async () => "downloadable",
    create: async ({ targetLanguage }: { targetLanguage: string }) => ({
      translate: () => (targetLanguage === "ja" ? "こんにちは" : "Bonjour"),
    }),
  });

  const japaneseResult = translatorManager.translate("Hello", "en", "ja");
  const frenchResult = translatorManager.translate("Hello", "en", "fr");

  await expect(Promise.all([japaneseResult, frenchResult])).resolves.toEqual([
    "こんにちは",
    "Bonjour",
  ]);
});

describe("checkTranslationAvailability", () => {
  it("resolves to unsupported when the browser has no Translator API", async () => {
    vi.stubGlobal("Translator", undefined);

    await expect(checkTranslationAvailability("en", "ja")).resolves.toBe(
      "unsupported"
    );
  });

  it.each([
    ["available", "available"],
    ["downloadable", "after-download"],
    ["downloading", "after-download"],
    ["unavailable", "unavailable"],
  ])(
    "resolves %s to %s for the requested language pair",
    async (status, expected) => {
      const availability = vi.fn().mockResolvedValue(status);
      vi.stubGlobal("Translator", { availability });

      await expect(checkTranslationAvailability("en", "ja")).resolves.toBe(
        expected
      );
      expect(availability).toHaveBeenCalledExactlyOnceWith({
        sourceLanguage: "en",
        targetLanguage: "ja",
      });
    }
  );

  it("resolves to unsupported when the browser rejects the availability check", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("Translator", {
      availability: vi.fn().mockRejectedValue(new Error("API unavailable")),
    });

    await expect(checkTranslationAvailability("en", "ja")).resolves.toBe(
      "unsupported"
    );
  });
});
