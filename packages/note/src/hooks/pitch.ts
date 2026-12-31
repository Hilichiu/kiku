import { useAnkiFieldContext } from "#/src/contexts/AnkiFieldsContext";
import { parseHtml } from "#/src/lib/dom";
import { unique } from "#/src/lib/es";
import { hatsuon } from "#/src/lib/hatsuon";
import { pitchTypes, type PitchType } from "#/src/lib/types";
import { createMemo } from "solid-js";
import { isServer } from "solid-js/web";

export function extractPitchNumbers(html: string) {
  if (!html) return [];
  const pitchPositionDoc = parseHtml(html);
  let text = pitchPositionDoc.body.textContent || "";

  // Normalize full-width numbers to half-width
  text = text.replace(/[０-９]/g, (s) => String.fromCharCode(s.charCodeAt(0) - 0xfee0));

  const matches = text.match(/\d+/g);
  if (!matches) return [];

  const numbers = matches
    .map(Number)
    // Pitch accents are usually small (0-20).
    // This helps ignore things like years (2024) in the text.
    .filter((n) => n < 50);

  return unique(numbers);
}

export function normalizePitchType(s: string) {
  let pitchCategory: string | null = s.trim().toLowerCase();
  if (pitchCategory === "平板") pitchCategory = "heiban";
  if (pitchCategory === "頭高") pitchCategory = "atamadaka";
  if (pitchCategory === "中高") pitchCategory = "nakadaka";
  if (pitchCategory === "尾高") pitchCategory = "odaka";
  if (pitchCategory === "起伏") pitchCategory = "kifuku";
  if (!pitchTypes.includes(pitchCategory as PitchType)) pitchCategory = null;
  return pitchCategory;
}

export function isEnglishExpression(expression: string): boolean {
  if (!expression) return false;
  const text = expression.replace(/<[^>]*>/g, "").trim();
  if (!text) return false;
  const hasLatin = /[a-zA-Z]/.test(text);
  const hasJapanese = /[\u3040-\u309f\u30a0-\u30ff]|\p{Script=Han}/u.test(text);
  return hasLatin && !hasJapanese;
}

function isUsIpaEntry(entry: string): boolean {
  return entry.includes("🇺🇸") || /\b(US|GA|GenAm|American)\b/i.test(entry);
}

function stripLeadingDictTitle(entry: string): string {
  const trimmed = entry.trimStart();
  if (!trimmed.startsWith("(")) return entry;

  let depth = 0;
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === "(") depth++;
    else if (trimmed[i] === ")") depth--;
    if (depth === 0) {
      const rest = trimmed.slice(i + 1).trimStart();
      // Only strip if something remains after the title (avoid stripping lone "(US)")
      if (rest.includes("/")) return rest;
      break;
    }
  }
  return entry;
}

function stripIpaFlagAndLabel(entry: string): string {
  return stripLeadingDictTitle(entry)
    .replace(/[([]?\s*[\u{1F1E6}-\u{1F1FF}]{2}\s*[)\]]?:?\s*/gu, "")
    .replace(/[([]\s*(?:US|UK|GA|RP|GenAm|American|British|AU)\s*[)\]]\s*:?\s*/gi, "")
    .replace(/^(?:US|UK|GA|RP|GenAm|American|British|AU)\s*:\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractIpaEntries(html: string): string[] {
  if (!html) return [];
  const doc = parseHtml(html);

  // Remove Yomitan dictionary title headers like <i>(seth-oald-ipa (term))</i>
  for (const italic of Array.from(doc.body.querySelectorAll("i"))) {
    const text = (italic.textContent ?? "").trim();
    if (text.startsWith("(") && text.endsWith(")")) {
      italic.remove();
    }
  }

  const listItems = Array.from(doc.body.querySelectorAll("li"));
  let rawEntries: string[];
  if (listItems.length > 0) {
    rawEntries = listItems.map((el) => el.textContent ?? "");
  } else {
    const blockEls = Array.from(doc.body.querySelectorAll("div, p")).filter(
      (el) => !el.querySelector("div, p, li"),
    );
    if (blockEls.length > 0) {
      rawEntries = blockEls.map((el) => el.textContent ?? "");
    } else {
      const normalized = doc.body.innerHTML.replace(/<br\s*\/?>/gi, "\n");
      const text = parseHtml(normalized).body.textContent ?? "";
      rawEntries = text.split(/\n+/);
    }
  }

  // Split entries when multiple flag-prefixed IPAs are concatenated on one line
  const splitEntries = rawEntries.flatMap((raw) =>
    raw
      .replace(/(?<=[^\s([])\s*(?=(?:[([]\s*)?[\u{1F1E6}-\u{1F1FF}]{2})/gu, "\n")
      .split("\n"),
  );

  const entries = unique(
    splitEntries.map((entry) => entry.replace(/\s+/g, " ").trim()).filter(Boolean),
  );

  const usEntries = entries.filter(isUsIpaEntry);
  const selected = usEntries.length > 0 ? usEntries : entries;

  return unique(selected.map(stripIpaFlagAndLabel).filter(Boolean));
}

export function usePitch() {
  const { $ankiFields, $isRootAnkiFields } = useAnkiFieldContext();

  const $isEnglish = createMemo(() => isEnglishExpression($ankiFields.Expression));

  const $ipaEntries = createMemo(() => {
    if (isServer || !$isEnglish()) return [];
    return extractIpaEntries($ankiFields.PitchPosition);
  });

  const $pitchNumbers = createMemo(() => extractPitchNumbers($ankiFields.PitchPosition));

  const $reading = createMemo(() => {
    if (!$isRootAnkiFields() || isServer) return $ankiFields.ExpressionReading;
    const doc = parseHtml($ankiFields.ExpressionFurigana);
    const isRuby = !!doc.querySelector("ruby");
    if (isRuby) return $ankiFields.ExpressionReading;
    return $ankiFields.ExpressionFurigana
      ? $ankiFields["kana:ExpressionFurigana"]
      : $ankiFields.ExpressionReading;
  });

  const $pitchInfos = createMemo(() => {
    if ($isEnglish() && $ipaEntries().length > 0) return [];
    const numbers = $pitchNumbers();
    const reading = $reading();
    if (!numbers.length) return [];
    const pitchCategories = $ankiFields.PitchCategories.split(",").map((s) => {
      return normalizePitchType(s);
    });
    return numbers.map((pitchNum, i) => {
      const result = hatsuon({ reading, pitchNum, locale: "EN" });
      if (
        pitchCategories.length === numbers.length &&
        pitchCategories[i] === "kifuku" &&
        result.patternName !== "heiban"
      ) {
        result.patternName = pitchCategories[i] ?? result.patternName;
      }
      return result;
    });
  });

  const $pitchType = createMemo(() => {
    const info = $pitchInfos()[0];
    if (!info) return undefined;
    return info.patternName as PitchType;
  });

  return { $pitchInfos, $pitchType, $ipaEntries };
}
