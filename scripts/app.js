"use strict";

// toolbar actions, import/export, theme, dialogs, shortcuts and startup

const fileInput = $("#fileInput");
const fontOut = $("#fontSizeOut");
const aboutDialog = $("#aboutDialog");
const conjDialog = $("#conjDialog");

const getTheme = () => {
  try {
    return localStorage.getItem("ok.theme") || "system";
  } catch {
    return "system";
  }
};
const setTheme = (v) => {
  try {
    localStorage.setItem("ok.theme", v);
  } catch {
    // storage blocked, nothing to do
  }
};

const FONT_MIN = 14,
  FONT_MAX = 56;
let fontSize = store.get("font.v3", 18);

function applyFont() {
  fontSize = Math.max(FONT_MIN, Math.min(FONT_MAX, Number(fontSize) || 18));
  document.documentElement.style.setProperty("--editor-size", fontSize + "px");
  fontOut.textContent = fontSize;
  $('[data-action="fontDown"]').disabled = fontSize <= FONT_MIN;
  $('[data-action="fontUp"]').disabled = fontSize >= FONT_MAX;
  store.set("font.v3", fontSize);
  scheduleLines();
}

function selectedText() {
  const { s, e } = currentSel();
  return s !== e ? editor.value.slice(s, e) : "";
}

async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    editor.focus({ preventScroll: true });
    editor.setSelectionRange(lastSel.s, lastSel.e);
    return ok;
  }
}

function timestamp() {
  const d = new Date(),
    p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(
    d.getHours()
  )}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

// header written on top of downloaded .txt files - put your own links here
const EXPORT_META = {
  tool: "https://srinibashsamal.github.io/odia-keyboard/",
  source: "https://github.com/srinibashsamal/odia-keyboard",
};
const META_RULE = "=".repeat(46);

// gives something like "2026-12-09 19:38:56 IST (UTC+5:30)"
function generatedStamp(d = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get(
    "minute"
  )}:${get("second")} IST (UTC+5:30)`;
}

function exportHeader() {
  return [
    `Generated : ${generatedStamp()}`,
    `Tool      : ${EXPORT_META.tool}`,
    `Source    : ${EXPORT_META.source}`,
    META_RULE,
    "",
    "",
  ].join("\n");
}

// strip our own header when an exported file is imported back
function stripExportHeader(t) {
  if (!t.startsWith("Generated : ")) return t;
  const marker = "\n" + META_RULE + "\n";
  const end = t.indexOf(marker);
  return end === -1 ? t : t.slice(end + marker.length).replace(/^\n/, "");
}

const actions = {
  phonetic() {
    setPhonetic(!phOn);
    editor.focus({ preventScroll: true });
  },

  undo: () => editHistory.undo(),
  redo: () => editHistory.redo(),

  async copy() {
    const sel = selectedText();
    const text = sel || editor.value;
    if (!text) return toast("Nothing to copy");
    toast(
      (await writeClipboard(text))
        ? sel
          ? "Selection copied"
          : "All text copied"
        : "Copy failed - use Ctrl+C"
    );
  },

  async cut() {
    const sel = selectedText();
    if (!sel) return toast("Select some text to cut");
    if (await writeClipboard(sel)) {
      insertText("", "cut");
      toast("Cut to clipboard");
    } else toast("Cut failed - use Ctrl+X");
  },

  async paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return toast("Clipboard is empty");
      insertText(text, "paste");
    } catch {
      editor.focus();
      toast("Clipboard access blocked - press Ctrl+V");
    }
  },

  selectAll() {
    endComposition();
    editor.focus();
    editor.select();
    rememberSel();
  },

  clear() {
    if (!editor.value) return;
    endComposition();
    editor.setRangeText("", 0, editor.value.length, "end");
    rememberSel();
    editHistory.push("clear");
    afterChange();
    toast("Cleared - press Undo to restore");
  },

  download() {
    if (!editor.value) return toast("Nothing to download");
    const blob = new Blob(["\uFEFF" + exportHeader() + editor.value], {
      type: "text/plain;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `odia-text-${timestamp()}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast("Downloaded " + a.download);
  },

  open() {
    fileInput.click();
  },

  async share() {
    const text = selectedText() || editor.value;
    if (!text) return toast("Nothing to share");
    try {
      await navigator.share({ text });
    } catch (err) {
      if (err && err.name !== "AbortError") toast("Sharing failed");
    }
  },

  fontDown() {
    fontSize -= 2;
    applyFont();
  },
  fontUp() {
    fontSize += 2;
    applyFont();
  },

  lineNumbers() {
    setLineNumbers(!lnOn);
  },

  toggleSysKb(btn) {
    const on = btn.getAttribute("aria-pressed") !== "true";
    setSysKbHidden(on);
    toast(
      on
        ? "Device keyboard hidden - use the virtual keys"
        : "Device keyboard enabled"
    );
  },

  focusMode(btn) {
    setFocusMode(btn.getAttribute("aria-pressed") !== "true");
  },
};

