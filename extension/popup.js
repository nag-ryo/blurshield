(function () {
  "use strict";

  const OPTIONS_KEY = "blurshield_options_v1";
  const RULES_KEY = "blurshield_site_rules_v1";

  const cfg = window.BlurShieldConfig;
  const analytics = window.BlurShieldAnalytics;
  const detector = window.BlurShieldDetector;

  let activeTab = null;
  let options = structuredClone(cfg.DEFAULT_OPTIONS);

  const els = {
    mainView: document.getElementById("main-view"),
    insightsView: document.getElementById("insights-view"),
    hostLabel: document.getElementById("host-label"),
    statBlurred: document.getElementById("stat-blurred"),
    statLeaks: document.getElementById("stat-leaks"),
    btnPick: document.getElementById("btn-pick"),
    pickBtnLabel: document.getElementById("pick-btn-label"),
    scanSummary: document.getElementById("scan-summary"),
    customKeywords: document.getElementById("custom-keywords"),
    btnAutoBlur: document.getElementById("btn-auto-blur"),
    blurRadius: document.getElementById("blur-radius"),
    blurRadiusVal: document.getElementById("blur-radius-val"),
    hoverPeek: document.getElementById("hover-peek"),
    btnSaveSite: document.getElementById("btn-save-site"),
    btnClearSite: document.getElementById("btn-clear-site"),
    btnPanic: document.getElementById("btn-panic"),
    btnUnblurAll: document.getElementById("btn-unblur-all"),
    statusMsg: document.getElementById("status-msg"),
    btnInsights: document.getElementById("btn-insights"),
    btnCloseInsights: document.getElementById("btn-close-insights"),
    insightsGrid: document.getElementById("insights-grid"),
    btnExportJson: document.getElementById("btn-export-json"),
    btnClearAnalytics: document.getElementById("btn-clear-analytics"),
    eventsLog: document.getElementById("events-log")
  };

  function setStatus(text) {
    els.statusMsg.textContent = text;
  }

  function showView(viewName) {
    els.mainView.classList.toggle("hidden", viewName !== "main");
    els.insightsView.classList.toggle("hidden", viewName !== "insights");
  }

  function formatScanSummary(scan) {
    if (!scan || !scan.total) {
      return "No unblurred sensitive leaks detected on this view.";
    }
    const parts = Object.entries(scan.counts || {}).map(([cat, cnt]) => {
      const label = detector.CATEGORY_LABELS[cat] || cat;
      return `${cnt} ${label}`;
    });
    return `Detected ${scan.total} potential leaks: ${parts.join(", ")}`;
  }

  async function saveOptions() {
    await chrome.storage.local.set({ [OPTIONS_KEY]: options });
  }

  async function ensureContentScript(tabId) {
    try {
      await chrome.tabs.sendMessage(tabId, { type: "GET_STATUS", options });
      return true;
    } catch {
      await chrome.scripting.insertCSS({
        target: { tabId },
        files: ["content.css"]
      });
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ["lib/detector.js", "content.js"]
      });
      return true;
    }
  }

  async function sendToTab(payload) {
    if (!activeTab || !activeTab.id) return null;
    await ensureContentScript(activeTab.id);
    return chrome.tabs.sendMessage(activeTab.id, payload);
  }

  async function applySavedRuleIfPresent() {
    if (!activeTab?.url || !/^https?:/i.test(activeTab.url)) return;
    const hostname = new URL(activeTab.url).hostname;
    const stored = await chrome.storage.local.get(RULES_KEY);
    const rule = (stored[RULES_KEY] || {})[hostname];
    if (!rule) return;

    const res = await sendToTab({
      type: "APPLY_SAVED_RULES",
      selectors: rule.selectors || [],
      autoBlurOnLoad: Boolean(rule.autoBlurOnLoad),
      options
    }).catch(() => null);
    if (res && res.applied > 0) {
      setStatus(`Applied saved rule (${res.applied} masked).`);
    }
  }

  async function refreshTabStatus() {
    if (!activeTab || !/^https?:/i.test(activeTab.url || "")) {
      els.scanSummary.textContent = "Open any http/https page to activate BlurShield.";
      els.btnPick.disabled = true;
      els.btnAutoBlur.disabled = true;
      return;
    }

    try {
      const res = await sendToTab({ type: "GET_STATUS", options });
      if (!res) return;
      els.statBlurred.textContent = String(res.blurredCount || 0);
      els.statLeaks.textContent = String(res.scan?.total || 0);
      els.scanSummary.textContent = formatScanSummary(res.scan);
      els.btnPick.classList.toggle("active", Boolean(res.pickMode));
      els.pickBtnLabel.textContent = res.pickMode
        ? "Stop Pick Mode (Esc)"
        : "Pick Elements to Blur";
      els.btnPanic.textContent = res.panicRevealed
        ? "Re-Apply Blurs"
        : "Panic Reveal";

      if (res.scan) {
        await analytics.recordEvent("auto_scan_run", {
          total: res.scan.total
        });
      }
    } catch {
      els.scanSummary.textContent = "This browser page restricts extensions.";
    }
  }

  async function renderInsights() {
    const summary = await analytics.getSummary();
    els.insightsGrid.innerHTML = "";
    const kpis = [
      ["Events", summary.totalEvents],
      ["Leaks Found", summary.totalLeaksDetected],
      ["Auto-Blurs", summary.autoBlurRuns],
      ["Rules Saved", summary.rulesSaved]
    ];
    for (const [label, val] of kpis) {
      const card = document.createElement("div");
      card.className = "stat-card";
      const valEl = document.createElement("span");
      valEl.className = "stat-val";
      valEl.textContent = String(val);
      const lblEl = document.createElement("span");
      lblEl.className = "stat-label";
      lblEl.textContent = label;
      card.appendChild(valEl);
      card.appendChild(lblEl);
      els.insightsGrid.appendChild(card);
    }
    els.eventsLog.textContent = JSON.stringify(summary.recentEvents, null, 2);
  }

  async function init() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTab = tab || null;

    if (activeTab?.url && /^https?:/i.test(activeTab.url)) {
      els.hostLabel.textContent = new URL(activeTab.url).hostname;
    }

    const stored = await chrome.storage.local.get(OPTIONS_KEY);
    if (stored[OPTIONS_KEY]) {
      options = {
        ...structuredClone(cfg.DEFAULT_OPTIONS),
        ...stored[OPTIONS_KEY],
        categories: {
          ...cfg.DEFAULT_OPTIONS.categories,
          ...(stored[OPTIONS_KEY].categories || {})
        }
      };
    }

    els.blurRadius.value = String(options.blurRadius);
    els.blurRadiusVal.textContent = `${options.blurRadius}px`;
    els.hoverPeek.checked = Boolean(options.hoverPeek);
    els.customKeywords.value = (options.customKeywords || []).join(", ");
    document.querySelectorAll("#category-toggles input[data-cat]").forEach((cb) => {
      const cat = cb.dataset.cat;
      cb.checked = options.categories[cat] !== false;
    });

    await analytics.recordEvent("popup_opened");
    await applySavedRuleIfPresent();
    await refreshTabStatus();
  }

  document.querySelectorAll("#category-toggles input[data-cat]").forEach((cb) => {
    cb.addEventListener("change", async () => {
      options.categories[cb.dataset.cat] = cb.checked;
      await saveOptions();
      await refreshTabStatus();
    });
  });

  els.customKeywords.addEventListener("change", async () => {
    const raw = els.customKeywords.value.trim();
    options.customKeywords = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    await saveOptions();
    await refreshTabStatus();
  });

  els.btnPick.addEventListener("click", async () => {
    try {
      const res = await sendToTab({ type: "TOGGLE_PICK_MODE" });
      await analytics.recordEvent("pick_mode_toggled", {
        enabled: Boolean(res?.pickMode)
      });
      await refreshTabStatus();
      if (res?.pickMode) window.close();
    } catch {
      setStatus("Unable to attach picker on this tab.");
    }
  });

  els.btnAutoBlur.addEventListener("click", async () => {
    try {
      const res = await sendToTab({ type: "APPLY_AUTO_BLUR", options });
      if (!res) return;
      await analytics.recordEvent("auto_blur_applied", {
        applied: res.applied,
        counts: res.counts
      });
      setStatus(`Blurred ${res.applied} sensitive items locally.`);
      await refreshTabStatus();
    } catch {
      setStatus("Could not run Auto-Blur on this page.");
    }
  });

  els.blurRadius.addEventListener("input", async () => {
    const val = Number(els.blurRadius.value);
    options.blurRadius = val;
    els.blurRadiusVal.textContent = `${val}px`;
    await saveOptions();
    await sendToTab({ type: "SET_OPTIONS", options }).catch(() => {});
  });

  els.hoverPeek.addEventListener("change", async () => {
    options.hoverPeek = els.hoverPeek.checked;
    await saveOptions();
    await sendToTab({ type: "SET_OPTIONS", options }).catch(() => {});
  });

  els.btnSaveSite.addEventListener("click", async () => {
    if (!activeTab?.url || !/^https?:/i.test(activeTab.url)) return;
    const hostname = new URL(activeTab.url).hostname;
    const res = await sendToTab({ type: "COLLECT_SITE_RULES" });
    const stored = await chrome.storage.local.get(RULES_KEY);
    const rules = stored[RULES_KEY] || {};
    rules[hostname] = {
      selectors: res?.selectors || [],
      autoBlurOnLoad: true,
      updatedAt: new Date().toISOString()
    };
    await chrome.storage.local.set({ [RULES_KEY]: rules });
    await analytics.recordEvent("rule_saved");
    setStatus(`Saved rule for ${hostname} (applies when popup opens).`);
  });

  els.btnClearSite.addEventListener("click", async () => {
    if (!activeTab?.url || !/^https?:/i.test(activeTab.url)) return;
    const hostname = new URL(activeTab.url).hostname;
    const stored = await chrome.storage.local.get(RULES_KEY);
    const rules = stored[RULES_KEY] || {};
    delete rules[hostname];
    await chrome.storage.local.set({ [RULES_KEY]: rules });
    setStatus(`Cleared saved rule for ${hostname}.`);
  });

  els.btnPanic.addEventListener("click", async () => {
    const res = await sendToTab({ type: "TOGGLE_PANIC" }).catch(() => null);
    await analytics.recordEvent("panic_toggle", {
      revealed: Boolean(res?.panicRevealed)
    });
    await refreshTabStatus();
  });

  els.btnUnblurAll.addEventListener("click", async () => {
    await sendToTab({ type: "UNBLUR_ALL" }).catch(() => null);
    setStatus("All blurs removed.");
    await refreshTabStatus();
  });

  els.btnInsights.addEventListener("click", async () => {
    await renderInsights();
    showView("insights");
  });
  els.btnCloseInsights.addEventListener("click", () => showView("main"));

  els.btnExportJson.addEventListener("click", async () => {
    const events = await analytics.exportEvents();
    const blob = new Blob([JSON.stringify(events, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "blurshield-analytics.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  els.btnClearAnalytics.addEventListener("click", async () => {
    await analytics.clearEvents();
    await renderInsights();
  });

  init();
})();
