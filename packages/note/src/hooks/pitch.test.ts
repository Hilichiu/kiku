import { JSDOM } from "jsdom";
import { beforeAll, describe, expect, it } from "vitest";
import { extractIpaEntries, extractPitchNumbers, isEnglishExpression } from "./pitch";

beforeAll(() => {
  const dom = new JSDOM();
  globalThis.DOMParser = dom.window.DOMParser;
  globalThis.Node = dom.window.Node;
  globalThis.Element = dom.window.Element;
});

describe("extractPitchNumbers", () => {
  it("should extract unique pitch numbers from multiple items", () => {
    const html = `<ol><li><span style="display:inline;"><span>[</span><span>0</span><span>]</span></span></li><li><span style="display:inline;"><span>[</span><span>0</span><span>]</span></span></li><li><span style="display:inline;"><span>[</span><span>0</span><span>]</span></span></li><li><span style="display:inline;"><span>[</span><span>0</span><span>]</span></span></li></ol>`;
    expect(extractPitchNumbers(html)).toEqual([0]);
  });

  it("should extract a single pitch number", () => {
    const html = `<span style="display:inline;"><span>[</span><span>2</span><span>]</span></span>`;
    expect(extractPitchNumbers(html)).toEqual([2]);
  });

  it("should extract pitch number from a group", () => {
    const html = `<div class="pa-positions__group" data-details="アクセント辞典"><div class="pa-positions__dictionary"><div class="pa-positions__dictionary-inner">アクセント辞典</div></div><ol><li><span style="display:inline;"><span>[</span><span>0</span><span>]</span></span></li></ol></div>`;
    expect(extractPitchNumbers(html)).toEqual([0]);
  });

  it("should extract a different pitch number from a group", () => {
    const html = `<div class="pa-positions__group" data-details="アクセント辞典"><div class="pa-positions__dictionary"><div class="pa-positions__dictionary-inner">アクセント辞典</div></div><ol><li><span style="display:inline;"><span>[</span><span>3</span><span>]</span></span></li></ol></div>`;
    expect(extractPitchNumbers(html)).toEqual([3]);
  });

  it("should handle empty string", () => {
    expect(extractPitchNumbers("")).toEqual([]);
  });

  it("should handle multiple unique numbers", () => {
    const html = `
      <ol>
        <li><span>[</span><span>0</span><span>]</span></li>
        <li><span>[</span><span>2</span><span>]</span></li>
      </ol>
    `;
    expect(extractPitchNumbers(html)).toEqual([0, 2]);
  });

  it("should handle plain text format 'アクセント辞典: 0'", () => {
    const html = "アクセント辞典: 0";
    expect(extractPitchNumbers(html)).toEqual([0]);
  });

  it("should handle list with labels 'アクセント辞典: 0', 'アクセント辞典: 3'", () => {
    const html = "<ol><li>アクセント辞典: 0</li><li>アクセント辞典: 3</li></ol>";
    expect(extractPitchNumbers(html)).toEqual([0, 3]);
  });

  it("should handle list with bracketed numbers '<ol><li>[2]</li></ol>'", () => {
    const html = "<ol><li>[2]</li></ol>";
    expect(extractPitchNumbers(html)).toEqual([2]);
  });

  it("should handle full-width numbers '［０］'", () => {
    const html = "［０］";
    expect(extractPitchNumbers(html)).toEqual([0]);
  });

  it("should ignore large numbers that are likely not pitch accents (e.g., years)", () => {
    const html = "アクセント辞典 (2024): 0, 2";
    expect(extractPitchNumbers(html)).toEqual([0, 2]);
  });
});

describe("isEnglishExpression", () => {
  it("should detect English words and phrases", () => {
    expect(isEnglishExpression("drab")).toBe(true);
    expect(isEnglishExpression("break a leg")).toBe(true);
    expect(isEnglishExpression("<b>drab</b>")).toBe(true);
  });

  it("should return false for Japanese, mixed, and empty strings", () => {
    expect(isEnglishExpression("けたたましい")).toBe(false);
    expect(isEnglishExpression("城壁")).toBe(false);
    expect(isEnglishExpression("OCRオーバーレイ")).toBe(false);
    expect(isEnglishExpression("")).toBe(false);
  });
});

describe("extractIpaEntries", () => {
  it("should keep only the US pronunciation and strip flags", () => {
    const html = `<ul><li>(🇬🇧) /kʌlə/</li><li>(🇺🇸) /kʌlɚ/</li></ul>`;
    expect(extractIpaEntries(html)).toEqual(["/kʌlɚ/"]);
  });

  it("should handle <br>-separated and div-wrapped entries", () => {
    expect(extractIpaEntries("(🇺🇸) /dræb/<br>(🇬🇧) /dræb/")).toEqual(["/dræb/"]);
    expect(extractIpaEntries("<div>(🇬🇧) /kʌlə/</div><div>(🇺🇸) /kʌlɚ/</div>")).toEqual([
      "/kʌlɚ/",
    ]);
  });

  it("should deduplicate entries and handle empty input", () => {
    const html = `<ul><li>(🇺🇸) /dræb/</li><li>(🇺🇸) /dræb/</li></ul>`;
    expect(extractIpaEntries(html)).toEqual(["/dræb/"]);
    expect(extractIpaEntries("")).toEqual([]);
  });

  it("should handle text labels (US/UK/AU) and keep non-US fallback when no US entry exists", () => {
    const html = `<ul><li>(AU) /dræb/</li><li>(UK) /dræb/</li><li>(US) /dræb/</li></ul>`;
    expect(extractIpaEntries(html)).toEqual(["/dræb/"]);
    expect(extractIpaEntries("<ul><li>(🇬🇧) /kʌlə/</li></ul>")).toEqual(["/kʌlə/"]);
  });

  it("should strip Yomitan dictionary titles and split concatenated flag-prefixed IPAs", () => {
    expect(
      extractIpaEntries(
        `<ul><li><i>(seth-oald-ipa (term))</i>🇺🇸 /ɡræsp/🇬🇧 /ɡrɑːsp/</li></ul>`,
      ),
    ).toEqual(["/ɡræsp/"]);
    expect(
      extractIpaEntries(`<i>(IPA)</i> (🇺🇸) /ɡræsp/(🇬🇧) /ɡrɑːsp/`),
    ).toEqual(["/ɡræsp/"]);
    expect(
      extractIpaEntries(`(seth-oald-ipa (term))🇺🇸 /ɡræsp/🇬🇧 /ɡrɑːsp/`),
    ).toEqual(["/ɡræsp/"]);
  });
});