$(".toolbar").addEventListener("pointerdown", (e) => {
  if (e.target.closest(".tool-btn")) e.preventDefault();
});
$(".toolbar").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (btn && !btn.disabled && actions[btn.dataset.action])
    actions[btn.dataset.action](btn);
});

// toolbar scrolls, so css tooltips get clipped - use native title instead
$$(".toolbar [data-tip]").forEach((b) => {
  b.title = b.dataset.tip;
});

fileInput.addEventListener("change", () => {
  const f = fileInput.files && fileInput.files[0];
  if (!f) return;
  if (f.size > 5 * 1024 * 1024) {
    toast("File is larger than 5 MB");
    fileInput.value = "";
    return;
  }
  const r = new FileReader();
  r.onload = () => {
    const text = stripExportHeader(
      String(r.result)
        .replace(/^\uFEFF/, "")
        .replace(/\r\n?/g, "\n")
    );
    endComposition();
    editor.focus();
    editor.setRangeText(text, 0, editor.value.length, "end");
    rememberSel();
    editHistory.push("open");
    afterChange();
    toast("Opened " + f.name);
  };
  r.onerror = () => toast("Could not read file");
  r.readAsText(f, "utf-8");
  fileInput.value = "";
});

if (navigator.share) $('[data-action="share"]').hidden = false;

// inputmode=none hides the phone's own keyboard so only the virtual keys are used
function setSysKbHidden(on) {
  const btn = $('[data-action="toggleSysKb"]');
  btn.setAttribute("aria-pressed", String(on));
  if (on) editor.setAttribute("inputmode", "none");
  else editor.removeAttribute("inputmode");
  store.set("sysKbHidden", on);
  if (document.activeElement === editor) {
    editor.blur();
    editor.focus();
  }
}

function setFocusMode(on) {
  document.body.classList.toggle("focus-mode", on);
  const btn = $('[data-action="focusMode"]');
  btn.setAttribute("aria-pressed", String(on));
  btn.title = btn.dataset.tip = on ? "Exit focus mode (Esc)" : "Focus mode";
  scheduleLines();
}

const mq = window.matchMedia("(prefers-color-scheme: dark)");
function applyTheme(pref) {
  const dark = pref === "dark" || (pref === "system" && mq.matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  $$(".theme-btn").forEach((b) => {
    const on = b.dataset.themeValue === pref;
    b.setAttribute("aria-checked", String(on));
    b.tabIndex = on ? 0 : -1;
  });
}
$(".theme-switch").addEventListener("click", (e) => {
  const b = e.target.closest(".theme-btn");
  if (!b) return;
  setTheme(b.dataset.themeValue);
  applyTheme(b.dataset.themeValue);
});
$(".theme-switch").addEventListener("keydown", (e) => {
  if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
  const btns = $$(".theme-btn");
  const i = btns.findIndex((b) => b.getAttribute("aria-checked") === "true");
  const n = (i + (e.key === "ArrowRight" ? 1 : -1) + btns.length) % btns.length;
  e.preventDefault();
  btns[n].click();
  btns[n].focus();
});
const onSystemChange = () => {
  if (getTheme() === "system") applyTheme("system");
};
if (mq.addEventListener) mq.addEventListener("change", onSystemChange);
else mq.addListener(onSystemChange);

function openDialog(dlg) {
  if (typeof dlg.showModal === "function") dlg.showModal();
  else dlg.setAttribute("open", "");
}
[aboutDialog, conjDialog].forEach((dlg) =>
  dlg.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]") || e.target === dlg) dlg.close();
  })
);
$("#aboutBtn").addEventListener("click", () => openDialog(aboutDialog));
$("#conjBtn").addEventListener("click", () => {
  renderConjuncts();
  openDialog(conjDialog);
});

