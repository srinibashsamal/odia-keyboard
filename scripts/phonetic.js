// roman -> odia transliterator for phonetic mode. no DOM here, so node can require it too
(function (root) {
  "use strict";

  const HALANTA = "\u0B4D";
  const DEFAULT_SCHEME = "itrans";

  // [roman, odia]
  // prettier-ignore
  const CONSONANTS = [
    ['k', 'କ'], ['kh', 'ଖ'], ['g', 'ଗ'], ['gh', 'ଘ'], ['~N', 'ଙ'], ['NG', 'ଙ'],
    ['c', 'ଚ'], ['ch', 'ଚ'], ['chh', 'ଛ'], ['Ch', 'ଛ'], ['j', 'ଜ'], ['z', 'ଜ'], ['jh', 'ଝ'], ['~n', 'ଞ'], ['NY', 'ଞ'],
    ['T', 'ଟ'], ['Th', 'ଠ'], ['D', 'ଡ'], ['Dh', 'ଢ'], ['N', 'ଣ'],
    ['t', 'ତ'], ['th', 'ଥ'], ['d', 'ଦ'], ['dh', 'ଧ'], ['n', 'ନ'],
    ['p', 'ପ'], ['ph', 'ଫ'], ['f', 'ଫ'], ['b', 'ବ'], ['bh', 'ଭ'], ['m', 'ମ'],
    ['y', 'ଯ'], ['Y', 'ୟ'], ['r', 'ର'], ['l', 'ଲ'], ['L', 'ଳ'], ['w', 'ୱ'], ['V', 'ଵ'],
    ['sh', 'ଶ'], ['Sh', 'ଷ'], ['S', 'ଷ'], ['s', 'ସ'], ['h', 'ହ'],
    ['R', 'ଡ଼'], ['Rh', 'ଢ଼'],
    ['x', 'କ୍ଷ'], ['ksh', 'କ୍ଷ'], ['kSh', 'କ୍ଷ'], ['GY', 'ଜ୍ଞ'], ['jn', 'ଜ୍ଞ'],
  ];

  // [roman, independent, matra]
  // prettier-ignore
  const VOWELS = [
    ['a', 'ଅ', ''], ['aa', 'ଆ', 'ା'], ['A', 'ଆ', 'ା'],
    ['i', 'ଇ', 'ି'], ['ii', 'ଈ', 'ୀ'], ['I', 'ଈ', 'ୀ'], ['ee', 'ଈ', 'ୀ'],
    ['u', 'ଉ', 'ୁ'], ['uu', 'ଊ', 'ୂ'], ['U', 'ଊ', 'ୂ'],
    ['RRi', 'ଋ', 'ୃ'], ['RRI', 'ୠ', 'ୄ'],
    ['e', 'ଏ', 'େ'], ['ai', 'ଐ', 'ୈ'], ['oi', 'ଐ', 'ୈ'],
    ['o', 'ଓ', 'ୋ'], ['O', 'ଓ', 'ୋ'],
    ['au', 'ଔ', 'ୌ'], ['ou', 'ଔ', 'ୌ'],
  ];

  // signs, digits, punctuation: [roman, odia, S(ign) | P(unct)]
  // prettier-ignore
  const OTHERS = [
    ['M', 'ଂ', 'S'], ['H', 'ଃ', 'S'], ['.N', 'ଁ', 'S'], ['^', 'ଁ', 'S'], ['.a', 'ଽ', 'S'],
    ['.', '।', 'P'], ['|', '।', 'P'], ['..', '॥', 'P'], ['||', '॥', 'P'],
    ['0', '୦', 'P'], ['1', '୧', 'P'], ['2', '୨', 'P'], ['3', '୩', 'P'], ['4', '୪', 'P'],
    ['5', '୫', 'P'], ['6', '୬', 'P'], ['7', '୭', 'P'], ['8', '୮', 'P'], ['9', '୯', 'P'],
  ];

  // each scheme only lists what differs from the shared tables above
  // prettier-ignore
  const SCHEMES = {
    odia: {
      label: "Odia-style",
      description:
        "Casual spelling. oo → ୋ, v → ବ, w → ୱ, Ri^ → ୃ, _ → halanta. Example: yaahaa → ଯାହା, vana → ବନ",
      consonants: [['v', 'ବ']],
      vowels: [['oo', 'ଓ', 'ୋ'], ['Ri^', 'ଋ', 'ୃ']],
      others: [['_', HALANTA, 'S']],
    },
    itrans: {
      label: "ITRANS",
      description:
        "Standard ITRANS. oo → ୂ, v/w → ୱ, R^i → ୃ, .D → ଡ଼, shh → ଷ, .n → ଂ, .h → halanta. Example: kRRiShNa → କୃଷ୍ଣ",
      consonants: [['v', 'ୱ'], ['shh', 'ଷ'], ['.D', 'ଡ଼'], ['.Dh', 'ଢ଼']],
      vowels: [['oo', 'ଊ', 'ୂ'], ['R^i', 'ଋ', 'ୃ']],
      others: [['.n', 'ଂ', 'S'], ['.h', HALANTA, 'S']],
    },
  };

  const parts = (id) => {
    const s = SCHEMES[id] || SCHEMES[DEFAULT_SCHEME];
    return {
      consonants: CONSONANTS.concat(s.consonants),
      vowels: VOWELS.concat(s.vowels),
      others: OTHERS.concat(s.others),
    };
  };

  // one lookup table per scheme, matched longest-first (chh before ch before c)
  const TABLES = {};
  Object.keys(SCHEMES).forEach((id) => {
    const p = parts(id);
    const map = new Map();
    p.consonants.forEach(([r, v]) => map.set(r, { t: "C", r, v }));
    p.vowels.forEach(([r, v, m]) => map.set(r, { t: "V", r, v, m }));
    p.others.forEach(([r, v, t]) => map.set(r, { t, r, v }));
    const maxLen = Math.max(...Array.from(map.keys(), (k) => k.length));
    TABLES[id] = { map, maxLen };
  });

  // anything outside this set ends the current word
  const TOKEN_CHAR = /^[A-Za-z0-9.|_^~]$/;

  function tokenize(raw, scheme) {
    const { map, maxLen } = TABLES[scheme] || TABLES[DEFAULT_SCHEME];
    const units = [];
    let i = 0;
    while (i < raw.length) {
      let hit = null;
      for (let len = Math.min(maxLen, raw.length - i); len > 0; len--) {
        const u = map.get(raw.slice(i, i + len));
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

  // one roman word in, odia out. C+C gets a halanta between (juktakhyara),
  // C+V takes the matra, a bare V is the independent vowel
  function convert(raw, scheme = DEFAULT_SCHEME) {
    const units = tokenize(raw, scheme);
    let out = "";
    for (let i = 0; i < units.length; i++) {
      const u = units[i],
        prev = units[i - 1],
        next = units[i + 1];
      if (u.t === "C") {
        let v = u.v;
        if (prev && prev.t === "C") {
          if (u.r === "y") v = "ୟ"; // ya-phala
          else if (v === "ୱ" || v === "ଵ") v = "ବ"; // ba-phala is always written with ବ
        }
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

  function guide(scheme = DEFAULT_SCHEME) {
    const p = parts(scheme);
    const group = (list) => {
      const m = new Map();
      list.forEach(([r, v]) => {
        if (!m.has(v)) m.set(v, []);
        m.get(v).push(r);
      });
      return Array.from(m, ([v, rs]) => ({ odia: v, roman: rs }));
    };
    const vm = new Map();
    p.vowels.forEach(([r, v, mt]) => {
      const key = v + "|" + mt;
      if (!vm.has(key)) vm.set(key, { odia: v, matra: mt, roman: [] });
      vm.get(key).roman.push(r);
    });
    return {
      vowels: Array.from(vm.values()),
      consonants: group(p.consonants),
      signs: group(p.others.filter((o) => o[2] === "S")),
      punct: group(p.others.filter((o) => o[2] === "P")),
    };
  }

  const api = {
    convert,
    tokenize,
    guide,
    TOKEN_CHAR,
    defaultScheme: DEFAULT_SCHEME,
    schemes: Object.keys(SCHEMES).map((id) => ({
      id,
      label: SCHEMES[id].label,
      description: SCHEMES[id].description,
    })),
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.OdiaPhonetic = api;
})(typeof window !== "undefined" ? window : globalThis);
