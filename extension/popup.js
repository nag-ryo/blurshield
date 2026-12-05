(function () {
  "use strict";

  const OPTIONS_KEY = "blurshield_options_v1";
  const RULES_KEY = "blurshield_site_rules_v1";
  const USAGE_KEY = "blurshield_usage_v1";
  const PRO_KEY = "blurshield_pro_v1";

  const cfg = window.BlurShieldConfig;
  const analytics = window.BlurShieldAnalytics;
  const detector = window.BlurShieldDetector;

  let activeTab = null;
  let options = structuredClone(cfg.DEFAULT_OPTIONS);
  let usage = { autoBlurRuns: 0 };
  let isPro = false;

  const els = {
    mainView: document.getElementById("main-view"),
    proView: document.getElementById("pro-view"),
    insightsView: document.getElementById("insights-view"),
    hostLabel: document.getElementById("host-label"),
    proBadge: document.getElementById("pro-badge"),
    statBlurred: document.getElementById("stat-blurred"),
    statLeaks: document.getElementById("stat-leaks"),
    btnPick: document.getElementById("btn-pick"),
    pickBtnLabel: document.getElementById("pick-btn-label"),
    autoRunsBadge: document.getElementById("auto-runs-badge"),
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
    btnClosePro: document.getElementById("btn-close-pro"),
    btnGoCheckout: document.getElementById("btn-go-checkout"),
    licenseInput: document.getElementById("license-input"),
    btnActivateKey: document.getElementById("btn-activate-key"),
    proStatus: document.getElementById("pro-status"),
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
    els.proView.classList.toggle("hidden", viewName !== "pro");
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

  function updateProUi() {
    els.proBadge.textContent = isPro ? "PRO" : "FREE";
    els.proBadge.classList.toggle("is-pro", isPro);
    if (isPro) {
      els.autoRunsBadge.textContent = "PRO UNLIMITED";
      els.customKeywords.disabled = false;
    } else {
      const remaining = Math.max(0, cfg.FREE_AUTO_BLUR_LIMIT - usage.autoBlurRuns);
      els.autoRunsBadge.textContent = `${remaining} free left`;
      els.customKeywords.disabled = false;
    }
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
          total: res.scan.total,
          host: new URL(activeTab.url).hostname
        });
      }
    } catch {
      els.scanSummary.textContent = "This browser page restricts extensions.";
    }
  }

  async function openProModal(trigger) {
    await analytics.recordEvent("pro_modal_opened", { trigger });
    showView("pro");
  }

  async function renderInsights() {
    const summary = await analytics.getSummary();
    els.insightsGrid.innerHTML = "";
    const kpis = [
      ["Events", summary.totalEvents],
      ["Leaks Found", summary.totalLeaksDetected],
      ["Auto-Blur Rate", `${summary.autoBlurRate}%`],
      ["Pro CTR", `${summary.proCtr}%`]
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

    const stored = await chrome.storage.local.get([
      OPTIONS_KEY,
      USAGE_KEY,
      PRO_KEY
    ]);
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
    if (stored[USAGE_KEY]) usage = stored[USAGE_KEY];
    if (stored[PRO_KEY]?.active) isPro = true;

    els.blurRadius.value = String(options.blurRadius);
    els.blurRadiusVal.textContent = `${options.blurRadius}px`;
    els.hoverPeek.checked = Boolean(options.hoverPeek);
    els.customKeywords.value = (options.customKeywords || []).join(", ");
    document.querySelectorAll("#category-toggles input[data-cat]").forEach((cb) => {
      const cat = cb.dataset.cat;
      cb.checked = options.categories[cat] !== false;
    });

    updateProUi();
    await analytics.recordEvent("popup_opened", { isPro });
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
    if (raw && !isPro) {
      await openProModal("custom_keywords");
      return;
    }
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
    if (!isPro && usage.autoBlurRuns >= cfg.FREE_AUTO_BLUR_LIMIT) {
      await openProModal("auto_blur_limit");
      return;
    }

    try {
      const res = await sendToTab({ type: "APPLY_AUTO_BLUR", options });
      if (!res) return;
      if (res.applied > 0 && !isPro) {
        usage.autoBlurRuns += 1;
        await chrome.storage.local.set({ [USAGE_KEY]: usage });
        updateProUi();
      }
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
    if (!isPro) {
      await openProModal("save_site_rule");
      return;
    }
    if (!activeTab?.url || !/^https?:/i.test(activeTab.url)) return;
    const parsed = new URL(activeTab.url);
    const originPattern = `${parsed.origin}/*`;

    const granted = await chrome.permissions.request({ origins: [originPattern] });
    if (!granted) {
      setStatus("Site permission declined; rule not saved.");
      return;
    }

    const res = await sendToTab({ type: "COLLECT_SITE_RULES" });
    const stored = await chrome.storage.local.get(RULES_KEY);
    const rules = stored[RULES_KEY] || {};
    rules[parsed.hostname] = {
      selectors: res?.selectors || [],
      autoBlurOnLoad: true,
      updatedAt: new Date().toISOString()
    };
    await chrome.storage.local.set({ [RULES_KEY]: rules });
    await analytics.recordEvent("rule_saved", { host: parsed.hostname });
    setStatus(`Auto-blur rule saved for ${parsed.hostname}.`);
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

  els.proBadge.addEventListener("click", () => openProModal("header_badge"));
  els.btnClosePro.addEventListener("click", () => showView("main"));

  els.btnGoCheckout.addEventListener("click", async () => {
    await analytics.recordEvent("pro_cta_clicked", { source: "popup" });
    chrome.tabs.create({ url: cfg.PRO_CHECKOUT_URL });
  });

  els.btnActivateKey.addEventListener("click", async () => {
    const code = els.licenseInput.value.trim().toUpperCase();
    if (code === cfg.DEMO_PRO_CODE || /^BS-PRO-[A-Z0-9]{6,}$/.test(code)) {
      isPro = true;
      await chrome.storage.local.set({
        [PRO_KEY]: { active: true, key: code, activatedAt: new Date().toISOString() }
      });
      updateProUi();
      els.proStatus.textContent = "BlurShield Pro activated!";
      setTimeout(() => showView("main"), 650);
    } else {
      els.proStatus.textContent = "Invalid key. Use PREVIEW-PRO to test Pro.";
    }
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
