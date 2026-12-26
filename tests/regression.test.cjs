"use strict";
// cross-module checks: guide tables, keyboard data and conjunct reference
// node --test "tests/*.test.cjs"
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const P = require("../scripts/phonetic.js");
const F = require("../scripts/formatter.js");

// data.js is a browser script with top-level consts; evaluate it in isolation
const { GROUPS, CONJUNCTS } = new Function(
  fs.readFileSync(path.join(__dirname, "../scripts/data.js"), "utf8") +
    "\nreturn { GROUPS, CONJUNCTS };"
)();

const YA = "\u0B2F"; // ଯ
const YA_PHALA = "\u0B5F"; // ୟ
// ୱ or ଵ right after a halanta: a phala that should have been written with ବ
const WA_PHALA = /\u0B4D[\u0B71\u0B35]/;

function conjunctEntries() {
  const out = [];
  for (const table of CONJUNCTS)
    for (const line of table.data.trim().split("\n")) {
      const m = line.match(/^(.+?) = (\S+) — (.+)$/);
      if (m)
        out.push({
          line,
          parts: m[1].split(" + "),
          result: m[2],
          examples: m[3],
        });
    }
  return out;
}

test("every roman spelling in the guide converts to the Odia it lists", () => {
  for (const s of P.schemes) {
    const g = P.guide(s.id);
    for (const { odia, roman } of g.consonants)
      for (const r of roman)
        assert.equal(P.convert(r, s.id), odia, `${s.id} ${r}`);
    for (const { odia, matra, roman } of g.vowels)
      for (const r of roman) {
        assert.equal(P.convert(r, s.id), odia, `${s.id} ${r}`);
        assert.equal(P.convert("k" + r, s.id), "କ" + matra, `${s.id} k${r}`);
      }
    for (const { odia, roman } of [...g.signs, ...g.punct])
      for (const r of roman)
        assert.equal(P.convert(r, s.id), odia, `${s.id} ${r}`);
  }
});

test("phonetic output survives the formatter's NFC rule unchanged", () => {
  for (const s of P.schemes)
    for (const word of [
      "kRRiShNa",
      "baRa",
      "R",
      "Rh",
      "satya",
      "x",
      "jn",
      "saMskRRita",
    ]) {
      const out = P.convert(word, s.id);
      assert.equal(F.normalizeUnicode(out), out, `${s.id} ${word}`);
    }
});

test("phonetic output needs no ba-phala fix from the formatter", () => {
  for (const s of P.schemes)
    for (const word of ["swaagata", "dwandwa", "tattwa", "sva", "Urdhwa"]) {
      const out = P.convert(word, s.id);
      assert.equal(F.formatBaPhala(out), out, `${s.id} ${word}`);
    }
});

test("conjunct reference: parts join into the result", () => {
  const entries = conjunctEntries();
  assert.ok(entries.length > 50, "tables parsed");
  for (const { line, parts, result } of entries) {
    let joined = parts.join("");
    // ya-phala is written with ଯ in the parts and ୟ in the result
    if (joined.endsWith(YA) && result.endsWith(YA_PHALA))
      joined = joined.slice(0, -1) + YA_PHALA;
    assert.equal(joined.normalize("NFC"), result.normalize("NFC"), line);
  }
});

test("conjunct reference: every example word contains its conjunct", () => {
  for (const { line, result, examples } of conjunctEntries()) {
    if (examples.startsWith("(")) continue; // a note, not example words
    for (const word of examples.split(/,\s*/))
      assert.ok(word.includes(result), `${line} -> ${word}`);
  }
});

test("ba-phala is written with ବ everywhere in the keyboard and reference data", () => {
  for (const g of GROUPS) {
    assert.ok(!WA_PHALA.test(g.or), g.or);
    for (const k of g.keys) assert.ok(!WA_PHALA.test(k.ch), k.ch);
  }
  for (const t of CONJUNCTS) {
    assert.ok(!WA_PHALA.test(t.or), t.or);
    for (const line of t.data.trim().split("\n")) {
      assert.ok(!WA_PHALA.test(line), line);
      assert.ok(!/ \+ [\u0B71\u0B35]( |$)/.test(line), line);
    }
  }
});

test("keyboard conjunct keys are NFC and are real conjuncts", () => {
  const keys = GROUPS.find((g) => g.id === "conjuncts").keys;
  assert.ok(keys.length > 0);
  for (const k of keys) {
    assert.equal(k.ch, k.ch.normalize("NFC"), k.ch);
    assert.ok(k.ch.includes("\u0B4D"), k.ch);
    assert.ok(k.conj);
  }
});
