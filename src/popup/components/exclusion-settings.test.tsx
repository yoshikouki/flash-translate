/**
 * @vitest-environment jsdom
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { ExclusionSettings } from "./exclusion-settings";

describe("saving an edited site exclusion", () => {
  it("shows a failed save, keeps the edit open, and lets the user retry", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const storedPattern = {
      id: "site",
      pattern: "https://example.com",
      enabled: true,
    };
    const set = vi
      .fn()
      .mockRejectedValueOnce(new Error("QUOTA_BYTES_PER_ITEM quota exceeded"))
      .mockResolvedValueOnce(undefined);
    vi.stubGlobal("chrome", {
      i18n: { getMessage: (key: string) => key },
      runtime: { id: "flash-translate" },
      storage: {
        sync: {
          get: async () => ({
            "flash-translate-settings": { exclusionPatterns: [storedPattern] },
          }),
          set,
        },
      },
      tabs: {
        query: (_options: unknown, callback: (tabs: unknown[]) => void) =>
          callback([]),
      },
    });
    const logError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    try {
      await act(async () => root.render(<ExclusionSettings />));
      act(() =>
        container
          .querySelector<HTMLButtonElement>('button[title="action_edit"]')
          ?.click()
      );
      const input =
        container.querySelector<HTMLInputElement>('input[type="text"]');
      expect(input).not.toBeNull();
      if (!input) {
        throw new Error("The edit input was not rendered");
      }
      input.value = "https://example.com/admin";
      const submit = () =>
        input.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true })
        );
      await act(async () => {
        submit();
        await Promise.resolve();
      });
      expect(container.querySelector('[role="alert"]')?.textContent).toBe(
        "popup_exclusion_saveFailed"
      );
      expect(
        container.querySelector<HTMLInputElement>('input[type="text"]')?.value
      ).toBe("https://example.com/admin");

      await act(async () => {
        submit();
        await Promise.resolve();
      });
      expect(container.querySelector('[role="alert"]')).toBeNull();
      expect(container.querySelector('input[type="text"]')).toBeNull();
      expect(container.textContent).toContain("example.com/admin");
      expect(set).toHaveBeenLastCalledWith({
        "flash-translate-settings": expect.objectContaining({
          exclusionPatterns: [
            { ...storedPattern, pattern: "https://example.com/admin" },
          ],
        }),
      });
    } finally {
      act(() => root.unmount());
      container.remove();
      logError.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});
