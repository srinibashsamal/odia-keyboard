"use strict";
// Application initialization, responsive toolbar, preferences, and PWA lifecycle.
// startup
editor.value = store.get("text", "");
editor.setSelectionRange(editor.value.length, editor.value.length);
rememberSel();

// scheme first: hints depend on it, and no tab is selected yet so the keys render only once below
if (PH) setScheme(store.get("phScheme.v2", PH.defaultScheme));
else renderRecent();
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
setPhonetic(store.get("phonetic.v2", true), false);

editHistory.reset();
updateStats();
setSaveStatus(store.set("text", editor.value) ? "saved" : "error");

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
  "format",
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
// the size readout sits between the two font buttons
tools.splice(
  tools.findIndex((el) => el.dataset.action === "fontUp"),
  0,
  fontOut
);
const anchors = tools.map((el) => {
  const marker = document.createComment("tool");
  el.before(marker);
  return marker;
});
// collapse tools into "more" based on the real toolbar width (split view included)
const prefsBtn = document.createElement("button");
prefsBtn.type = "button";
prefsBtn.className = "tool-btn prefs-btn";
prefsBtn.innerHTML =
  '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="var(--surface)"/><circle cx="16" cy="12" r="2" fill="var(--surface)"/><circle cx="10" cy="18" r="2" fill="var(--surface)"/></svg>';
prefsBtn.setAttribute("aria-label", "Editor preferences");
prefsBtn.title = "Editor preferences";
const prefGroup = document.createElement("div");
prefGroup.className = "tool-group";
prefGroup.append(prefsBtn);
toolbar.insertBefore(prefGroup, primary);
let toolbarMode = "";
function syncToolbar() {
  const width = toolbar.clientWidth;
  const count = Math.max(0, Math.min(5, Math.floor((width - 174) / 46)));
  const mode = width >= 970 ? "full" : String(count);
  if (mode === toolbarMode) return;
  toolbarMode = mode;
  const active = document.activeElement;
  const compact = mode !== "full";
  toolbar.classList.toggle("adaptive-compact", compact);
  toolbar.classList.remove("more-open");
  more.setAttribute("aria-expanded", "false");
  if (compact) {
    const clear = toolbar.querySelector('[data-action="clear"]');
    const visible = tools.slice(0, count + 1);
    visible.forEach((el) => primary.append(el));
    tools
      .filter((el) => !visible.includes(el) && el !== clear)
      .forEach((el) => extra.append(el));
    extra.append(prefsBtn);
    primary.append(clear, more);
  } else {
    tools.forEach((el, i) => anchors[i].after(el));
    prefGroup.append(prefsBtn);
  }
  $$(".tool-group", toolbar).forEach((group) => {
    group.hidden = !group.querySelector("button, output");
  });
  if (tools.includes(active) || active === prefsBtn) {
    if (compact && extra.contains(active)) more.focus({ preventScroll: true });
    else active.focus({ preventScroll: true });
  }
}
function closeMore() {
  toolbar.classList.remove("more-open");
  more.setAttribute("aria-expanded", "false");
}
more.addEventListener("click", () => {
  const open = toolbar.classList.toggle("more-open");
  more.setAttribute("aria-expanded", String(open));
});
toolbar.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && toolbar.classList.contains("more-open")) {
    e.stopPropagation();
    closeMore();
    more.focus();
  }
});
if ("ResizeObserver" in window)
  new ResizeObserver(syncToolbar).observe(toolbar);
else window.addEventListener("resize", syncToolbar);
syncToolbar();

// footer date = deploy date (IST, YYYY-MM-DD), stamped in by the deploy workflow
// like APP_VERSION; stays empty for local runs and the footer shows "—"

(function showBuildDate() {
  const el = $("#lastUpdated");
  if (!el || !/^\d{4}-\d{2}-\d{2}$/.test(BUILD_DATE)) return;
  el.dateTime = BUILD_DATE;
  el.textContent = new Date(BUILD_DATE + "T00:00:00Z").toLocaleDateString(
    "en-US",
    { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }
  );
})();
// leftover cache from the old GitHub API lookup
try {
  localStorage.removeItem("odia-keyboard-last-updated");
} catch {}

const prefs = $("#prefsDialog");
const prefSpacing = $("#prefSpacing");
const prefEnglish = $("#prefEnglish"),
  prefOdia = $("#prefOdia"),
  prefCompose = $("#prefCompose"),
  prefLayout = $("#prefLayout");
