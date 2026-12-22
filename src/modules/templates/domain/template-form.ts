import { AppError } from "../../../shared/errors";

export const TEMPLATE_CATEGORIES = [
  { value: "MARKETING", label: "Marketing" },
  { value: "UTILITY", label: "Utility" },
  { value: "AUTHENTICATION", label: "Authentication" },
] as const;

export const TEMPLATE_LANGUAGES = [
  { value: "en_US", label: "English (US)" },
  { value: "en", label: "English" },
  { value: "en_GB", label: "English (UK)" },
  { value: "hi", label: "Hindi" },
  { value: "te", label: "Telugu" },
  { value: "ta", label: "Tamil" },
  { value: "kn", label: "Kannada" },
  { value: "ml", label: "Malayalam" },
  { value: "mr", label: "Marathi" },
  { value: "gu", label: "Gujarati" },
  { value: "bn", label: "Bengali" },
  { value: "pa", label: "Punjabi" },
  { value: "ur", label: "Urdu" },
  { value: "es", label: "Spanish" },
  { value: "es_ES", label: "Spanish (Spain)" },
  { value: "es_MX", label: "Spanish (Mexico)" },
  { value: "pt_BR", label: "Portuguese (Brazil)" },
  { value: "pt_PT", label: "Portuguese (Portugal)" },
  { value: "ar", label: "Arabic" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
  { value: "id", label: "Indonesian" },
  { value: "it", label: "Italian" },
  { value: "ja", label: "Japanese" },
  { value: "ko", label: "Korean" },
  { value: "zh_CN", label: "Chinese (China)" },
  { value: "zh_TW", label: "Chinese (Taiwan)" },
  { value: "ru", label: "Russian" },
  { value: "tr", label: "Turkish" },
] as const;

const NAME_RE = /^[a-z0-9_]+$/;
const POSITIONAL_RE = /\{\{(\d+)\}\}/g;
const SAMPLE_VALUES = ["Alex", "A12345", "tomorrow", "SAVE20", "Nexara"];

export function normalizeTemplateName(value: string, finalize = false): string {
  const normalized = value
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .replace(/_+/g, "_")
    .replace(/^_/, "");
  return finalize ? normalized.replace(/_$/g, "").trim() : normalized;
}

export function positionalIndexes(text: string): number[] {
  const found = new Set<number>();
  for (const match of text.matchAll(POSITIONAL_RE)) {
    found.add(Number(match[1]));
  }
  return [...found].sort((a, b) => a - b);
}

export function sampleValuesFor(text: string): string[] {
  const indexes = positionalIndexes(text);
  if (indexes.length === 0) return [];
  const max = indexes[indexes.length - 1] ?? 0;
  return Array.from({ length: max }, (_, index) => SAMPLE_VALUES[index] ?? `Sample ${index + 1}`);
}

export function validateTemplateWrite(input: {
  name: string;
  category: string;
  language: string;
  bodyText: string;
  footerText?: string | null;
  headerContent?: string | null;
}): {
  name: string;
  category: string;
  language: string;
  bodyText: string;
  footerText: string | null;
} {
  const name = normalizeTemplateName(input.name, true);
  if (!name || !NAME_RE.test(name)) {
    throw AppError.validation("Template name must use lowercase letters, numbers, and underscores only.");
  }
  const category = input.category.trim().toUpperCase();
  if (!TEMPLATE_CATEGORIES.some((item) => item.value === category)) {
    throw AppError.validation("Category must be Marketing, Utility, or Authentication.");
  }
  const language = input.language.trim();
  if (!language) throw AppError.validation("Choose a supported WhatsApp template language.");
  if (!TEMPLATE_LANGUAGES.some((item) => item.value === language) && !/^[a-z]{2}(_[A-Z]{2})?$/.test(language)) {
    throw AppError.validation("Choose a supported WhatsApp template language.");
  }
  const bodyText = input.bodyText.trim();
  if (!bodyText) throw AppError.validation("Template name and body are required.");
  assertSequentialVariables(bodyText, "Message body");
  if (input.headerContent) assertSequentialVariables(input.headerContent, "Header");
  const footerText = input.footerText?.trim() || null;
  if (footerText && footerText.length > 60) {
    throw AppError.validation("Footer must be 60 characters or fewer.");
  }
  return { name, category, language, bodyText, footerText };
}

function assertSequentialVariables(text: string, label: string): void {
  const indexes = positionalIndexes(text);
  if (indexes.length === 0) return;
  const expected = indexes.map((_, index) => index + 1);
  if (indexes.some((value, index) => value !== expected[index])) {
    throw AppError.validation(`${label} variables must be numbered {{1}}, {{2}}, and so on without gaps.`);
  }
}
