"use strict";

// textarea side of things: storage, undo/redo, caret edits, line numbers, stats + autosave

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const editor = $("#editor");
const editorWrap = $("#editorWrap");
const gutter = $("#gutter");
const gutterInner = $("#gutterInner");
const mirror = $("#mirror");
const lnBtn = $('[data-action="lineNumbers"]');
const saveState = $("#saveState");
const toastEl = $("#toast");

// everything in localStorage is prefixed with "ok."
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem("ok." + k);
      return v === null ? d : JSON.parse(v);
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem("ok." + k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  },
};

let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1800);
}

// own undo/redo stack, setRangeText kills the native one
const editHistory = {
  stack: [],
  index: -1,
  lastPush: 0,
  lastKind: "",
  lastCursor: -1,
  lastCompStart: -1,
  limit: 300,
  snap() {
    return {
      v: editor.value,
      s: editor.selectionStart,
      e: editor.selectionEnd,
    };
  },
  push(kind = "type") {
    const now = Date.now();
    const cur = this.snap();
    const top = this.stack[this.index];
    if (top && top.v === cur.v) {
      top.s = cur.s;
      top.e = cur.e;
      return;
    }
    const lastChar = cur.v.charAt(cur.s - 1);
    // coalesce a burst of typing into one undo step
    const merge =
      kind === "type" &&
      this.lastKind === "type" &&
      now - this.lastPush < 900 &&
      this.index > 0 &&
      !/\s/.test(lastChar) &&
      (comp
        ? this.lastCompStart === comp.start // still the same word being composed
        : this.lastCursor === cur.s - 1);
    this.stack.length = this.index + 1;
    if (merge) this.stack[this.index] = cur;
    else {
      this.stack.push(cur);
      this.index++;
    }
    if (this.stack.length > this.limit) {
      this.stack.shift();
      this.index--;
    }
    this.lastPush = now;
    this.lastKind = kind;
    this.lastCursor = cur.s;
    this.lastCompStart = comp ? comp.start : -1;
    updateHistoryButtons();
  },
  apply(st) {
    editor.value = st.v;
    editor.setSelectionRange(st.s, st.e);
    this.lastKind = "";
    this.lastCursor = -1;
    comp = null; // the composed word went away with the undo, don't save it to recents
    endComposition();
    afterChange();
    updateHistoryButtons();
  },
  undo() {
    if (this.index > 0) {
      this.index--;
      this.apply(this.stack[this.index]);
    }
  },
  redo() {
    if (this.index < this.stack.length - 1) {
      this.index++;
      this.apply(this.stack[this.index]);
    }
  },
  reset() {
    this.stack = [this.snap()];
    this.index = 0;
    this.lastKind = "";
    updateHistoryButtons();
  },
};

const undoBtn = $('[data-action="undo"]');
const redoBtn = $('[data-action="redo"]');
function updateHistoryButtons() {
  undoBtn.disabled = editHistory.index <= 0;
  redoBtn.disabled = editHistory.index >= editHistory.stack.length - 1;
}

let lastSel = { s: 0, e: 0 };
const rememberSel = () => {
  lastSel = { s: editor.selectionStart, e: editor.selectionEnd };
};

function currentSel() {
  return document.activeElement === editor
    ? { s: editor.selectionStart, e: editor.selectionEnd }
    : {
        s: Math.min(lastSel.s, editor.value.length),
        e: Math.min(lastSel.e, editor.value.length),
      };
}

function insertText(text, kind = "type", remember = true) {
  endComposition();
  const { s, e } = currentSel();
  editor.setRangeText(text, s, e, "end");
  if (kind === "type" && remember) rememberRecent(text);
  rememberSel();
  editHistory.push(kind);
  afterChange();
  keepCaretVisible();
}

const segmenter =
  typeof Intl !== "undefined" && Intl.Segmenter
    ? new Intl.Segmenter("or", { granularity: "grapheme" })
    : null;

