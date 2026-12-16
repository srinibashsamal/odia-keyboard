"use strict";

// phonetic typing. the word being typed is kept as a roman buffer and
// converted again on every keystroke, so k -> କ, ka -> କା, kk -> କ୍କ

const phBtn = $('[data-action="phonetic"]');
const phBar = $("#phoneticBar");
const phCompose = $("#phCompose");
const phSchemeSel = $("#phScheme");
const phGuideBtn = $("#phGuideBtn");
const phGuide = $("#phGuide");
const PH = window.OdiaPhonetic || null;

let phOn = false;
let phScheme = PH ? PH.defaultScheme : "itrans";
let comp = null; // word being composed: { start, raw, out }

const EXAMPLES = { odia: "yaahaa", itrans: "kRRiShNa" };

function compValid() {
  if (!comp) return false;
  const s = editor.selectionStart,
    e = editor.selectionEnd;
  return (
    s === e &&
    s === comp.start + comp.out.length &&
    editor.value.slice(comp.start, s) === comp.out
  );
}

function endComposition() {
  if (comp && comp.out) rememberRecent(comp.out, true);
  comp = null;
  updateCompose();
}

function updateCompose() {
  if (!phCompose) return;
  if (comp && comp.raw) {
    // raw is TOKEN_CHAR only, so innerHTML is safe here
    phCompose.innerHTML =
      '<span class="ph-raw">' +
      comp.raw +
      '</span><span class="ph-arrow" aria-hidden="true">→</span><span class="ph-out" lang="or">' +
      (comp.out || "") +
      "</span>";
  } else {
    phCompose.textContent = "—";
  }
}

// drop the last roman letter of the word being composed; false if nothing to do
function phBackspace() {
  if (!phOn || !PH || !compValid() || !comp.raw) return false;
  const end = editor.selectionStart;
  comp.raw = comp.raw.slice(0, -1);
  phWrite(PH.convert(comp.raw, phScheme), comp.start, end, "delete");
  if (!comp.raw) endComposition();
  return true;
}

function phWrite(newOut, from, to, kind) {
  editor.setRangeText(newOut, from, to, "end");
  comp.out = newOut;
  rememberSel();
  editHistory.push(kind);
  afterChange();
  updateCompose();
}

editor.addEventListener("beforeinput", (e) => {
  if (!phOn || !PH || e.isComposing || e.inputType === "insertCompositionText")
    return;
  const t = e.inputType;

  if (
    t === "insertText" &&
    e.data &&
    Array.from(e.data).every((ch) => PH.TOKEN_CHAR.test(ch))
  ) {
    e.preventDefault();
    const s = editor.selectionStart,
      en = editor.selectionEnd;
    let to = s;
    if (!compValid()) {
      endComposition();
      comp = { start: s, raw: "", out: "" };
      to = en;
    }
    comp.raw += e.data;
    phWrite(PH.convert(comp.raw, phScheme), comp.start, to, "type");
    return;
  }

  if (t === "deleteContentBackward" && phBackspace()) {
    e.preventDefault();
    return;
  }

  // space, enter, paste, punctuation etc. end the word
  endComposition();
});

// mobile keyboards (Gboard etc.) send composition events instead of insertText,
// so the word stays roman while composing and gets converted when it's committed
editor.addEventListener("compositionend", (e) => {
  const raw = e.data;
  if (
    !phOn ||
    !PH ||
    !raw ||
    !Array.from(raw).every((ch) => PH.TOKEN_CHAR.test(ch))
  )
    return;
  // wait for the final input event to land before touching the text
  setTimeout(() => {
    const end = editor.selectionStart,
      start = end - raw.length;
    if (
      start < 0 ||
      editor.selectionEnd !== end ||
      editor.value.slice(start, end) !== raw
    )
      return;
    endComposition();
    comp = { start, raw, out: "" };
    phWrite(PH.convert(raw, phScheme), start, end, "type");
    endComposition();
  });
});

// Esc puts the raw roman letters back
function revertComposition() {
  if (!phOn || !compValid() || !comp.raw) return false;
  const raw = comp.raw;
  editor.setRangeText(raw, comp.start, comp.start + comp.out.length, "end");
  comp = null;
  endComposition();
  rememberSel();
  editHistory.push("revert");
  afterChange();
  return true;
}

function setPhonetic(on, announce = true) {
  if (!PH) on = false;
  phOn = on;
  endComposition();
  phBtn.setAttribute("aria-pressed", String(on));
  phBar.hidden = !on;
  if (!on) setGuide(false);
  store.set("phonetic.v2", on);
  if (announce)
    toast(on ? "Phonetic mode on - type Roman letters" : "Phonetic mode off");
}

function setScheme(id) {
  if (!PH) return;
  if (!PH.schemes.some((s) => s.id === id)) id = PH.defaultScheme;
  phScheme = id;
  phSchemeSel.value = id;
  store.set("phScheme.v2", id);
  const ex = EXAMPLES[id] || "yaahaa";
  $("#phExample").textContent = ex;
  $("#phExampleOut").textContent = PH.convert(ex, id);
  endComposition();
  renderGuide();
  refreshKeyboardHints();
}

function setGuide(open) {
  phGuide.hidden = !open;
  phGuideBtn.setAttribute("aria-expanded", String(open));
}

function renderGuide() {
  if (!PH) return;
  const g = PH.guide(phScheme);
  const meta = PH.schemes.find((s) => s.id === phScheme);
  $("#phSchemeDesc").textContent = meta ? meta.description : "";
  const grid = $("#phGuideGrid");
  grid.textContent = "";
  const section = (title, rows, glyph) => {
    const h = document.createElement("h4");
    h.textContent = title;
    grid.appendChild(h);
    rows.forEach((row) => {
      const cell = document.createElement("div");
      cell.className = "ph-cell";
      const o = document.createElement("span");
      o.setAttribute("lang", "or");
      o.textContent = glyph(row);
      const rs = document.createElement("span");
      rs.className = "ph-romans";
      row.roman.forEach((r) => {
        const c = document.createElement("code");
        c.textContent = r;
        rs.appendChild(c);
      });
      cell.append(o, rs);
      grid.appendChild(cell);
    });
  };
  section(
    "Vowels (independent · sign)",
    g.vowels,
    (r) => r.odia + (r.matra ? " " + DC + r.matra : " -")
  );
  section("Consonants", g.consonants, (r) => r.odia);
  section("Signs", g.signs, (r) => DC + r.odia);
  section("Digits & punctuation", g.punct, (r) => r.odia);
}

if (PH) {
  PH.schemes.forEach((s) => {
    const o = document.createElement("option");
    o.value = s.id;
    o.textContent = s.label;
    phSchemeSel.appendChild(o);
  });
  phSchemeSel.addEventListener("change", () => {
    setScheme(phSchemeSel.value);
    editor.focus();
  });
  phGuideBtn.addEventListener("click", () => setGuide(phGuide.hidden));
} else {
  phBtn.disabled = true;
  phBtn.title = "Phonetic engine failed to load";
}
