// Using official @types/dom-chromium-ai types

import { createPrefixedLogger } from "./logger";
import {
  readStreamAccumulated,
  streamMultipleParagraphs,
} from "./translator-streaming";
import type { ChromeAvailability } from "./translator-utils";
import {
  createNotAvailableError,
  createUnavailabilityError,
  createUnsupportedError,
  filterSourceLanguages,
  mapAvailabilityStatus,
  splitTextIntoParagraphs,
} from "./translator-utils";

const log = createPrefixedLogger("translator");

// Our internal availability status (maps from Availability type)
export type TranslationAvailabilityStatus =
  | "available"
  | "after-download"
  | "unavailable"
  | "unsupported";

export async function checkTranslationAvailability(
  sourceLanguage: string,
  targetLanguage: string
): Promise<TranslationAvailabilityStatus> {
  if (typeof Translator === "undefined") {
    return "unsupported";
  }

  try {
    const result = await Translator.availability({
      sourceLanguage,
      targetLanguage,
    });

    return mapAvailabilityStatus(result as ChromeAvailability);
  } catch (error) {
    log.error("Failed to check translator availability:", error);
    return "unsupported";
  }
}

async function createTranslator(
  sourceLanguage: string,
  targetLanguage: string
): Promise<Translator> {
  if (typeof Translator === "undefined") {
    throw createNotAvailableError();
  }

  const availability = await checkTranslationAvailability(
    sourceLanguage,
    targetLanguage
  );

  if (availability === "unsupported") {
    throw createUnsupportedError();
  }

  if (availability === "unavailable") {
    throw createUnavailabilityError(sourceLanguage, targetLanguage);
  }

  return Translator.create({
    sourceLanguage,
    targetLanguage,
    monitor(m) {
      const handleProgress = (e: ProgressEvent) => {
        if (e.lengthComputable) {
          const progress = (e.loaded / e.total) * 100;
          log.log(`Model download: ${progress.toFixed(1)}%`);
        }
        if (e.loaded === e.total) {
          m.removeEventListener("downloadprogress", handleProgress);
        }
      };
      m.addEventListener("downloadprogress", handleProgress);
    },
  });
}

class TranslatorManager {
  private readonly translators = new Map<string, Promise<Translator>>();

  getTranslator(
    sourceLanguage: string,
    targetLanguage: string
  ): Promise<Translator> {
    const key = JSON.stringify([sourceLanguage, targetLanguage]);
    const existing = this.translators.get(key);
    if (existing) {
      return existing;
    }

    const translator = createTranslator(sourceLanguage, targetLanguage).catch(
      (error: unknown) => {
        this.translators.delete(key);
        throw error;
      }
    );
    this.translators.set(key, translator);
    return translator;
  }

  async *translateStreaming(
    text: string,
    sourceLanguage: string,
    targetLanguage: string,
    signal?: AbortSignal
  ): AsyncGenerator<string> {
    const translator = await this.getTranslator(sourceLanguage, targetLanguage);
    const paragraphs = splitTextIntoParagraphs(text);

    if (paragraphs.length === 1) {
      // Single paragraph - stream normally
      yield* readStreamAccumulated(
        translator.translateStreaming(text, { signal })
      );
    } else {
      // Multiple paragraphs - translate each and join with line breaks
      yield* streamMultipleParagraphs(paragraphs, (paragraph) =>
        translator.translateStreaming(paragraph, { signal })
      );
    }
  }

  async translate(
    text: string,
    sourceLanguage: string,
    targetLanguage: string,
    signal?: AbortSignal
  ): Promise<string> {
    const translator = await this.getTranslator(sourceLanguage, targetLanguage);
    return translator.translate(text, { signal });
  }
}

// Singleton instance
export const translatorManager = new TranslatorManager();

// Language pair availability info
export interface LanguagePairStatus {
  sourceLanguage: string;
  targetLanguage: string;
  status: TranslationAvailabilityStatus;
}

// Check availability for all source languages to a specific target
export async function checkAllPairsToTarget(
  targetLanguage: string,
  sourceLanguages: string[]
): Promise<LanguagePairStatus[]> {
  const filteredLanguages = filterSourceLanguages(
    sourceLanguages,
    targetLanguage
  );
  const results = await Promise.all(
    filteredLanguages.map(async (sourceLanguage) => {
      const status = await checkTranslationAvailability(
        sourceLanguage,
        targetLanguage
      );
      return { sourceLanguage, targetLanguage, status };
    })
  );
  return results;
}