const fontStyles = new Map([
  ["JetBrains Mono", null],
  ["Noto Sans Oriya", null],
]);
function loadFont(name) {
  if (fontStyles.has(name)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href =
    "https://fonts.googleapis.com/css2?family=" +
    encodeURIComponent(name).replace(/%20/g, "+") +
    ":wght@400;500;600;700&display=swap";
  link.onload = () => {
    if (document.fonts)
      document.fonts.ready.then(scheduleLines).then(updateTabArrows);
  };
  link.onerror = () => {
    fontStyles.delete(name);
    link.remove();
  };
  fontStyles.set(name, link);
  document.head.append(link);
}
function selectedFont(select, key, fallback) {
  const value = store.get(key, fallback);
  return Array.from(select.options).some((o) => o.value === value)
    ? value
    : fallback;
}
function applyWritingPrefs() {
  const en = selectedFont(prefEnglish, "englishFont.v2", "JetBrains Mono");
  const od = selectedFont(prefOdia, "odiaFont.v2", "Noto Sans Oriya");
  if (!["Consolas", "System monospace"].includes(en)) loadFont(en);
  if (od !== "System Odia") loadFont(od);
  if (od !== "Noto Sans Oriya") loadFont("Noto Sans Oriya");
  // system Odia faces: Nirmala UI / Kalinga on Windows, Oriya Sangam MN on Apple
  const odStack =
    (od === "System Odia" ? "" : `"${od}", `) +
    '"Nirmala UI", Kalinga, "Oriya Sangam MN", "Lohit Odia", "Noto Sans Oriya"';
  const latin = en === "System monospace" ? "ui-monospace" : `"${en}"`;
  document.documentElement.style.setProperty(
    "--font-ui",
    `${latin}, ${odStack}, monospace`
  );
  document.documentElement.style.setProperty(
    "--font-odia",
    `${odStack}, sans-serif`
  );

  const spacing = store.get("spacing", "auto");
  if (["1.4", "1.5", "1.8"].includes(spacing))
    document.documentElement.style.setProperty("--editor-lh", spacing);
  else document.documentElement.style.removeProperty("--editor-lh");
  // display-only gap before । ॥ (a tiny font for just those two characters)
  document.body.classList.toggle("danda-gap", store.get("dandaGap", true));
  if (document.fonts && document.fonts.load)
    document.fonts
      .load('16px "OK Danda Gap"', "\u0964")
      .then(scheduleLines, () => {});
  document.body.classList.toggle(
    "hide-compose",
    !store.get("composePreview", true)
  );
  document.body.classList.toggle(
    "split-layout",
    store.get("layout", "stack") === "split"
  );
  scheduleLines();
}
function syncPrefs() {
  $("#prefHints").value = hintMode;
  $("#prefRecent").checked = recentEnabled();
  $("#prefExportMetadata").checked = downloadMetadataEnabled();
  prefFont.value = fontSize;
  $("#prefFontValue").textContent = fontSize + "px";
  prefSpacing.value = store.get("spacing", "auto");
  prefEnglish.value = selectedFont(
    prefEnglish,
    "englishFont.v2",
    "JetBrains Mono"
  );
  prefOdia.value = selectedFont(prefOdia, "odiaFont.v2", "Noto Sans Oriya");
  prefCompose.checked = store.get("composePreview", true);
  $("#prefDandaGap").checked = store.get("dandaGap", true);
  prefLayout.value = store.get("layout", "stack");
  syncFormatPrefs();
}
// text formatting: one checkbox per rule in OdiaFormatter.RULES
const prefFormatRules = $("#prefFormatRules"),
  prefFormatExceptions = $("#prefFormatExceptions"),
  prefFormatEndings = $("#prefFormatEndings");
function saveFormatOptions(patch) {
  store.set(FORMAT_KEY, Object.assign(formatterOptions(), patch));
}
function syncFormatPrefs() {
  if (!FMT) return;
  const opts = formatterOptions();
  let on = 0;
  $$("input[data-rule]", prefFormatRules).forEach((cb) => {
    cb.checked = opts[cb.dataset.rule] !== false;
    if (cb.checked) on++;
  });
  // don't rewrite the box while the user is typing in it
  if (document.activeElement !== prefFormatExceptions)
    prefFormatExceptions.value = opts.exceptions.join(", ");
  prefFormatExceptions.disabled = opts.formatOdiaCharacters === false;
  if (document.activeElement !== prefFormatEndings)
    prefFormatEndings.value = opts.caseEndings.join(", ");
  prefFormatEndings.disabled = opts.joinCaseEndings === false;
  $("#prefFormatSummary").textContent = `${on} of ${FMT.RULES.length} on`;
}
if (FMT) {
  FMT.RULES.forEach((r) => {
    const label = document.createElement("label");
    label.className = "pref-rule";
    const text = document.createElement("span");
    text.className = "pref-rule-text";
    const name = document.createElement("span");
    name.textContent = r.label;
    const desc = document.createElement("small");
    desc.textContent = r.description;
    text.append(name, desc);
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.dataset.rule = r.id;
    cb.addEventListener("change", () => {
      saveFormatOptions({ [r.id]: cb.checked });
      syncFormatPrefs();
    });
    label.append(text, cb);
    prefFormatRules.append(label);
  });
  [
    [prefFormatExceptions, "exceptions", FMT.parseExceptions],
    [prefFormatEndings, "caseEndings", FMT.parseCaseEndings],
  ].forEach(([control, key, parse]) => {
    control.addEventListener("input", () =>
      saveFormatOptions({ [key]: parse(control.value) })
    );
    control.addEventListener("change", syncFormatPrefs);
  });
  $("#prefFormatEndingsReset").addEventListener("click", () => {
    saveFormatOptions({ caseEndings: FMT.DEFAULT_CASE_ENDINGS });
    syncFormatPrefs();
  });
  $("#prefFormatBuiltIn").textContent = FMT.DEFAULT_EXCEPTIONS.join(", ");
} else {
  $("#prefFormat").hidden = true;
}
prefsBtn.addEventListener("click", () => {
  syncPrefs();
  openDialog(prefs);
});
$("#prefsClose").addEventListener("click", () => prefs.close());
prefs.addEventListener("click", (e) => {
  if (e.target === prefs) prefs.close();
});
prefs.addEventListener("close", () => {
  (toolbar.classList.contains("adaptive-compact") ? more : prefsBtn).focus({
    preventScroll: true,
  });
});
prefFont.addEventListener("input", () => {
  fontSize = Number(prefFont.value);
  applyFont();
  syncPrefs();
});
// Persist writing preferences through the same update path.
[
  [prefSpacing, "spacing"],
  [prefEnglish, "englishFont.v2"],
  [prefOdia, "odiaFont.v2"],
].forEach(([control, key]) => {
  control.addEventListener("change", () => {
    store.set(key, control.value);
    applyWritingPrefs();
  });
});
onMediaChange(mobileSize, () => {
  fontSize = store.get(fontKey(), defaultSize());
  applyFont();
  syncPrefs();
});
$("#prefDandaGap").addEventListener("change", (e) => {
  store.set("dandaGap", e.target.checked);
  applyWritingPrefs();
});
prefCompose.addEventListener("change", () => {
  store.set("composePreview", prefCompose.checked);
  applyWritingPrefs();
});
prefLayout.addEventListener("change", () => {
  store.set("layout", prefLayout.value);
  applyWritingPrefs();
});
$("#prefHints").addEventListener("change", (e) => setHintMode(e.target.value));
$("#prefRecent").addEventListener("change", (e) => {
  store.set("showRecentPanel", e.target.checked);
  renderRecent();
});
$("#prefExportMetadata").addEventListener("change", (e) =>
  store.set("exportMetadata", e.target.checked)
);
$("#prefsReset").addEventListener("click", () => {
  store.set("font.mobile.v2", 14);
  store.set("font.desktop.v2", 18);
  fontSize = defaultSize();
  applyFont();
  store.set("englishFont.v2", "JetBrains Mono");
  store.set("odiaFont.v2", "Noto Sans Oriya");
  store.set("spacing", "auto");
  store.set("composePreview", true);
  store.set("layout", "stack");
  store.set("showRecentPanel", true);
  store.set("exportMetadata", true);
  // rules go back to their defaults; the user's own exception words are kept
  const fmt = formatterOptions();
  store.set(FORMAT_KEY, {
    exceptions: fmt.exceptions,
    caseEndings: fmt.caseEndings,
  });
  store.set("dandaGap", true);
  setHintMode("latin");
  applyWritingPrefs();
  syncPrefs();
});
applyWritingPrefs();
statsToggle.addEventListener("click", () => {
  const open = statsToggle.getAttribute("aria-expanded") !== "true";
  statsToggle.setAttribute("aria-expanded", String(open));
  $(".status-bar").classList.toggle("stats-open", open);
  refreshCompactStats();
});
function refreshCompactStats() {
  const label = $("#statsLabel");
  if (statsToggle.getAttribute("aria-expanded") === "true") {
    label.textContent = "Hide stats";
    return;
  }
  label.textContent =
    $("#statWords").textContent +
    " words / " +
    $("#statChars").textContent +
    " chars \u2304";
}
refreshCompactStats();
const exitFocus = document.createElement("button");
exitFocus.type = "button";
exitFocus.className = "chip focus-exit";
exitFocus.textContent = "Exit focus mode";
$(".editor-card").prepend(exitFocus);
exitFocus.addEventListener("click", () => {
  setFocusMode(false);
  editor.focus({ preventScroll: true });
});
const printOut = document.createElement("div");
printOut.className = "print-out";
printOut.lang = "or";
$("#editorWrap").after(printOut);
window.addEventListener("beforeprint", () => {
  printOut.textContent = editor.value;
});
window.addEventListener("afterprint", () => {
  printOut.textContent = "";
});

function syncViewport() {
  const vv = window.visualViewport;
  document.documentElement.style.setProperty(
    "--visible-height",
    (vv && vv.scale === 1 ? vv.height : window.innerHeight) + "px"
  );
}
window.addEventListener("resize", syncViewport);
if (window.visualViewport)
  window.visualViewport.addEventListener("resize", syncViewport);
syncViewport();
if (!store.get("introDismissed", false)) {
  const hint = document.createElement("div");
  hint.className = "intro-hint";
  const text = document.createElement("span");
  text.textContent =
    "Type Roman letters in phonetic mode, or tap Odia keys. More tools and preferences are in the toolbar.";
  const dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.className = "chip";
  dismiss.textContent = "Got it";
  dismiss.addEventListener("click", () => {
    store.set("introDismissed", true);
    hint.remove();
  });
  hint.append(text, dismiss);
  $(".editor-card").append(hint);
}

const versionLink = $("#appVersion");
versionLink.textContent = "v." + APP_VERSION;
if (/^[a-f0-9]{7,40}$/.test(APP_VERSION)) {
  versionLink.href =
    "https://github.com/srinibashsamal/odia-keyboard/commit/" + APP_VERSION;
  versionLink.target = "_blank";
  versionLink.rel = "noopener noreferrer";
}
function updateNetworkStatus() {
  const online = navigator.onLine;
  $("#networkStatus").classList.toggle("offline", !online);
  $("#networkStatus").title = online
    ? "Online (network reported by browser)"
    : "Offline";
  $("#networkText").textContent = online ? "Online" : "Offline";
}
window.addEventListener("online", updateNetworkStatus);
window.addEventListener("offline", updateNetworkStatus);
updateNetworkStatus();
if ("serviceWorker" in navigator) {
  const updateDialog = $("#updateDialog"),
    status = $("#updateStatus"),
    button = $("#updateNow"),
    versionLine = $("#updateVersion");
  const UPDATE_CHECK_MS = 30 * 60 * 1000;
  let requestedUpdate = false;

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!requestedUpdate) return;
    requestedUpdate = false;
    // the text was saved before SKIP_WAITING; save once more in case it changed since
    if (store.set("text", editor.value)) location.reload();
    else {
      status.textContent =
        "Could not save your text. Copy or download before reloading.";
      button.disabled = false;
    }
  });

  function showWaitingVersion(worker) {
    versionLine.hidden = true;
    if (!worker || typeof MessageChannel === "undefined") return;
    const channel = new MessageChannel();
    channel.port1.onmessage = (e) => {
      const next = e.data && e.data.version;
      if (!next || next === APP_VERSION) return;
      versionLine.textContent = `v.${APP_VERSION} \u2192 v.${next}`;
      versionLine.hidden = false;
    };
    try {
      worker.postMessage({ type: "GET_VERSION" }, [channel.port2]);
    } catch {}
  }

  window.addEventListener("load", async () => {
    let reg;
    try {
      reg = await navigator.serviceWorker.register("./sw.js");
    } catch {
      return;
    }
    if (!reg) return;
    let dismissed = null;
    let lastCheck = Date.now();

    const show = () => {
      if (
        !reg.waiting ||
        !navigator.serviceWorker.controller ||
        reg.waiting === dismissed ||
        updateDialog.open
      )
        return;
      button.disabled = false;
      status.textContent = "";
      showWaitingVersion(reg.waiting);
      openDialog(updateDialog);
    };
    const later = () => {
      dismissed = reg.waiting;
      if (updateDialog.open) updateDialog.close();
    };
    const watch = (worker) => {
      if (worker) worker.addEventListener("statechange", show);
    };

    watch(reg.installing);
    show();
    reg.addEventListener("updatefound", () => watch(reg.installing));

    $("#updateLater").addEventListener("click", later);
    updateDialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      if (!requestedUpdate) later();
    });
    updateDialog.addEventListener("click", (e) => {
      if (e.target === updateDialog && !requestedUpdate) later();
    });

    button.addEventListener("click", () => {
      if (!reg.waiting) {
        updateDialog.close();
        return;
      }
      if (!store.set("text", editor.value)) {
        status.textContent =
          "Could not save your text. Copy or download it before updating.";
        return;
      }
      requestedUpdate = true;
      button.disabled = true;
      status.textContent = "Updating\u2026";
      reg.waiting.postMessage({ type: "SKIP_WAITING" });
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden || !navigator.onLine) return;
      if (Date.now() - lastCheck < UPDATE_CHECK_MS) return;
      lastCheck = Date.now();
      reg.update().catch(() => {});
    });
  });
}