// delete one grapheme cluster, so a juktakhyara or C+matra goes in one press
function backspace() {
  if (phBackspace()) {
    keepCaretVisible();
    return;
  }
  endComposition();
  let { s, e } = currentSel();
  if (s === e) {
    if (s === 0) return;
    const before = editor.value.slice(0, s);
    if (segmenter) {
      // only the tail matters, no need to segment the whole document
      const from = Math.max(0, s - 32);
      const segments = Array.from(segmenter.segment(before.slice(from)));
      s = from + (segments.length ? segments[segments.length - 1].index : 0);
    } else {
      s -= Array.from(before).pop()?.length || 1;
    }
  }
  editor.setRangeText("", s, e, "end");
  rememberSel();
  editHistory.push("delete");
  afterChange();
  keepCaretVisible();
}

// copy the textarea's text metrics onto the hidden mirror
function syncMirror(cs) {
  const m = mirror.style;
  m.width = editor.clientWidth + "px"; // clientWidth = no scrollbar, padding included
  m.boxSizing = "border-box";
  m.paddingLeft = cs.paddingLeft;
  m.paddingRight = cs.paddingRight;
  m.fontStyle = cs.fontStyle;
  m.fontFamily = cs.fontFamily;
  m.fontSize = cs.fontSize;
  m.fontWeight = cs.fontWeight;
  m.lineHeight = cs.lineHeight;
  m.letterSpacing = cs.letterSpacing;
  m.wordSpacing = cs.wordSpacing;
  m.tabSize = cs.tabSize;
}

// virtual keys don't focus the editor, so the browser won't scroll to the caret for us
const CARET_MEASURE_LIMIT = 200000;
function keepCaretVisible() {
  if (document.activeElement === editor || !editor.clientWidth) return;
  const pos = editor.selectionEnd;
  if (editor.value.length > CARET_MEASURE_LIMIT) {
    if (pos / Math.max(1, editor.value.length) > 0.9)
      editor.scrollTop = editor.scrollHeight;
    return;
  }
  const cs = getComputedStyle(editor);
  syncMirror(cs);
  mirror.textContent = editor.value.slice(0, pos) + "\u200B";
  const padTop = parseFloat(cs.paddingTop) || 0;
  const padBottom = parseFloat(cs.paddingBottom) || 0;
  const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
  const bottom = padTop + mirror.getBoundingClientRect().height;
  mirror.textContent = "";
  const top = bottom - lh;
  if (top < editor.scrollTop) editor.scrollTop = Math.max(0, top - padTop);
  else if (bottom > editor.scrollTop + editor.clientHeight)
    editor.scrollTop = bottom - editor.clientHeight + padBottom;
}

// line numbers are per logical line; soft-wrapped rows get measured in the mirror
const LN_MEASURE_LIMIT = 1200; // past this many lines measuring gets slow, so skip it
let lnOn = true;
let lnRaf = 0;
let lnActive = -1;

function scheduleLines() {
  if (!lnOn || lnRaf) return;
  lnRaf = requestAnimationFrame(() => {
    lnRaf = 0;
    renderLines();
  });
}

function renderLines() {
  if (!lnOn) return;
  const lines = editor.value.split("\n");
  const n = lines.length;

  const rows = gutterInner.children;
  if (rows.length < n) {
    const frag = document.createDocumentFragment();
    for (let i = rows.length; i < n; i++) {
      const d = document.createElement("div");
      d.className = "ln";
      d.textContent = i + 1;
      frag.appendChild(d);
    }
    gutterInner.appendChild(frag);
  } else {
    while (rows.length > n) gutterInner.lastChild.remove();
  }
  gutter.style.setProperty("--digits", String(Math.max(2, String(n).length)));

  if (n <= LN_MEASURE_LIMIT && editor.clientWidth > 0) {
    const cs = getComputedStyle(editor);
    syncMirror(cs);

    const frag = document.createDocumentFragment();
    lines.forEach((l) => {
      const d = document.createElement("div");
      d.textContent = l || "\u200B"; // zero-width space so empty lines don't collapse
      frag.appendChild(d);
    });
    mirror.textContent = "";
    mirror.appendChild(frag);
    const mk = mirror.children;
    const heights = new Array(n);
    for (let i = 0; i < n; i++)
      heights[i] = mk[i].getBoundingClientRect().height;
    for (let i = 0; i < n; i++) rows[i].style.height = heights[i] + "px";
    mirror.textContent = "";
  } else {
    for (let i = 0; i < n; i++) rows[i].style.height = "";
  }

  syncGutterScroll();
  // rows get reused, so wipe the old highlight first
  for (const r of gutterInner.querySelectorAll(".ln.active"))
    r.classList.remove("active");
  lnActive = -1;
  updateActiveLine();
}

