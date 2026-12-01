import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { ExclusionPattern } from "@/shared/storage/settings";
import {
  enableExclusionPattern,
  generatePatternId,
  getSettings,
  saveSettings,
} from "@/shared/storage/settings";
import { getMessage } from "@/shared/utils/i18n";
import { useCurrentTabUrl } from "../hooks/use-current-tab-url";
import { ExclusionPatternItem } from "./exclusion-pattern-item";

export function ExclusionSettings() {
  const currentTabUrl = useCurrentTabUrl();
  const [patterns, setPatterns] = useState<ExclusionPattern[]>([]);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "failed">(
    "idle"
  );

  // Load patterns from storage on mount
  useEffect(() => {
    const loadPatterns = async () => {
      const settings = await getSettings();
      setPatterns(settings.exclusionPatterns || []);
    };
    loadPatterns();
  }, []);

  const savePatterns = async (newPatterns: ExclusionPattern[]) => {
    setSaveStatus("saving");
    const saved = await saveSettings({ exclusionPatterns: newPatterns });
    if (saved) {
      setPatterns(newPatterns);
    }
    setSaveStatus(saved ? "idle" : "failed");
    return saved;
  };

  const isCurrentSiteExcluded = currentTabUrl
    ? patterns.some((p) => p.pattern === currentTabUrl && p.enabled)
    : false;

  const handleAddCurrentSite = () => {
    if (!currentTabUrl || isCurrentSiteExcluded) {
      return;
    }

    savePatterns(
      enableExclusionPattern(patterns, currentTabUrl, generatePatternId())
    );
  };

  const handlePatternChange = (updated: ExclusionPattern) =>
    savePatterns(patterns.map((p) => (p.id === updated.id ? updated : p)));

  const handleDelete = (id: string) => {
    savePatterns(patterns.filter((p) => p.id !== id));
  };

  const formatUrl = (url: string) => {
    try {
      const parsed = new URL(url);
      return parsed.hostname + (parsed.pathname !== "/" ? parsed.pathname : "");
    } catch {
      return url;
    }
  };

  return (
    <fieldset
      aria-label={getMessage("popup_exclusion_title")}
      className="min-w-0 border-0 px-3 py-2.5"
      disabled={saveStatus === "saving"}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm text-gray-700">
          {getMessage("popup_exclusion_title")}
        </span>
      </div>

      {saveStatus === "failed" && (
        <p className="mb-2 text-xs text-red-600" role="alert">
          {getMessage("popup_exclusion_saveFailed")}
        </p>
      )}

      {/* Add current site button */}
      {currentTabUrl && (
        <button
          className={cn(
            "mb-2 flex w-full items-center gap-2 rounded border border-dashed px-3 py-2 text-left text-sm",
            isCurrentSiteExcluded
              ? "cursor-not-allowed border-gray-200 bg-gray-50 text-gray-400"
              : "border-blue-300 text-blue-600 hover:border-blue-400 hover:bg-blue-50"
          )}
          disabled={isCurrentSiteExcluded}
          onClick={handleAddCurrentSite}
          type="button"
        >
          <span className="text-lg leading-none">+</span>
          <span className="flex-1 truncate">{formatUrl(currentTabUrl)}</span>
          {isCurrentSiteExcluded && (
            <span className="shrink-0 text-xs text-gray-400">
              {getMessage("popup_exclusion_excluded")}
            </span>
          )}
        </button>
      )}

      {/* Existing patterns */}
      {patterns.length === 0 ? (
        <p className="py-2 text-left text-xs text-gray-400">
          {getMessage("popup_exclusion_noSites")}
        </p>
      ) : (
        <div className="space-y-1.5">
          {patterns.map((pattern) => (
            <ExclusionPatternItem
              key={pattern.id}
              onDelete={() => handleDelete(pattern.id)}
              onPatternChange={handlePatternChange}
              pattern={pattern}
            />
          ))}
        </div>
      )}
    </fieldset>
  );
}
