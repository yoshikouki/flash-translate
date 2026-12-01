/**
 * @vitest-environment jsdom
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { translatorManager } from "@/shared/utils/translator";
import { TranslationCard } from "./translation-card";

describe("translation card when the selection changes", () => {
  it("keeps the latest translation when an older stream finishes last", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("chrome", {
      i18n: { getMessage: (key: string) => key },
    });
    vi.stubGlobal("Translator", { availability: async () => "available" });

    let finishSecond!: () => void;
    const pendingSecond = new Promise<void>((resolve) => {
      finishSecond = resolve;
    });
    vi.spyOn(translatorManager, "translateStreaming").mockImplementation(
      async function* (text, _source, _target, signal) {
        if (text === "First selection") {
          await new Promise<void>((_resolve, reject) => {
            signal?.addEventListener("abort", () => reject(signal.reason), {
              once: true,
            });
          });
        }
        if (text === "Second selection") {
          await pendingSecond;
        }
        yield `Translation of ${text}`;
      }
    );

    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const selectText = (text: string) =>
      act(async () => {
        root.render(
          <TranslationCard
            autoDetectEnabled={false}
            detectedLanguage={null}
            isDetecting={false}
            onClose={vi.fn()}
            onDisablePage={vi.fn()}
            onExcludeSite={vi.fn()}
            onSourceLanguageOverride={vi.fn()}
            selection={{ text, rect: new DOMRect(10, 10, 300, 20), ranges: [] }}
            sourceLanguage="en"
            targetLanguage="ja"
            termTranslation={{
              hoveredTerm: null,
              result: null,
              isLoading: false,
            }}
          />
        );
        await Promise.resolve();
      });

    try {
      await selectText("First selection");
      await selectText("Second selection");
      await selectText("Third selection");
      expect(container.textContent).toContain("Translation of Third selection");

      await act(async () => {
        finishSecond();
        await pendingSecond;
      });
      expect(container.textContent).toContain("Translation of Third selection");
      expect(container.textContent).not.toContain(
        "Translation of Second selection"
      );
    } finally {
      act(() => root.unmount());
      container.remove();
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });
});
