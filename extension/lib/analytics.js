(function (globalScope) {
  "use strict";

  const STORAGE_KEY = "blurshield_analytics_v1";
  const MAX_EVENTS = 1000;

  async function readEvents() {
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        const data = await chrome.storage.local.get(STORAGE_KEY);
        return Array.isArray(data[STORAGE_KEY]) ? data[STORAGE_KEY] : [];
      }
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
      }
    } catch {
      return [];
    }
    return [];
  }

  async function writeEvents(events) {
    const trimmed = events.slice(-MAX_EVENTS);
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        await chrome.storage.local.set({ [STORAGE_KEY]: trimmed });
        return;
      }
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      }
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  async function recordEvent(name, props = {}) {
    const events = await readEvents();
    events.push({
      name,
      props,
      ts: new Date().toISOString()
    });
    await writeEvents(events);
  }

  async function getSummary() {
    const events = await readEvents();
    const countsByEvent = {};
    let totalLeaksDetected = 0;
    let totalElementsBlurred = 0;

    for (const ev of events) {
      countsByEvent[ev.name] = (countsByEvent[ev.name] || 0) + 1;
      if (ev.name === "auto_scan_run" && typeof ev.props?.total === "number") {
        totalLeaksDetected += ev.props.total;
      }
      if (ev.name === "element_blurred") {
        totalElementsBlurred += 1;
      }
    }

    const popupOpens = countsByEvent.popup_opened || 0;
    const autoBlurs = countsByEvent.auto_blur_applied || 0;
    const proOpens = countsByEvent.pro_modal_opened || 0;
    const proClicks = countsByEvent.pro_cta_clicked || 0;

    return {
      totalEvents: events.length,
      countsByEvent,
      totalLeaksDetected,
      totalElementsBlurred,
      autoBlurRate:
        popupOpens > 0 ? Math.round((autoBlurs / popupOpens) * 100) : 0,
      proCtr: proOpens > 0 ? Math.round((proClicks / proOpens) * 100) : 0,
      recentEvents: events.slice(-15).reverse()
    };
  }

  async function exportEvents() {
    return readEvents();
  }

  async function clearEvents() {
    await writeEvents([]);
  }

  globalScope.BlurShieldAnalytics = {
    recordEvent,
    getSummary,
    exportEvents,
    clearEvents
  };
})(typeof globalThis !== "undefined" ? globalThis : self);
