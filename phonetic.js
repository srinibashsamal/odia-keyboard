// roman -> odia converter used by the phonetic mode. no DOM in here, so it runs in the browser and in node
(function (root) {
  "use strict";

  const HALANTA = "\u0B4D";

  // consonants, same for both schemes: [roman, odia]
  // prettier-ignore
  const CONSONANTS = [
    ['k', 'କ'], ['kh', 'ଖ'], ['g', 'ଗ'], ['gh', 'ଘ'], ['~N', 'ଙ'], ['NG', 'ଙ'],
    ['c', 'ଚ'], ['ch', 'ଚ'], ['chh', 'ଛ'], ['Ch', 'ଛ'], ['j', 'ଜ'], ['z', 'ଜ'], ['jh', 'ଝ'], ['~n', 'ଞ'], ['NY', 'ଞ'],
    ['T', 'ଟ'], ['Th', 'ଠ'], ['D', 'ଡ'], ['Dh', 'ଢ'], ['N', 'ଣ'],
    ['t', 'ତ'], ['th', 'ଥ'], ['d', 'ଦ'], ['dh', 'ଧ'], ['n', 'ନ'],
    ['p', 'ପ'], ['ph', 'ଫ'], ['f', 'ଫ'], ['b', 'ବ'], ['bh', 'ଭ'], ['v', 'ବ'], ['m', 'ମ'],
    ['y', 'ଯ'], ['Y', 'ୟ'], ['r', 'ର'], ['l', 'ଲ'], ['L', 'ଳ'], ['w', 'ୱ'], ['V', 'ଵ'],
    ['sh', 'ଶ'], ['Sh', 'ଷ'], ['S', 'ଷ'], ['s', 'ସ'], ['h', 'ହ'],
    ['R', 'ଡ଼'], ['Rh', 'ଢ଼'],
    ['x', 'କ୍ଷ'], ['ksh', 'କ୍ଷ'], ['kSh', 'କ୍ଷ'], ['GY', 'ଜ୍ଞ'], ['jn', 'ଜ୍ଞ'],
  ];

  // vowels common to both schemes: [roman, independent, matra]
  // prettier-ignore
  const VOWELS_COMMON = [
    ['i', 'ଇ', 'ି'], ['ii', 'ଈ', 'ୀ'], ['I', 'ଈ', 'ୀ'], ['ee', 'ଈ', 'ୀ'],
    ['u', 'ଉ', 'ୁ'], ['uu', 'ଊ', 'ୂ'], ['U', 'ଊ', 'ୂ'],
    ['RRi', 'ଋ', 'ୃ'], ['Ri^', 'ଋ', 'ୃ'], ['RRI', 'ୠ', 'ୄ'],
    ['e', 'ଏ', 'େ'], ['ai', 'ଐ', 'ୈ'], ['oi', 'ଐ', 'ୈ'],
    ['au', 'ଔ', 'ୌ'], ['ou', 'ଔ', 'ୌ'],
  ];

  const SCHEMES = {
    // odia-style: a = inherent vowel, aa/A = ା, o = ଓ/ୋ
    odia: {
      label: "Odia-style",
      description:
        "a → ଅ (inherent vowel), aa/A → ା, o/O/oo → ୋ. Example: yaahaa → ଯାହା, kathaa → କଥା",
      vowels: [
        ["a", "ଅ", ""],
        ["aa", "ଆ", "ା"],
        ["A", "ଆ", "ା"],
        ["o", "ଓ", "ୋ"],
        ["O", "ଓ", "ୋ"],
        ["oo", "ଓ", "ୋ"],
        ...VOWELS_COMMON,
      ],
    },
    // itrans-like
    itrans: {
      label: "ITRANS",
      description:
        "a → inherent vowel, aa/A → ା. Example: yaahaa → ଯାହା, kathaa → କଥା",
      vowels: [
        ["a", "ଅ", ""],
        ["aa", "ଆ", "ା"],
        ["A", "ଆ", "ା"],
        ["o", "ଓ", "ୋ"],
        ["O", "ଓ", "ୋ"],
        ...VOWELS_COMMON,
      ],
    },
  };

  // signs / digits / punctuation: [roman, odia, type]  (S = sign, P = punct)
  // prettier-ignore
  const OTHERS = [
    ['M', 'ଂ', 'S'], ['H', 'ଃ', 'S'], ['.N', 'ଁ', 'S'], ['^', 'ଁ', 'S'],
    ['_', HALANTA, 'S'], ['.a', 'ଽ', 'S'],
    ['.', '।', 'P'], ['|', '।', 'P'], ['..', '॥', 'P'], ['||', '॥', 'P'],
    ['0', '୦', 'P'], ['1', '୧', 'P'], ['2', '୨', 'P'], ['3', '୩', 'P'], ['4', '୪', 'P'],
    ['5', '୫', 'P'], ['6', '୬', 'P'], ['7', '୭', 'P'], ['8', '୮', 'P'], ['9', '୯', 'P'],
  ];

  // one lookup table per scheme, matched longest-first (chh before ch before c)
  const TABLES = {};
  Object.keys(SCHEMES).forEach((id) => {
    const map = new Map();
    CONSONANTS.forEach(([r, v]) => map.set(r, { t: "C", r, v }));
    SCHEMES[id].vowels.forEach(([r, v, m]) => map.set(r, { t: "V", r, v, m }));
    OTHERS.forEach(([r, v, t]) => map.set(r, { t, r, v }));
    const maxLen = Math.max(...Array.from(map.keys(), (k) => k.length));
    TABLES[id] = { map, maxLen };
  });

  // anything outside this set ends the current word
  const TOKEN_CHAR = /^[A-Za-z0-9.|_^~]$/;

  function tokenize(raw, scheme) {
    const { map, maxLen } = TABLES[scheme] || TABLES.odia;
    const units = [];
    let i = 0;
    while (i < raw.length) {
      let hit = null;
      for (let len = Math.min(maxLen, raw.length - i); len > 0; len--) {
        const u = map.get(raw.substr(i, len));
        if (u) {
          hit = u;
          break;
        }
      }
      if (hit) {
        units.push(hit);
        i += hit.r.length;
      } else {
        units.push({ t: "O", r: raw[i], v: raw[i] });
        i++;
      }
    }
    return units;
  }

  // takes one roman word (no spaces) and gives back odia
  //  consonant + consonant -> conjunct (halanta in between)
  //  consonant + vowel     -> consonant + matra
  //  vowel on its own      -> independent vowel
  //  y after a consonant   -> ୟ (ya-phala), otherwise ଯ
  function convert(raw, scheme = "odia") {
    const units = tokenize(raw, scheme);
    let out = "";
    for (let i = 0; i < units.length; i++) {
      const u = units[i],
        prev = units[i - 1],
        next = units[i + 1];
      if (u.t === "C") {
        let v = u.v;
        if (u.r === "y" && prev && prev.t === "C") v = "ୟ";
        out += v;
        if (next && next.t === "C") out += HALANTA;
      } else if (u.t === "V") {
        out += prev && prev.t === "C" ? u.m : u.v;
      } else {
        out += u.v;
      }
    }
    return out;
  }

  // rows for the guide panel in the UI
  function guide(scheme = "odia") {
    const s = SCHEMES[scheme] || SCHEMES.odia;
    const group = (list) => {
      const m = new Map();
      list.forEach(([r, v]) => {
        if (!m.has(v)) m.set(v, []);
        m.get(v).push(r);
      });
      return Array.from(m, ([v, rs]) => ({ odia: v, roman: rs }));
    };
    const vm = new Map();
    s.vowels.forEach(([r, v, mt]) => {
      const key = v + "|" + mt;
      if (!vm.has(key)) vm.set(key, { odia: v, matra: mt, roman: [] });
      vm.get(key).roman.push(r);
    });
    return {
      vowels: Array.from(vm.values()),
      consonants: group(CONSONANTS),
      signs: group(OTHERS.filter((o) => o[2] === "S")),
      punct: group(OTHERS.filter((o) => o[2] === "P")),
    };
  }

  const api = {
    convert,
    tokenize,
    guide,
    TOKEN_CHAR,
    schemes: Object.keys(SCHEMES).map((id) => ({
      id,
      label: SCHEMES[id].label,
      description: SCHEMES[id].description,
    })),
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.OdiaPhonetic = api;
})(typeof window !== "undefined" ? window : globalThis);
