import { useEffect, useState } from "react";
import { languageDetectorManager } from "@/shared/utils/language-detector";
import type { NormalizedLanguageDetectionResult } from "@/shared/utils/language-detector-utils";
import {
  computeEffectiveSourceLanguage,
  shouldSkipDetection,
} from "@/shared/utils/language-detector-utils";

interface UseLanguageDetectionOptions {
  text: string;
  enabled: boolean;
  fallbackLanguage: string;
}

export function useLanguageDetection({
  text,
  enabled,
  fallbackLanguage,
}: UseLanguageDetectionOptions) {
  const [detection, setDetection] = useState<
    (NormalizedLanguageDetectionResult & { text: string }) | null
  >(null);
  const [override, setOverride] = useState<{
    text: string;
    language: string;
  } | null>(null);

  const canDetect = !shouldSkipDetection(text, enabled);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new selection resets the manual override
  useEffect(() => {
    setOverride(null);
  }, [text]);

  useEffect(() => {
    if (!canDetect) {
      setDetection(null);
      return;
    }

    let canceled = false;
    languageDetectorManager.detect(text).then((result) => {
      if (!canceled) {
        setDetection({ ...result, text });
      }
    });
    return () => {
      canceled = true;
    };
  }, [canDetect, text]);

  const current = canDetect && detection?.text === text ? detection : null;
  const detectedLanguage = current?.detectedLanguage ?? null;
  const confidence = current?.confidence ?? 0;

  return {
    detectedLanguage,
    confidence,
    isDetecting: canDetect && !current,
    effectiveSourceLanguage: computeEffectiveSourceLanguage(
      detectedLanguage,
      confidence,
      override?.text === text ? override.language : null,
      fallbackLanguage
    ),
    setOverriddenLanguage: (language: string | null) =>
      setOverride(language === null ? null : { text, language }),
  };
}
