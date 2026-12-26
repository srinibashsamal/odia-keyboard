"use strict";
// node --test "tests/*.test.cjs"
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../scripts/formatter.js");

const fmt = (t, o) => F.formatOdiaText(t, o);

test("full pipeline on a typical sentence", () => {
  assert.equal(
    fmt("ରାମ  ଙ୍କର ଘର ।ସେ ଆସିବେ ,ତା ପରେ( ଭାରତ )ଯିବେ । “ ମୁଁ ” କହିଲି"),
    "ରାମଙ୍କର ଘର। ସେ ଆସିବେ, ତା ପରେ (ଭାରତ) ଯିବେ। “ମୁଁ” କହିଲି"
  );
});

test("empty and nullish input give an empty string", () => {
  assert.equal(fmt(""), "");
  assert.equal(fmt(null), "");
  assert.equal(fmt(undefined), "");
});

test("NFC: ଡ଼ (U+0B5C) is stored as ଡ + nukta, other text is composed", () => {
  assert.equal(F.normalizeUnicode("\u0B5C"), "\u0B21\u0B3C");
  assert.equal(F.normalizeUnicode("e\u0301"), "\u00E9");
  assert.equal(F.normalizeUnicode("କ୍ଷ"), "କ୍ଷ");
});

test("ba-phala: ୱ / ଵ after a halanta becomes ବ, a standalone ୱ is kept", () => {
  assert.equal(F.formatBaPhala("ସ୍ୱାଗତ"), "ସ୍ବାଗତ");
  assert.equal(F.formatBaPhala("ଦ୍ୱନ୍ଦ୍ୱ"), "ଦ୍ବନ୍ଦ୍ବ");
  assert.equal(F.formatBaPhala("ଉଜ୍ଜ୍ୱଳ ତତ୍ତ୍ୱ"), "ଉଜ୍ଜ୍ବଳ ତତ୍ତ୍ବ");
  assert.equal(F.formatBaPhala("ସ୍ଵର"), "ସ୍ବର"); // U+0B35
  assert.equal(F.formatBaPhala("ୱେବସାଇଟ ଵ"), "ୱେବସାଇଟ ଵ");
  assert.equal(fmt("ସ୍ୱର ଓ ୱେବସାଇଟ"), "ସ୍ବର ଓ ୱେବସାଇଟ");
  assert.equal(fmt("ସ୍ୱର", { formatBaPhala: false }), "ସ୍ୱର");
});

test("ଡ/ଢ → ଡ଼/ଢ଼ after the first letter, with the documented skips", () => {
  assert.equal(F.formatOdiaCharacters("ପଡିଲା"), "ପଡ଼ିଲା");
  assert.equal(F.formatOdiaCharacters("ଡାକ୍ତର"), "ଡାକ୍ତର"); // word-initial
  assert.equal(F.formatOdiaCharacters("ଦଣ୍ଡ"), "ଦଣ୍ଡ"); // second half of a conjunct
  assert.equal(F.formatOdiaCharacters("ଡ୍ରାମ"), "ଡ୍ରାମ"); // first half
  assert.equal(F.formatOdiaCharacters("ଦଂଡ"), "ଦଂଡ"); // after anusvara
  assert.equal(F.formatOdiaCharacters("abcଡା"), "abcଡା"); // glued to latin
});

test("exception words: built-in stems, custom words, and switching defaults off", () => {
  assert.equal(F.formatOdiaCharacters("ରେଡିଓରେ"), "ରେଡିଓରେ");
  assert.equal(
    F.formatOdiaCharacters("ରେଡିଓ", { useDefaultExceptions: false }),
    "ରେଡ଼ିଓ"
  );
  // a stem must not swallow a following sign: କୋଡ protects କୋଡ, not କୋଡି
  assert.equal(
    F.formatOdiaCharacters("କୋଡ କୋଡି", { exceptions: ["କୋଡ"] }),
    "କୋଡ କୋଡ଼ି"
  );
});

test("whitespace: indentation and line breaks kept, runs collapsed, trailing removed", () => {
  assert.equal(
    F.normalizeWhitespace("  ଇଣ୍ଡେଣ୍ଟ   ଶବ୍ଦ  \n\n   \nଶେଷ   "),
    "  ଇଣ୍ଡେଣ୍ଟ ଶବ୍ଦ\n\n\nଶେଷ"
  );
  assert.equal(F.normalizeWhitespace("କ  ଖ\r\nଗ  ଘ\rଙ"), "କ ଖ\r\nଗ ଘ\rଙ");
});

test("punctuation: no space before, one after, technical text untouched", () => {
  assert.equal(F.formatPunctuation("ଶେଷ ।ଆରମ୍ଭ"), "ଶେଷ। ଆରମ୍ଭ");
  assert.equal(F.formatPunctuation("ହଁ ,ନା"), "ହଁ, ନା");
  const tech = "v1.2.3 index.html 10:30 1,00,000 e.g. U.S.A ୧.୫";
  assert.equal(F.formatPunctuation(tech), tech);
  assert.equal(F.formatPunctuation("॥୧॥"), "॥୧॥"); // verse number stays tight
});

