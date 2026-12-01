/**
 * @vitest-environment jsdom
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { languageDetectorManager } from "@/shared/utils/language-detector";
import type { NormalizedLanguageDetectionResult } from "@/shared/utils/language-detector-utils";
import { translatorManager } from "@/shared/utils/translator";
import App from "./app";

let container: HTMLDivElement;
let page: HTMLElement;
let root: Root;

function english() {
  return { detectedLanguage: "en", confidence: 1 };
}

async function selectText(text: string) {
  await act(async () => {
    page.textContent = text;
    page.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    window.getSelection()?.selectAllChildren(page);
    page.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    await vi.runOnlyPendingTimersAsync();
  });
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("LanguageDetector", { availability: async () => "available" });
  vi.stubGlobal("Translator", { availability: async () => "available" });
  vi.stubGlobal("chrome", {
    i18n: { getMessage: (key: string) => key },
    runtime: { id: "flash-translate" },
    storage: {
      sync: {
        get: async () => ({
          "flash-translate-settings": { sourceLanguage: "de" },
        }),
      },
      onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
    },
  });
  vi.spyOn(translatorManager, "translateStreaming").mockImplementation(
    async function* (text, sourceLanguage) {
      yield await Promise.resolve(
        `Translation of ${text} from ${sourceLanguage}`
      );
    }
  );

  page = document.createElement("p");
  container = document.createElement("div");
  document.body.append(page, container);
  root = createRoot(container);
  await act(async () => root.render(<App />));
});

afterEach(() => {
  act(() => root.unmount());
  window.getSelection()?.removeAllRanges();
  page.remove();
  container.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("translation card language detection", () => {
  it("uses the detected source when the same text is selected again", async () => {
    vi.spyOn(languageDetectorManager, "detect").mockImplementation(async () =>
      english()
    );

    await selectText("An English sentence.");
    expect(container.textContent).toContain(
      "Translation of An English sentence. from en"
    );

    await selectText("");
    expect(container.textContent).toBe("");

    await selectText("An English sentence.");
    expect(container.textContent).toContain(
      "Translation of An English sentence. from en"
    );
  });

  it("keeps the current translation when an earlier detection finishes late", async () => {
    let finishFirst!: (result: NormalizedLanguageDetectionResult) => void;
    const first = new Promise<NormalizedLanguageDetectionResult>((resolve) => {
      finishFirst = resolve;
    });
    vi.spyOn(languageDetectorManager, "detect")
      .mockReturnValueOnce(first)
      .mockImplementation(async () => english());

    await selectText("最初に選択した文です。");
    await selectText("An English sentence.");
    expect(container.textContent).toContain(
      "Translation of An English sentence. from en"
    );

    await act(async () =>
      finishFirst({ detectedLanguage: "ja", confidence: 1 })
    );
    expect(container.textContent).toContain(
      "Translation of An English sentence. from en"
    );
  });
});