function syncGutterScroll() {
  if (lnOn) gutterInner.style.transform = `translateY(${-editor.scrollTop}px)`;
}

function updateActiveLine() {
  if (!lnOn) return;
  const pos = editor.selectionStart;
  let idx = 0;
  for (
    let i = editor.value.indexOf("\n");
    i !== -1 && i < pos;
    i = editor.value.indexOf("\n", i + 1)
  )
    idx++;
  if (idx === lnActive) return;
  const rows = gutterInner.children;
  if (rows[lnActive]) rows[lnActive].classList.remove("active");
  if (rows[idx]) rows[idx].classList.add("active");
  lnActive = idx;
}

function setLineNumbers(on) {
  lnOn = on;
  editorWrap.classList.toggle("show-lines", on);
  lnBtn.setAttribute("aria-pressed", String(on));
  lnBtn.setAttribute(
    "aria-label",
    (on ? "Hide" : "Show") + " line numbers (Alt+L)"
  );
  store.set("lineNumbers", on);
  if (on) {
    lnActive = -1;
    scheduleLines();
  }
}

editor.addEventListener("scroll", syncGutterScroll, { passive: true });
if ("ResizeObserver" in window)
  new ResizeObserver(scheduleLines).observe(editor);
else window.addEventListener("resize", scheduleLines);
if (document.fonts && document.fonts.ready)
  document.fonts.ready.then(scheduleLines);

let saveTimer;
function afterChange() {
  scheduleStats();
  scheduleLines();
  scheduleSave();
}

const SAVE_LABELS = {
  saved: "Saved locally",
  saving: "Saving…",
  error: "Not saved",
};
function setSaveStatus(state) {
  saveState.dataset.state = state;
  const text = SAVE_LABELS[state];
  if (saveState.textContent !== text) saveState.textContent = text;
  saveState.title =
    state === "error"
      ? "Browser storage unavailable or full. Export your text to keep a copy."
      : text;
}
function scheduleSave() {
  setSaveStatus("saving");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    setSaveStatus(store.set("text", editor.value) ? "saved" : "error");
  }, 400);
}

const ODIA_LETTER = /(?=\p{L})[\u0B00-\u0B7F]/u;
function textStats(v) {
  let chars = 0,
    letters = 0;
  for (const c of v) {
    chars++;
    if (ODIA_LETTER.test(c)) letters++;
  }
  return {
    chars,
    letters,
    words: (v.match(/[^\s\u0964\u0965]+/g) || []).filter((w) =>
      /[\p{L}\p{N}]/u.test(w)
    ).length,
    lines: v.split(/\r\n?|\n/).length,
    conjuncts: (
      v.match(/\u0B4D\u200D?[\u0B15-\u0B39\u0B5C\u0B5D\u0B5F\u0B71]/g) || []
    ).length,
  };
}
function updateStats() {
  clearTimeout(statsTimer);
  statsTimer = null;
  for (const [key, value] of Object.entries(textStats(editor.value)))
    $("#stat" + key[0].toUpperCase() + key.slice(1)).textContent =
      value.toLocaleString();
  refreshCompactStats();
}
// stats walk the whole text, so don't redo them on every single keystroke
let statsTimer = null;
function scheduleStats() {
  if (statsTimer) return;
  statsTimer = setTimeout(updateStats, 120);
}
editor.addEventListener("input", (e) => {
  rememberSel();
  const t = e.inputType || "";
  if (t === "insertText" && !e.isComposing) rememberRecent(e.data || "", true);
  const kind = t.startsWith("delete")
    ? "delete"
    : t === "insertFromPaste" || t === "insertFromDrop"
    ? "paste"
    : t === "insertLineBreak"
    ? "enter"
    : "type";
  editHistory.push(kind);
  afterChange();
});
["select", "keyup", "mouseup", "focus", "blur"].forEach((ev) =>
  editor.addEventListener(ev, rememberSel)
);
document.addEventListener("selectionchange", () => {
  if (document.activeElement !== editor) return;
  rememberSel();
  updateActiveLine();
  if (comp && !compValid()) endComposition();
});

function flushSave() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  setSaveStatus(store.set("text", editor.value) ? "saved" : "error");
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) flushSave();
});
window.addEventListener("pagehide", flushSave);