test("brackets: tight inside, spaced from Odia outside, code untouched", () => {
  assert.equal(
    F.formatBrackets("ଓଡ଼ିଶା(ଭାରତ) f(x) ( କ )ପ୍ରଶ୍ନ"),
    "ଓଡ଼ିଶା (ଭାରତ) f(x) (କ) ପ୍ରଶ୍ନ"
  );
});

test("quotes: curly and straight pairs, apostrophes and code left alone", () => {
  assert.equal(F.formatQuotes("“ ମୁଁ ” କହିଲି"), "“ମୁଁ” କହିଲି");
  assert.equal(
    F.formatQuotes('don\'t it\'s "  ହେଲୋ  " ଆମେ"କହିଲୁ"ଯେ print("x")'),
    'don\'t it\'s "ହେଲୋ" ଆମେ "କହିଲୁ" ଯେ print("x")'
  );
});

test("case endings: only a separate ending is joined, custom lists work", () => {
  assert.equal(
    F.joinCaseEndings("ରାମ ଙ୍କ ର ଗାଈ ର ରାମ କୁକୁର"),
    "ରାମଙ୍କର ଗାଈର ରାମ କୁକୁର"
  );
  assert.equal(
    F.joinCaseEndings("ରାମ ଠାରୁ", { caseEndings: ["ଠାରୁ"] }),
    "ରାମଠାରୁ"
  );
});

test("each rule can be switched off through its option", () => {
  assert.equal(fmt("ରାମ ଙ୍କର", { joinCaseEndings: false }), "ରାମ ଙ୍କର");
  assert.equal(fmt("ପଡିଲା", { formatOdiaCharacters: false }), "ପଡିଲା");
  assert.equal(fmt("କ  ଖ", { normalizeWhitespace: false }), "କ  ଖ");
  assert.equal(fmt("ଘର ।ସେ", { formatPunctuation: false }), "ଘର ।ସେ");
  assert.equal(fmt("( କ )", { formatBrackets: false }), "( କ )");
  assert.equal(fmt("“ ମୁଁ ”", { formatQuotes: false }), "“ ମୁଁ ”");
  assert.equal(fmt("\u0B5C", { normalizeUnicode: false }), "\u0B5C");
  assert.equal(fmt("ସ୍ୱ", { formatBaPhala: false }), "ସ୍ୱ");
});

test("protected spans: URLs, e-mails, inline and fenced code are not changed", () => {
  assert.equal(
    fmt("ଦେଖ https://example.com/a,b.ତା ପରେ  `x  ,y` mail a.b@c.org ।"),
    "ଦେଖ https://example.com/a,b. ତା ପରେ `x  ,y` mail a.b@c.org।"
  );
  assert.equal(fmt("```\nକ  ,ଖ\n```\nକ  ,ଖ"), "```\nକ  ,ଖ\n```\nକ, ଖ");
  assert.equal(fmt("www.example.com/ଡ"), "www.example.com/ଡ");
  // a URL in brackets keeps the closing bracket outside the span
  assert.equal(fmt("ଲିଙ୍କ (https://x.org/a)"), "ଲିଙ୍କ (https://x.org/a)");
  // code keeps its ୱ-phala
  assert.equal(fmt("`ସ୍ୱ` ସ୍ୱ"), "`ସ୍ୱ` ସ୍ବ");
});

test("formatting is idempotent: format(format(t)) === format(t)", () => {
  const samples = [
    "ରାମ  ଙ୍କ ର ଘର ।ସେ ଆସିବେ ,ତା ପରେ( ଭାରତ )ଯିବେ ।",
    '“ ମୁଁ ”କହିଲି "  ହେଲୋ "ଆମେ ପଡିଲା , ଦଂଡ',
    "ଦେଖ https://example.com/a,b.ତା ପରେ `x  ,y` ॥୧॥",
    "  indent  ,  text\r\nlast line ; ok",
    "ସ୍ୱାଗତ ଦ୍ୱନ୍ଦ୍ୱ ୱେବସାଇଟ",
  ];
  for (const t of samples) {
    const once = fmt(t);
    assert.equal(fmt(once), once, JSON.stringify(t));
  }
});

test("option parsers: dedupe, trim, keep Odia words only", () => {
  assert.deepEqual(F.parseExceptions("ରେଡିଓ, abc ; ରେଡିଓ ।ଟିଭି"), [
    "ରେଡିଓ",
    "ଟିଭି",
  ]);
  assert.deepEqual(F.parseCaseEndings(["ର", " କୁ ", 5]), ["ର", "କୁ"]);
});

test("public registry: rule ids line up with DEFAULT_OPTIONS", () => {
  assert.deepEqual(
    F.RULES.map((r) => r.id),
    [
      "normalizeUnicode",
      "formatBaPhala",
      "formatOdiaCharacters",
      "normalizeWhitespace",
      "joinCaseEndings",
      "formatBrackets",
      "formatPunctuation",
      "formatQuotes",
    ]
  );
  for (const r of F.RULES) {
    assert.equal(F.DEFAULT_OPTIONS[r.id], true, r.id);
    assert.ok(r.label && r.description, r.id);
  }
  assert.ok(Object.isFrozen(F.DEFAULT_OPTIONS));
});
