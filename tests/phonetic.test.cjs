"use strict";
// node --test "tests/*.test.cjs"
const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("../scripts/phonetic.js");

const HALANTA = "\u0B4D";
const both = (fn) => ["itrans", "odia"].forEach(fn);

test("ITRANS is the default scheme, and unknown schemes fall back to it", () => {
  assert.equal(P.defaultScheme, "itrans");
  assert.equal(P.convert("kRRiShNa"), "କୃଷ୍ଣ");
  assert.equal(P.convert("kRRiShNa", "no-such-scheme"), "କୃଷ୍ଣ");
  assert.deepEqual(
    P.schemes.map((s) => s.id),
    ["odia", "itrans"]
  );
});

test("scheme differences: oo, v and the vocalic r spelling", () => {
  assert.equal(P.convert("oo", "itrans"), "ଊ");
  assert.equal(P.convert("oo", "odia"), "ଓ");
  assert.equal(P.convert("voo", "itrans"), "ୱୂ");
  assert.equal(P.convert("voo", "odia"), "ବୋ");
  assert.equal(P.convert("vana", "itrans"), "ୱନ");
  assert.equal(P.convert("vana", "odia"), "ବନ");
  assert.equal(P.convert("kR^iShNa", "itrans"), "କୃଷ୍ଣ");
  assert.equal(P.convert("kRi^ShNa", "odia"), "କୃଷ୍ଣ");
});

test("ITRANS-only spellings are plain text or other letters in Odia-style", () => {
  assert.equal(P.convert(".D", "itrans"), "ଡ଼");
  assert.equal(P.convert(".Dh", "itrans"), "ଢ଼");
  assert.equal(P.convert("shh", "itrans"), "ଷ");
  assert.equal(P.convert("a.n", "itrans"), "ଅଂ");
  assert.equal(P.convert(".D", "odia"), "।ଡ");
  assert.equal(P.convert("shh", "odia"), "ଶ୍ହ");
});

test("examples in each scheme description hold", () => {
  for (const s of P.schemes) {
    const examples = s.description.split("Example:")[1];
    assert.ok(examples, `${s.id} has examples`);
    for (const pair of examples.split(",")) {
      const [roman, odia] = pair.split("→").map((x) => x.trim());
      assert.equal(P.convert(roman, s.id), odia, `${s.id}: ${roman}`);
    }
  }
});

test("consonant clusters get a halanta between consonants", () =>
  both((s) => {
    assert.equal(P.convert("kta", s), "କ" + HALANTA + "ତ");
    assert.equal(P.convert("str", s), "ସ୍ତ୍ର");
    assert.equal(P.convert("rAma", s), "ରାମ");
    // no halanta before a vowel or at the end of a word
    assert.equal(P.convert("kak", s), "କକ");
  }));

test("explicit halanta: .h in ITRANS, _ in Odia-style", () => {
  assert.equal(P.convert("k.h", "itrans"), "କ" + HALANTA);
  assert.equal(P.convert("k_", "odia"), "କ" + HALANTA);
  assert.equal(P.convert("k_", "itrans"), "କ_");
  assert.equal(P.convert("k.h", "odia"), "କ।ହ");
});

test("ya-phala: y after a consonant becomes ୟ, otherwise ଯ", () =>
  both((s) => {
    assert.equal(P.convert("satya", s), "ସତ୍ୟ");
    assert.equal(P.convert("vidyaa", s).slice(1), "ିଦ୍ୟା");
    assert.equal(P.convert("kya", s), "କ୍ୟ");
    assert.equal(P.convert("yaa", s), "ଯା");
    assert.equal(P.convert("Ya", s), "ୟ");
  }));