document.addEventListener("keydown", (e) => {
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();

  if (mod && !e.altKey && e.target === editor) {
    if (k === "z" && !e.shiftKey) {
      e.preventDefault();
      editHistory.undo();
      return;
    }
    if ((k === "z" && e.shiftKey) || k === "y") {
      e.preventDefault();
      editHistory.redo();
      return;
    }
  }
  if (mod && !e.shiftKey && !e.altKey && k === "s") {
    e.preventDefault();
    actions.download();
    return;
  }
  if (mod && !e.shiftKey && !e.altKey && k === "o") {
    e.preventDefault();
    actions.open();
    return;
  }
  if (e.altKey && !mod && e.code === "KeyP") {
    e.preventDefault();
    if (!phBtn.disabled) setPhonetic(!phOn);
    return;
  }
  if (e.altKey && !mod && e.code === "KeyL") {
    e.preventDefault();
    setLineNumbers(!lnOn);
    return;
  }
  if (e.altKey && !mod && e.code === "KeyK") {
    e.preventDefault();
    setKbVisible(kbToggle.getAttribute("aria-expanded") !== "true");
    return;
  }
  if (e.key === "Escape" && !aboutDialog.open && !conjDialog.open) {
    if (e.target === editor && revertComposition()) {
      e.preventDefault();
      return;
    }
    if (document.body.classList.contains("focus-mode")) setFocusMode(false);
  }
});

// startup
editor.value = store.get("text", "");
editor.setSelectionRange(editor.value.length, editor.value.length);
rememberSel();

renderTabs();
const savedTab = store.get("tab", "all");
selectTab(
  ["all", ...GROUPS.map((g) => g.id)].includes(savedTab) ? savedTab : "all"
);

applyTheme(getTheme());
applyFont();
setKbVisible(store.get("kbVisible", true));
setHints(store.get("hints", true));
setSysKbHidden(store.get("sysKbHidden", false));
setLineNumbers(store.get("lineNumbers", true));
if (PH) setScheme(store.get("phScheme.v2", "itrans"));
setPhonetic(store.get("phonetic.v2", true), false);

editHistory.reset();
updateStats();
saveState.textContent = "Saved locally";

const toolbar = $(".toolbar");
const more = document.createElement("button");
more.type = "button";
more.className = "tool-btn mobile-more";
more.innerHTML =
  '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>';
more.setAttribute("aria-label", "More editor tools");
more.title = "More editor tools";
more.setAttribute("aria-expanded", "false");
const extra = document.createElement("div");
extra.className = "mobile-extra";
extra.id = "mobileExtra";
more.setAttribute("aria-controls", extra.id);
const primary = document.createElement("div");
primary.className = "mobile-primary";
toolbar.append(primary, extra);
const tools = [
  "phonetic",
  "undo",
  "redo",
  "copy",
  "paste",
  "download",
  "cut",
  "selectAll",
  "clear",
  "open",
  "share",
  "fontDown",
  "fontUp",
  "lineNumbers",
  "toggleSysKb",
  "focusMode",
].map((a) => toolbar.querySelector(`[data-action="${a}"]`));
tools.splice(12, 0, fontOut);
const anchors = tools.map((el) => {
  const marker = document.createComment("tool");
  el.before(marker);
  return marker;
});
const compact = matchMedia("(max-width: 700px)");
function syncToolbar() {
  toolbar.classList.remove("more-open");
  more.setAttribute("aria-expanded", "false");
  tools.forEach((el, i) =>
    compact.matches
      ? (i < 6 ? primary : extra).append(el)
      : anchors[i].after(el)
  );
  primary.append(more);
  $$(".tool-group", toolbar).forEach((group) => {
    group.hidden = !group.querySelector("button, output");
  });
}
more.addEventListener("click", () => {
  const open = toolbar.classList.toggle("more-open");
  more.setAttribute("aria-expanded", String(open));
});
compact.addEventListener
  ? compact.addEventListener("change", syncToolbar)
  : compact.addListener(syncToolbar);
syncToolbar();

// Display the latest repository commit date.
async function updateLastUpdated() {
  const el = document.getElementById("lastUpdated");
  if (!el) return;

  const CACHE_KEY = "odia-keyboard-last-updated";
  const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

  const formatDate = (iso) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return null;

    el.dateTime = date.toISOString().slice(0, 10);
    el.textContent = date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
    return iso;
  };

  // 1. Try cache first (show immediately, then decide whether to refresh)
  let cached = null;
  try {
    cached = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (cached?.date) {
      formatDate(cached.date);
      if (Date.now() - (cached.checkedAt ?? 0) < CACHE_TTL) return;
    }
  } catch {
    // ignore corrupt / unavailable storage
  }

  if (!navigator.onLine) return;

  // 2. Fetch latest commit
  try {
    const res = await fetch(
      "https://api.github.com/repos/srinibashsamal/odia-keyboard/commits?per_page=1",
      { cache: "no-cache" }
    );
    if (!res.ok) return;

    const [commit] = await res.json();
    const date = commit?.commit?.committer?.date;
    if (!date || Number.isNaN(Date.parse(date))) return;

    formatDate(date);

    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ date, checkedAt: Date.now() })
    );
  } catch {
    // keep whatever is already displayed
  }
}

updateLastUpdated();
