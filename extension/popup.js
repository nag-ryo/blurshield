(function () {
  "use strict";

  const OPTIONS_KEY = "blurshield_options_v1";
  const RULES_KEY = "blurshield_site_rules_v1";
  const LICENSE_KEY = "blurshield_license_v1";
  const USAGE_KEY = "blurshield_usage_v1";

  const cfg = window.BlurShieldConfig;
  const analytics = window.BlurShieldAnalytics;
  const detector = window.BlurShieldDetector;
  const licenseApi = window.BlurShieldLicense;

  let activeTab = null;
  let options = structuredClone(cfg.DEFAULT_OPTIONS);
  let licenseState = null;
  let usageState = { autoBlurRuns: 0 };

  const els = {
    mainView: document.getElementById("main-view"),
    proView: document.getElementById("pro-view"),
    insightsView: document.getElementById("insights-view"),
    hostLabel: document.getElementById("host-label"),
    btnProPill: document.getElementById("btn-pro-pill"),
    autoBlurBadge: document.getElementById("auto-blur-badge"),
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
    btnClosePro: document.getElementById("btn-close-pro"),
    proReasonMsg: document.getElementById("pro-reason-msg"),
    proActivateSection: document.getElementById("pro-activate-section"),
    proActiveSection: document.getElementById("pro-active-section"),
    proActiveKey: document.getElementById("pro-active-key"),
    btnBuyPro: document.getElementById("btn-buy-pro"),
    licenseKeyInput: document.getElementById("license-key-input"),
    btnActivateLicense: document.getElementById("btn-activate-license"),
    btnDeactivateLicense: document.getElementById("btn-deactivate-license"),
    proStatusMsg: document.getElementById("pro-status-msg"),
    btnInsights: document.getElementById("btn-insights"),
    btnCloseInsights: document.getElementById("btn-close-insights"),
    insightsGrid: document.getElementById("insights-grid"),
    btnExportJson: document.getElementById("btn-export-json"),
    btnClearAnalytics: document.getElementById("btn-clear-analytics"),
    eventsLog: document.getElementById("events-log")
  };

  function isPro() {
    return Boolean(licenseState && licenseState.status === "granted" && licenseState.key);
  }

  function setStatus(text) {
    els.statusMsg.textContent = text;
  }

  function setProStatus(text) {
    els.proStatusMsg.textContent = text;
  }

  function showView(viewName) {
    els.mainView.classList.toggle("hidden", viewName !== "main");
    els.proView.classList.toggle("hidden", viewName !== "pro");
    els.insightsView.classList.toggle("hidden", viewName !== "insights");
  }

  function renderProState() {
    const pro = isPro();
    els.btnProPill.textContent = pro ? "PRO" : "FREE";
    els.btnProPill.classList.toggle("is-pro", pro);

    const check = licenseApi.canRunAutoBlur(
      pro,
      usageState.autoBlurRuns,
      cfg.FREE_AUTO_BLUR_LIMIT
    );
    if (pro) {
      els.autoBlurBadge.textContent = "PRO · Unlimited";
      els.customKeywords.placeholder = "Custom words (comma separated)";
    } else {
      els.autoBlurBadge.textContent =
        check.remaining > 0 ? `${check.remaining} free left` : "Pro required";
      els.customKeywords.placeholder = "Custom words (Pro — comma separated)";
    }

    els.proActivateSection.classList.toggle("hidden", pro);
    els.proActiveSection.classList.toggle("hidden", !pro);
    if (pro) {
      els.proActiveKey.textContent = `Key: ${licenseApi.maskLicenseKey(licenseState.key)}`;
    }
  }

  function openProModal(reason) {
    els.proReasonMsg.textContent =
      reason || "One-time $19 lifetime license. No subscription. Instant key delivery.";
    setProStatus("");
    renderProState();
    showView("pro");
    analytics.recordEvent("pro_modal_opened", { reason: reason || "pill" }).catch(() => {});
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

  async function saveUsage() {
    await chrome.storage.local.set({ [USAGE_KEY]: usageState });
  }

  async function saveLicense(nextLicense) {
    licenseState = nextLicense;
    if (nextLicense) {
      await chrome.storage.local.set({ [LICENSE_KEY]: nextLicense });
    } else {
      await chrome.storage.local.remove(LICENSE_KEY);
    }
    renderProState();
  }

  async function revalidateLicenseIfStale() {
    if (!isPro()) return;
    const lastTs = Date.parse(licenseState.validatedAt || 0);
    if (Number.isFinite(lastTs) && Date.now() - lastTs < cfg.LICENSE_REVALIDATE_MS) {
      return;
    }
    const res = await licenseApi.validateLicense(
      licenseState.key,
      licenseState.activationId,
      { orgId: cfg.POLAR_ORG_ID }
    );
    if (res.ok && !res.valid) {
      await saveLicense(null);
      setStatus("Your Pro license is no longer active.");
    } else if (res.ok && res.valid) {
      await saveLicense({
        ...licenseState,
        validatedAt: res.validatedAt
      });
    }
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

    const stored = await chrome.storage.local.get([
      OPTIONS_KEY,
      LICENSE_KEY,
      USAGE_KEY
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
    if (stored[LICENSE_KEY]) {
      licenseState = stored[LICENSE_KEY];
    }
    if (stored[USAGE_KEY]) {
      usageState = { autoBlurRuns: Number(stored[USAGE_KEY].autoBlurRuns) || 0 };
    }

    if (els.btnBuyPro && cfg.POLAR_CHECKOUT_URL) {
      els.btnBuyPro.href = cfg.POLAR_CHECKOUT_URL;
    }

    els.blurRadius.value = String(options.blurRadius);
    els.blurRadiusVal.textContent = `${options.blurRadius}px`;
    els.hoverPeek.checked = Boolean(options.hoverPeek);
    els.customKeywords.value = (options.customKeywords || []).join(", ");
    document.querySelectorAll("#category-toggles input[data-cat]").forEach((cb) => {
      const cat = cb.dataset.cat;
      cb.checked = options.categories[cat] !== false;
    });

    renderProState();
    revalidateLicenseIfStale().catch(() => {});

    await analytics.recordEvent("popup_opened", { isPro: isPro() });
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
    if (raw && !isPro()) {
      els.customKeywords.value = "";
      options.customKeywords = [];
      openProModal("Custom keyword masking is a Pro Lifetime feature ($19 one-time).");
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
    const check = licenseApi.canRunAutoBlur(
      isPro(),
      usageState.autoBlurRuns,
      cfg.FREE_AUTO_BLUR_LIMIT
    );
    if (!check.allowed) {
      openProModal(
        `You've used all ${cfg.FREE_AUTO_BLUR_LIMIT} free Auto-Blur runs. Unlock unlimited Auto-Blur with a one-time $19 Pro license.`
      );
      return;
    }

    try {
      const res = await sendToTab({ type: "APPLY_AUTO_BLUR", options });
      if (!res) return;
      if (!isPro()) {
        usageState.autoBlurRuns += 1;
        await saveUsage();
        renderProState();
      }
      await analytics.recordEvent("auto_blur_applied", {
        applied: res.applied,
        counts: res.counts,
        isPro: isPro()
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
    if (!isPro()) {
      openProModal("Saving per-domain auto-blur rules is a Pro Lifetime feature ($19 one-time).");
      return;
    }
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

  els.btnProPill.addEventListener("click", () => openProModal());
  els.btnClosePro.addEventListener("click", () => showView("main"));
  els.btnBuyPro.addEventListener("click", () => {
    analytics.recordEvent("pro_checkout_clicked").catch(() => {});
  });

  els.btnActivateLicense.addEventListener("click", async () => {
    const key = els.licenseKeyInput.value.trim();
    if (!key) {
      setProStatus("Please paste your license key.");
      return;
    }
    els.btnActivateLicense.disabled = true;
    setProStatus("Verifying license with Polar...");
    const res = await licenseApi.activateLicense(key, {
      orgId: cfg.POLAR_ORG_ID
    });
    els.btnActivateLicense.disabled = false;

    if (!res.ok) {
      setProStatus(res.error || "Invalid license key.");
      await analytics.recordEvent("license_activation_failed", {
        status: res.status || "error"
      });
      return;
    }

    await saveLicense(res.license);
    els.licenseKeyInput.value = "";
    setProStatus("Pro Lifetime unlocked! Thank you for supporting BlurShield.");
    await analytics.recordEvent("license_activated");
  });

  els.btnDeactivateLicense.addEventListener("click", async () => {
    if (!licenseState) return;
    els.btnDeactivateLicense.disabled = true;
    setProStatus("Deactivating this device...");
    await licenseApi.deactivateLicense(
      licenseState.key,
      licenseState.activationId,
      { orgId: cfg.POLAR_ORG_ID }
    );
    await saveLicense(null);
    els.btnDeactivateLicense.disabled = false;
    setProStatus("Device deactivated. You can re-activate on another browser profile.");
    await analytics.recordEvent("license_deactivated");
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
