/**
 * @vitest-environment jsdom
 */
import { act, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { translatorManager } from "@/shared/utils/translator";
import { TranslationContent } from "../components/translation-content";
import { useTranslator } from "./use-translator";

function PreviewTranslation({ targetLanguage }: { targetLanguage: string }) {
  const { translate, ...translation } = useTranslator({
    sourceLanguage: "en",
    targetLanguage,
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: the card requests a new translation when the language changes
  useEffect(() => {
    translate("Hello");
  }, [targetLanguage]);

  return (
    <TranslationContent
      {...translation}
      sourceLanguage="en"
      targetLanguage={targetLanguage}
    />
  );
}

describe("changing a translation's target language", () => {
  it("keeps the current translation when the earlier pair is unavailable", async () => {
    let finishEarlierCheck!: (status: "unavailable") => void;
    const earlierCheck = new Promise<"unavailable">((resolve) => {
      finishEarlierCheck = resolve;
    });
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("chrome", {
      i18n: { getMessage: (key: string) => key },
    });
    vi.stubGlobal("Translator", {
      availability: ({ targetLanguage }: { targetLanguage: string }) =>
        targetLanguage === "ja" ? earlierCheck : Promise.resolve("available"),
    });
    vi.spyOn(translatorManager, "translateStreaming").mockImplementation(
      async function* (_text, _sourceLanguage, targetLanguage) {
        yield await Promise.resolve(targetLanguage === "fr" ? "Bonjour" : "");
      }
    );

    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    try {
      await act(() => root.render(<PreviewTranslation targetLanguage="ja" />));
      await act(() => root.render(<PreviewTranslation targetLanguage="fr" />));
      expect(container.textContent).toContain("Bonjour");

      await act(async () => {
        finishEarlierCheck("unavailable");
        await earlierCheck;
      });
      expect(container.textContent).toContain("Bonjour");
    } finally {
      act(() => root.unmount());
      container.remove();
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });
});