test("ba-phala: w / v / V after a consonant is always written with ବ", () => {
  both((s) => {
    assert.equal(P.convert("swaagata", s), "ସ୍ବାଗତ");
    assert.equal(P.convert("dwa", s), "ଦ୍ବ");
    assert.equal(P.convert("tattwa", s), "ତତ୍ତ୍ବ");
    assert.equal(P.convert("sVa", s), "ସ୍ବ");
    // not after a consonant: the letter itself is kept
    assert.equal(P.convert("wa", s), "ୱ");
    assert.equal(P.convert("Va", s), "ଵ");
  });
  assert.equal(P.convert("sva", "itrans"), "ସ୍ବ");
  assert.equal(P.convert("sva", "odia"), "ସ୍ବ");
  for (const s of ["itrans", "odia"])
    assert.ok(!/\u0B4D[\u0B71\u0B35]/.test(P.convert("swadwatwa", s)), s);
});

test("vowels: independent at the start, matra after a consonant", () =>
  both((s) => {
    assert.equal(P.convert("a", s), "ଅ");
    assert.equal(P.convert("aa", s), "ଆ");
    assert.equal(P.convert("kaa", s), "କା");
    assert.equal(P.convert("ki", s), "କି");
    assert.equal(P.convert("kau", s), "କୌ");
    assert.equal(P.convert("kAI", s), "କାଈ");
  }));

test("signs, punctuation and digits", () =>
  both((s) => {
    assert.equal(P.convert("kaM", s), "କଂ");
    assert.equal(P.convert("kaH", s), "କଃ");
    assert.equal(P.convert("^", s), "ଁ");
    assert.equal(P.convert("a.a", s), "ଅଽ");
    assert.equal(P.convert(".", s), "।");
    assert.equal(P.convert("|", s), "।");
    assert.equal(P.convert("..", s), "॥");
    assert.equal(P.convert("||", s), "॥");
    assert.equal(P.convert("1209", s), "୧୨୦୯");
  }));

test("tokenize matches longest first (chh before ch before c)", () => {
  const roman = (raw) => P.tokenize(raw, "itrans").map((u) => u.r);
  assert.deepEqual(roman("chha"), ["chh", "a"]);
  assert.deepEqual(roman("cha"), ["ch", "a"]);
  assert.deepEqual(roman("ca"), ["c", "a"]);
  assert.deepEqual(roman("kSha"), ["kSh", "a"]);
  assert.deepEqual(roman("RRi"), ["RRi"]);
  assert.deepEqual(
    P.tokenize("kaa", "itrans").map((u) => u.t),
    ["C", "V"]
  );
});

test("tokenize passes unknown characters through as one-character O units", () => {
  const units = P.tokenize("k,@", "itrans");
  assert.deepEqual(
    units.map((u) => [u.t, u.v]),
    [
      ["C", "କ"],
      ["O", ","],
      ["O", "@"],
    ]
  );
  assert.equal(P.convert("k,", "itrans"), "କ,");
});

test("conjunct letters: x/ksh → କ୍ଷ, jn/GY → ଜ୍ଞ", () =>
  both((s) => {
    for (const r of ["x", "ksh", "kSh"]) assert.equal(P.convert(r, s), "କ୍ଷ");
    for (const r of ["jn", "GY"]) assert.equal(P.convert(r, s), "ଜ୍ଞ");
  }));

test("output is already NFC (ଡ଼ / ଢ଼ come out as base + nukta)", () =>
  both((s) => {
    for (const r of [
      "R",
      "Rh",
      ".D",
      ".Dh",
      "kRRiShNa",
      "x",
      "satya",
      "baRa",
    ]) {
      const out = P.convert(r, s);
      assert.equal(out, out.normalize("NFC"), `${s}: ${r}`);
    }
    assert.deepEqual(
      [...P.convert("R", s)].map((c) => c.codePointAt(0)),
      [0x0b21, 0x0b3c]
    );
  }));

test("TOKEN_CHAR covers the roman alphabet of the schemes", () => {
  for (const c of "aZ09.|_^~") assert.ok(P.TOKEN_CHAR.test(c), c);
  for (const c of " ,@-\n") assert.ok(!P.TOKEN_CHAR.test(c), JSON.stringify(c));
});
