// rule-based odia text formatter. no DOM here, so node can require it too.
// every rule is its own function and listed in RULES, so the editor can switch
// them on/off one by one. formatOdiaText(formatOdiaText(t)) === formatOdiaText(t)
(function (root) {
  "use strict";

  const NUKTA = "\u0B3C";
  const VIRAMA = "\u0B4D";
  const ANUSVARA = "\u0B02";
  const ZWNJ = "\u200C";
  const ZWJ = "\u200D";

  // ---------------------------------------------------------------------------
  // character classes
  // ---------------------------------------------------------------------------
  // odia letters + vowel signs + marks (no digits, fractions or isshar)
  const ODIA_LM = /[\u0B01-\u0B63\u0B71]/;
  // a run of these is treated as one odia word
  const ODIA_WORD = /[\u0B01-\u0B63\u0B71\u200C\u200D]+/g;
  // anything that counts as "text" right after a punctuation mark.
  // \p{Co} = private use, i.e. the placeholders of protected spans (urls, code...)
  const TEXT = /[\p{L}\p{M}\p{N}\p{Co}]/u;
  const LETTER = /\p{L}/u;
  const DIGIT = /\p{Nd}/u;
  // latin letters, ascii digits, placeholders: "technical" neighbours (a.b, 1.2, v1.2)
  const TECH = /[\p{Script=Latin}0-9_\p{Co}]/u;
  // a latin letter or digit glued to an apostrophe means don't, it's, 90's...
  const LATIN_ALNUM = /[\p{Script=Latin}0-9]/u;

  // punctuation that gets "no space before, one space after"
  const PUNCT = "\u0964\u0965.\u2026!?,;:"; // । ॥ . … ! ? , ; :
  const isPunct = (c) => c !== undefined && c !== "" && PUNCT.includes(c);
  const OPEN_BRACKETS = "([{";
  const CLOSE_BRACKETS = ")]}";
  const OPEN_QUOTES = "\u201C\u2018"; // “ ‘
  const SPACE_RUN = /[ \u00A0\u2000-\u200A\u202F\u205F\u3000]{2,}/g;

  // ---------------------------------------------------------------------------
  // protected spans: code, urls and e-mail addresses are swapped for
  // placeholders before any rule runs and put back at the very end
  // ---------------------------------------------------------------------------
  const PH_OPEN = "\uE000";
  const PH_CLOSE = "\uE001";
  const PH_DIGIT = 0xe100; // index written in base 16 using U+E100..U+E10F
  const PH_RE = /\uE000([\uE100-\uE10F]+)\uE001/g;

  const PROTECT = [
    /```[\s\S]*?```/g, // fenced code block
    /`[^`\n]+`/g, // inline code
    /\b(?:https?|ftp):\/\/[^\s<>"'\u201C\u201D\u2018\u2019\u0B00-\u0B7F\u0964\u0965]+/gi, // url
    /\bwww\.[^\s<>"'\u201C\u201D\u2018\u2019\u0B00-\u0B7F\u0964\u0965]+/gi, // www.example.com
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, // e-mail
  ];

  // a url never ends in sentence punctuation or an unmatched closing bracket
  function trimUrl(url) {
    let end = url.length;
    for (;;) {
      const c = url[end - 1];
      if (/[.,;:!?\u2026]/.test(c)) {
        end--;
        continue;
      }
      if (c === ")" || c === "]") {
        const body = url.slice(0, end);
        const open = c === ")" ? "(" : "[";
        if (body.split(open).length < body.split(c).length) {
          end--;
          continue;
        }
      }
      return url.slice(0, end);
    }
  }

  function encodeIndex(i) {
    return Array.from(i.toString(16), (d) =>
      String.fromCharCode(PH_DIGIT + parseInt(d, 16))
    ).join("");
  }

  function decodeIndex(s) {
    return parseInt(
      Array.from(s, (c) => (c.charCodeAt(0) - PH_DIGIT).toString(16)).join(""),
      16
    );
  }

  function protect(text) {
    // text that already holds our sentinels can't be masked safely, leave it as is
    if (text.includes(PH_OPEN) || text.includes(PH_CLOSE))
      return { text, spans: null };
    const spans = [];
    const keep = (s) => PH_OPEN + encodeIndex(spans.push(s) - 1) + PH_CLOSE;
    let out = text;
    PROTECT.forEach((re, i) => {
      const isUrl = i === 2 || i === 3;
      out = out.replace(re, (m) => {
        if (!isUrl) return keep(m);
        const url = trimUrl(m);
        return url ? keep(url) + m.slice(url.length) : m;
      });
    });
    return { text: out, spans };
  }

  function restore(text, spans) {
    if (!spans || !spans.length) return text;
    // a span can hold an earlier placeholder (a url glued to inline code),
    // so repeat until nothing is left to put back
    for (let guard = 0; guard < 8; guard++) {
      const next = text.replace(PH_RE, (m, idx) => {
        const s = spans[decodeIndex(idx)];
        return s === undefined ? m : s;
      });
      if (next === text) break;
      text = next;
    }
    return text;
  }

  // "x  )" -> "x)": drops the spaces in front of a match of `re` (which must start
  // with the spaces) when there is text before them. nothing outside the
  // spaces is consumed, so ") )" and "” ”" are handled in one pass
  function dropSpaceBefore(line, re) {
    return line.replace(re, (m, at, s) =>
      at > 0 && /\S/.test(s[at - 1]) ? m.replace(/^[ \t]+/, "") : m
    );
  }

  // run fn on every line and keep the original line breaks (\n, \r\n, \r)
  function mapLines(text, fn) {
    const parts = text.split(/(\r\n|\r|\n)/);
    for (let i = 0; i < parts.length; i += 2) parts[i] = fn(parts[i]);
    return parts.join("");
  }

  // ---------------------------------------------------------------------------
  // 1. unicode
  // ---------------------------------------------------------------------------
  // NFC keeps every vowel sign, virama, nukta and conjunct intact. note that
  // ଡ଼ (U+0B5C) and ଢ଼ (U+0B5D) are composition exclusions, so NFC stores
  // them as ଡ + ଼ and ଢ + ଼. both forms render the same.
  function ruleUnicode(text) {
    return typeof text.normalize === "function" ? text.normalize("NFC") : text;
  }

  // ---------------------------------------------------------------------------
  // 1b. ba-phala: a phala is always written with ବ, never ୱ or ଵ
  // ---------------------------------------------------------------------------
  // only right after the halanta, so a standalone ୱ (ୱେବସାଇଟ) is left alone
  const WA_PHALA = /\u0B4D[\u0B71\u0B35]/g;
  function ruleBaPhala(text) {
    return text.replace(WA_PHALA, VIRAMA + "\u0B2C");
  }

  // ---------------------------------------------------------------------------
  // 2. whitespace
  // ---------------------------------------------------------------------------
  // leading indentation is kept, inner runs of spaces become one space,
  // trailing whitespace goes. line breaks and blank lines are untouched.
  function ruleWhitespace(text) {
    return mapLines(text, (line) => {
      if (!/\S/.test(line)) return "";
      const indent = line.match(/^[^\S\r\n]*/)[0];
      const body = line
        .slice(indent.length)
        .replace(/[^\S\r\n]+$/, "")
        .replace(SPACE_RUN, " ");
      return indent + body;
    });
  }

  // ---------------------------------------------------------------------------
  // 3. punctuation
  // ---------------------------------------------------------------------------
  // rule 2: no space before । ॥ . … ! ? , ; :
  function removeSpaceBefore(line) {
    return line.replace(
      /(\S)([ \t]+)(?=[\u0964\u0965.\u2026!?,;:])/g,
      (m, prev, sp, at, s) => {
        const p = s[at + m.length];
        const after = s[at + m.length + 1];
        // ".NET", ":root", " .5" - the mark belongs to what follows it
        if (
          (p === "." || p === ":" || p === ",") &&
          after !== undefined &&
          TECH.test(after)
        )
          return m;
        // ":)" ";)" smileys and similar are left alone
        if (
          (p === ":" || p === ";") &&
          after !== undefined &&
          CLOSE_BRACKETS.includes(after)
        )
          return m;
        return prev;
      }
    );
  }

  // ॥୧॥ / ।୨। verse numbering stays tight
  function isVerseNumber(line, i) {
    let j = i;
    if (!DIGIT.test(line[j] || "")) return false;
    while (DIGIT.test(line[j] || "")) j++;
    return line[j] === "\u0964" || line[j] === "\u0965";
  }

  // rule 1: exactly one space after punctuation that is followed by text
  function addSpaceAfter(line) {
    let out = "";
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      out += c;
      if (!isPunct(c)) continue;
      const prev = line[i - 1];
      const next = line[i + 1];
      if (next === undefined) continue;
      const startsText =
        TEXT.test(next) ||
        OPEN_BRACKETS.includes(next) ||
        OPEN_QUOTES.includes(next);
      if (!startsText) continue;
      // the mark must be attached to the word before it (" :D", " .5" stay)
      if (prev === undefined || /\s/.test(prev)) continue;
      // 1.5  10:30  1,00,000  ୧.୫
      if (".,:".includes(c) && DIGIT.test(prev) && DIGIT.test(next)) continue;
      // e.g.  U.S.A  index.html  v1.2.3  3:1  C:
      if ((c === "." || c === ":") && TECH.test(prev) && TECH.test(next))
        continue;
      if ((c === "\u0964" || c === "\u0965") && isVerseNumber(line, i + 1))
        continue;
      out += " ";
    }
    return out;
  }

  function rulePunctuation(text) {
    return mapLines(text, (line) => addSpaceAfter(removeSpaceBefore(line)));
  }

  // ---------------------------------------------------------------------------
  // 4. brackets
  // ---------------------------------------------------------------------------
  function ruleBrackets(text) {
    return mapLines(text, (line) =>
      // "ଭାରତ )" -> "ଭାରତ)"
      dropSpaceBefore(line, /[ \t]+[)\]}]/g)
        // "( ଭାରତ" -> "(ଭାରତ"
        .replace(/([(\[{])[ \t]+(?=\S)/g, "$1")
        // "ଓଡ଼ିଶା(ଭାରତ)" -> "ଓଡ଼ିଶା (ଭାରତ)". only after odia, so code like f(x) stays
        .replace(/([\u0B01-\u0B63\u0B71])([(\[{])/g, "$1 $2")
        // "(କ)ପ୍ରଶ୍ନ" -> "(କ) ପ୍ରଶ୍ନ"
        .replace(/([)\]}])([\u0B05-\u0B39\u0B5C-\u0B61\u0B71])/g, "$1 $2")
    );
  }

  // ---------------------------------------------------------------------------
  // 5. quotes
  // ---------------------------------------------------------------------------
  // should an opening quote get a space in front? only in odia context, so
  // code like {"a":"b"} or print("x") keeps its shape
  function spaceBeforeOpen(prev, prev2) {
    if (prev === undefined || /\s/.test(prev)) return false;
    if (ODIA_LM.test(prev)) return true;
    if (prev === "\u0964" || prev === "\u0965") return true;
    return isPunct(prev) && prev2 !== undefined && ODIA_LM.test(prev2);
  }

  // straight quotes are paired left to right inside a line. a line with an odd
  // count is left alone because the pairs can't be known for sure
  function pairStraight(line, q) {
    const parts = line.split(q);
    if (parts.length < 3 || parts.length % 2 === 0) return line;
    for (let k = 1; k < parts.length; k += 2) {
      // inside the pair: no space after the opening / before the closing quote
      parts[k] = parts[k].replace(/^[ \t]+/, "").replace(/[ \t]+$/, "");
    }
    for (let k = 0; k < parts.length; k += 2) {
      let seg = parts[k];
      // segment after a closing quote
      if (k > 0 && seg && LETTER.test(seg[0])) seg = " " + seg;
      // segment before an opening quote
      if (
        k < parts.length - 1 &&
        seg &&
        spaceBeforeOpen(seg[seg.length - 1], seg[seg.length - 2])
      )
        seg += " ";
      parts[k] = seg;
    }
    return parts.join(q);
  }

  function formatCurly(line) {
    // ଆସିବି ” -> ଆସିବି”. ’ is also an apostrophe (’s, ’n’, ’90s), so a ’
    // followed by a latin letter or digit is never treated as a closing quote
    line = dropSpaceBefore(
      line,
      /[ \t]+(?:\u201D|\u2019(?![\p{Script=Latin}0-9]))/gu
    );
    return (
      line
        // “ ମୁଁ  ->  “ମୁଁ   and  ‘ ମୁଁ -> ‘ମୁଁ
        .replace(/([\u201C\u2018])[ \t]+(?=\S)/g, "$1")
        // space before an opening quote / after a closing quote
        .replace(/([^\s])([\u201C\u2018])/g, (m, prev, q, at, s) =>
          spaceBeforeOpen(prev, s[at - 1]) ? prev + " " + q : m
        )
        .replace(/\u201D(?=\p{L})/gu, "\u201D ")
        .replace(/\u2019(?=[\u0B05-\u0B39\u0B5C-\u0B61\u0B71])/g, "\u2019 ")
    );
  }

  function ruleQuotes(text) {
    return mapLines(text, (line) => {
      line = formatCurly(line);
      line = pairStraight(line, '"');
      // ' is skipped when any of them touches a latin letter or digit:
      // don't, it's, students', 5'10" are apostrophes / marks, not quotes
      if (line.includes("'")) {
        let apostrophe = false;
        for (
          let i = line.indexOf("'");
          i !== -1;
          i = line.indexOf("'", i + 1)
        ) {
          if (
            LATIN_ALNUM.test(line[i - 1] || "") ||
            LATIN_ALNUM.test(line[i + 1] || "")
          ) {
            apostrophe = true;
            break;
          }
        }
        if (!apostrophe) line = pairStraight(line, "'");
      }
      return line;
    });
  }

  // ---------------------------------------------------------------------------
  // 6. odia characters: ଡ -> ଡ଼, ଢ -> ଢ଼ after the first letter of a word
  // ---------------------------------------------------------------------------
  // words (or word stems) where a medial ଡ / ଢ really is ḍa / ḍha.
  // a stem also covers inflected forms (ରେଡିଓ -> ରେଡିଓରେ) as long as the next
  // character starts a new letter rather than adding a sign to the stem.
  const DEFAULT_EXCEPTIONS = [
    "ରେଡିଓ",
    "ଭିଡିଓ",
    "ଅଡିଓ",
    "ଷ୍ଟୁଡିଓ",
    "ମିଡିଆ",
    "ଅଡିଟ",
    "ଏଡିଟର",
    "ଆଡମିନ",
    "ମୋଡେଲ",
    "ମୋଡେମ",
    "ଲିଡର",
    "ପାଉଡର",
    "ଡେଡଲାଇନ",
    "ଡାଉନଲୋଡ",
    "ଅପଲୋଡ",
    "କାନାଡା",
    "ଫ୍ଲୋରିଡା",
    "ଆଇଡି",
  ];

  function parseExceptions(list) {
    const words = Array.isArray(list)
      ? list
      : String(list || "").split(/[\s,;\u0964\u0965]+/);
    const out = [];
    for (const w of words) {
      if (typeof w !== "string") continue;
      const t = w.trim().normalize("NFC");
      if (t && /[\u0B00-\u0B7F]/.test(t) && !out.includes(t)) out.push(t);
    }
    return out;
  }

  // returns how many leading characters of word are covered by an exception
  function exceptionLength(word, exceptions) {
    let best = 0;
    for (const ex of exceptions) {
      if (ex.length <= best || !word.startsWith(ex)) continue;
      const next = word[ex.length];
      // ରେଡିଓ matches ରେଡିଓରେ, but କୋଡ must not match କୋଡି
      if (next === undefined || !/[\p{M}\u200C\u200D]/u.test(next))
        best = ex.length;
    }
    return best;
  }

  function convertWord(word, exceptions) {
    const skip = exceptionLength(word, exceptions);
    let out = "";
    for (let j = 0; j < word.length; j++) {
      const c = word[j];
      out += c;
      if (c !== "\u0B21" && c !== "\u0B22") continue; // ଡ ଢ
      if (j === 0 || j < skip) continue; // word-initial, or protected
      const next = word[j + 1];
      if (next === NUKTA) continue; // already ଡ଼ / ଢ଼
      if (next === VIRAMA) continue; // first half of a conjunct: ଡ୍ର, ଡ୍ଡ
      let p = j - 1;
      if (word[p] === ZWJ || word[p] === ZWNJ) p--;
      if (word[p] === VIRAMA) continue; // second half of a conjunct: ଣ୍ଡ, ଣ୍ଢ
      if (word[j - 1] === ANUSVARA) continue; // ଦଂଡ: the nasal keeps it hard
      out += NUKTA;
    }
    return out;
  }

  function ruleOdiaCharacters(text, options) {
    const opts = options || {};
    const exceptions = parseExceptions(
      (opts.useDefaultExceptions === false ? [] : DEFAULT_EXCEPTIONS).concat(
        parseExceptions(opts.exceptions)
      )
    );
    return text.replace(ODIA_WORD, (word, at, s) => {
      // glued to latin text or a protected span (abcଡା): not an odia word
      const before = s[at - 1];
      if (before !== undefined && /[\p{Script=Latin}0-9\p{Co}]/u.test(before))
        return word;
      return convertWord(word, exceptions);
    });
  }

  // ---------------------------------------------------------------------------
  // 7. case endings (ବିଭକ୍ତି): "ରାମ ଙ୍କର" -> "ରାମଙ୍କର"
  // ---------------------------------------------------------------------------
  // an ending typed as its own word is joined to the odia word before it.
  // it must stand alone: the ର of ରାମ or the କୁ of କୁକୁର is never touched.
  const DEFAULT_CASE_ENDINGS = ["ର", "କୁ", "ଙ୍କ", "ଙ୍କୁ", "ଙ୍କର", "ରେ"];

  function parseCaseEndings(list) {
    return parseExceptions(list);
  }

  function ruleCaseEndings(text, options) {
    const opts = options || {};
    const endings = parseCaseEndings(
      opts.caseEndings === undefined ? DEFAULT_CASE_ENDINGS : opts.caseEndings
    )
      // longest first, so ଙ୍କର wins over ଙ୍କ
      .sort((a, b) => b.length - a.length)
      .map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (!endings.length) return text;
    const re = new RegExp(
      // odia letter / sign / digit, spaces, the ending, then no more odia letters or signs
      "([\\u0B01-\\u0B63\\u0B66-\\u0B6F\\u0B71])[ \\t\\u00A0]+(" +
        endings.join("|") +
        ")(?![\\u0B01-\\u0B63\\u0B71\\u200C\\u200D])",
      "g"
    );
    return mapLines(text, (line) => {
      // "ରାମ ଙ୍କ ର" needs two joins
      for (let guard = 0; guard < 8; guard++) {
        const next = line.replace(re, "$1$2");
        if (next === line) break;
        line = next;
      }
      return line;
    });
  }

  // ---------------------------------------------------------------------------
  // registry + public api
  // ---------------------------------------------------------------------------
  // order matters: unicode first, then the rest on protected text
  const RULES = [
    {
      id: "normalizeUnicode",
      label: "Unicode normalization (NFC)",
      description:
        "Stores the same character the same way. Odia letters, signs and conjuncts are kept.",
      run: ruleUnicode,
      unprotected: true,
    },
    {
      id: "formatBaPhala",
      label: "ୱ-ଫଳା → ବ-ଫଳା",
      description:
        "ସ୍ୱ → ସ୍ବ, ଦ୍ୱ → ଦ୍ବ (also ଵ). A standalone ୱ, as in ୱେବସାଇଟ, is not changed.",
      run: ruleBaPhala,
    },
    {
      id: "formatOdiaCharacters",
      label: "ଡ → ଡ଼ and ଢ → ଢ଼ after the first letter",
      description:
        "Skips word-initial letters, conjuncts (ଣ୍ଡ, ଡ୍ର), letters after ଂ and the exception words below.",
      run: ruleOdiaCharacters,
    },
    {
      id: "normalizeWhitespace",
      label: "Whitespace cleanup",
      description:
        "One space between words, no trailing spaces. Line breaks and indentation are kept.",
      run: ruleWhitespace,
    },
    {
      id: "joinCaseEndings",
      label: "Join case endings (ବିଭକ୍ତି)",
      description:
        "ରାମ ଙ୍କର → ରାମଙ୍କର, ଗାଈ ର → ଗାଈର. Only an ending typed as a separate word is joined.",
      run: ruleCaseEndings,
    },
    {
      id: "formatBrackets",
      label: "Bracket spacing",
      description:
        "( ଭାରତ ) → (ଭାରତ), with a space before the bracket in Odia text.",
      run: ruleBrackets,
    },
    {
      id: "formatPunctuation",
      label: "Punctuation spacing",
      description:
        "No space before । ॥ . … ! ? , ; : and one space after them.",
      run: rulePunctuation,
    },
    {
      id: "formatQuotes",
      label: "Quotation mark spacing",
      description:
        "“ ମୁଁ ” → “ମୁଁ”. Apostrophes in English words are left alone.",
      run: ruleQuotes,
    },
  ];

  const DEFAULT_OPTIONS = Object.freeze({
    normalizeUnicode: true,
    formatBaPhala: true,
    formatOdiaCharacters: true,
    normalizeWhitespace: true,
    formatPunctuation: true,
    formatBrackets: true,
    formatQuotes: true,
    joinCaseEndings: true,
    caseEndings: DEFAULT_CASE_ENDINGS,
    useDefaultExceptions: true,
    exceptions: [],
  });

  function withDefaults(options) {
    return Object.assign({}, DEFAULT_OPTIONS, options || {});
  }

  // each public rule can also be used on its own; urls, e-mails and code stay protected
  function standalone(rule) {
    return function (input, options) {
      const text = String(input == null ? "" : input);
      if (rule.unprotected) return rule.run(text, withDefaults(options));
      const p = protect(text);
      return restore(rule.run(p.text, withDefaults(options)), p.spans);
    };
  }

  const rule = (id) => standalone(RULES.find((r) => r.id === id));
  const normalizeUnicode = rule("normalizeUnicode");
  const formatBaPhala = rule("formatBaPhala");
  const formatOdiaCharacters = rule("formatOdiaCharacters");
  const normalizeWhitespace = rule("normalizeWhitespace");
  const formatBrackets = rule("formatBrackets");
  const formatPunctuation = rule("formatPunctuation");
  const formatQuotes = rule("formatQuotes");
  const joinCaseEndings = rule("joinCaseEndings");

  function formatOdiaText(input, options) {
    const opts = withDefaults(options);
    let text = String(input == null ? "" : input);
    if (!text) return text;
    const enabled = RULES.filter((r) => opts[r.id] !== false);
    enabled
      .filter((r) => r.unprotected)
      .forEach((r) => (text = r.run(text, opts)));
    const p = protect(text);
    const masked = enabled.filter((r) => !r.unprotected);
    text = p.text;
    // one rule can expose work for an earlier one (removing a space can put a
    // mark next to a word), so repeat until the text stops changing. this is
    // what keeps format(format(t)) === format(t); it settles in 1-2 rounds
    for (let round = 0; round < 5; round++) {
      const before = text;
      masked.forEach((r) => (text = r.run(text, opts)));
      if (text === before) break;
    }
    return restore(text, p.spans);
  }

  const api = {
    formatOdiaText,
    normalizeUnicode,
    formatBaPhala,
    normalizeWhitespace,
    formatPunctuation,
    formatBrackets,
    formatQuotes,
    formatOdiaCharacters,
    joinCaseEndings,
    parseExceptions,
    parseCaseEndings,
    RULES: RULES.map(({ id, label, description }) => ({
      id,
      label,
      description,
    })),
    DEFAULT_OPTIONS,
    DEFAULT_EXCEPTIONS: DEFAULT_EXCEPTIONS.slice(),
    DEFAULT_CASE_ENDINGS: DEFAULT_CASE_ENDINGS.slice(),
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else {
    root.OdiaFormatter = api;
    root.formatOdiaText = formatOdiaText;
  }
})(typeof window !== "undefined" ? window : globalThis);
