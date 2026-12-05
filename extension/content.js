(function () {
  "use strict";

  if (window.__blurShieldLoaded) return;
  window.__blurShieldLoaded = true;

  const SKIP_TAGS = new Set([
    "SCRIPT",
    "STYLE",
    "NOSCRIPT",
    "TEXTAREA",
    "INPUT",
    "SELECT",
    "OPTION",
    "SVG"
  ]);

  const state = {
    pickMode: false,
    panicRevealed: false,
    hoverEl: null,
    blurRadius: 10,
    hoverPeek: true,
    lastScan: { counts: {}, total: 0 }
  };

  function getDetector() {
    return window.BlurShieldDetector || null;
  }

  function applyVisualOptions(options = {}) {
    if (typeof options.blurRadius === "number") {
      state.blurRadius = options.blurRadius;
      document.documentElement.style.setProperty(
        "--bs-blur-radius",
        `${options.blurRadius}px`
      );
    }
    if (typeof options.hoverPeek === "boolean") {
      state.hoverPeek = options.hoverPeek;
      if (document.body) {
        document.body.classList.toggle("bs-hover-peek", options.hoverPeek);
      }
    }
  }

  function countBlurredElements() {
    return document.querySelectorAll(".bs-blurred").length;
  }

  function isHudElement(el) {
    return Boolean(el && el.closest && el.closest("#blurshield-hud"));
  }

  function clearHoverHighlight() {
    if (state.hoverEl) {
      state.hoverEl.classList.remove("bs-pick-hover");
      state.hoverEl = null;
    }
  }

  function showHud() {
    if (document.getElementById("blurshield-hud") || !document.body) return;
    const hud = document.createElement("div");
    hud.id = "blurshield-hud";

    const dot = document.createElement("span");
    dot.className = "bs-hud-dot";

    const label = document.createElement("span");
    label.textContent = "BlurShield Pick Mode — Click any element to blur";

    const doneBtn = document.createElement("button");
    doneBtn.type = "button";
    doneBtn.className = "bs-hud-btn";
    doneBtn.textContent = "Done (Esc)";
    doneBtn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      setPickMode(false);
    });

    hud.appendChild(dot);
    hud.appendChild(label);
    hud.appendChild(doneBtn);
    document.body.appendChild(hud);
  }

  function hideHud() {
    const hud = document.getElementById("blurshield-hud");
    if (hud) hud.remove();
  }

  function onPointerMove(ev) {
    if (!state.pickMode) return;
    const target = ev.target;
    if (
      !target ||
      target.nodeType !== 1 ||
      target === document.body ||
      target === document.documentElement ||
      isHudElement(target)
    ) {
      clearHoverHighlight();
      return;
    }
    if (state.hoverEl !== target) {
      clearHoverHighlight();
      state.hoverEl = target;
      state.hoverEl.classList.add("bs-pick-hover");
    }
  }

  function onPickClick(ev) {
    if (!state.pickMode) return;
    const target = ev.target;
    if (!target || isHudElement(target)) return;

    ev.preventDefault();
    ev.stopPropagation();
    ev.stopImmediatePropagation();

    if (target.classList.contains("bs-sensitive-mask")) {
      unwrapMaskSpan(target);
      return;
    }

    if (target.classList.contains("bs-manual-blur")) {
      target.classList.remove("bs-manual-blur", "bs-blurred");
    } else {
      target.classList.add("bs-manual-blur", "bs-blurred");
      state.panicRevealed = false;
      document.documentElement.classList.remove("bs-panic-revealed");
    }
  }

  function onKeyDown(ev) {
    if (state.pickMode && ev.key === "Escape") {
      ev.preventDefault();
      setPickMode(false);
    }
  }

  function setPickMode(enabled) {
    state.pickMode = Boolean(enabled);
    if (state.pickMode) {
      showHud();
      document.addEventListener("mousemove", onPointerMove, true);
      document.addEventListener("click", onPickClick, true);
      document.addEventListener("keydown", onKeyDown, true);
    } else {
      clearHoverHighlight();
      hideHud();
      document.removeEventListener("mousemove", onPointerMove, true);
      document.removeEventListener("click", onPickClick, true);
      document.removeEventListener("keydown", onKeyDown, true);
    }
    return { pickMode: state.pickMode, blurredCount: countBlurredElements() };
  }

  function collectTextNodes(root) {
    const nodes = [];
    if (!root) return nodes;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) {
          return NodeFilter.FILTER_REJECT;
        }
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        if (parent.isContentEditable) return NodeFilter.FILTER_REJECT;
        if (parent.closest("#blurshield-hud")) return NodeFilter.FILTER_REJECT;
        if (parent.closest(".bs-sensitive-mask")) return NodeFilter.FILTER_REJECT;
        if (parent.closest(".bs-manual-blur")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let current;
    while ((current = walker.nextNode())) {
      nodes.push(current);
    }
    return nodes;
  }

  function scanSensitiveData(options = {}) {
    const detector = getDetector();
    if (!detector || !document.body) {
      return { counts: {}, total: 0 };
    }
    const textNodes = collectTextNodes(document.body);
    const counts = {};
    let total = 0;

    for (const node of textNodes) {
      const res = detector.scanText(node.nodeValue, options);
      if (res.total > 0) {
        total += res.total;
        for (const [cat, cnt] of Object.entries(res.counts)) {
          counts[cat] = (counts[cat] || 0) + cnt;
        }
      }
    }

    state.lastScan = { counts, total };
    return state.lastScan;
  }

  function applyAutoBlur(options = {}) {
    const detector = getDetector();
    if (!detector || !document.body) {
      return { applied: 0, counts: {}, blurredCount: countBlurredElements() };
    }

    applyVisualOptions(options);
    const textNodes = collectTextNodes(document.body);
    const counts = {};
    let applied = 0;

    for (const node of textNodes) {
      const text = node.nodeValue;
      const res = detector.scanText(text, options);
      if (res.total === 0) continue;

      const frag = document.createDocumentFragment();
      let cursor = 0;

      for (const m of res.matches) {
        if (m.start > cursor) {
          frag.appendChild(document.createTextNode(text.slice(cursor, m.start)));
        }
        const span = document.createElement("span");
        span.className = "bs-blurred bs-sensitive-mask";
        span.dataset.bsCategory = m.category;
        span.textContent = text.slice(m.start, m.end);
        frag.appendChild(span);

        counts[m.category] = (counts[m.category] || 0) + 1;
        applied += 1;
        cursor = m.end;
      }

      if (cursor < text.length) {
        frag.appendChild(document.createTextNode(text.slice(cursor)));
      }

      if (node.parentNode) {
        node.parentNode.replaceChild(frag, node);
      }
    }

    state.panicRevealed = false;
    document.documentElement.classList.remove("bs-panic-revealed");

    return {
      applied,
      counts,
      blurredCount: countBlurredElements()
    };
  }

  function unwrapMaskSpan(span) {
    const parent = span.parentNode;
    if (!parent) return;
    const textNode = document.createTextNode(span.textContent || "");
    parent.replaceChild(textNode, span);
    parent.normalize();
  }

  function unblurAll() {
    const masks = Array.from(document.querySelectorAll(".bs-sensitive-mask"));
    for (const mask of masks) {
      unwrapMaskSpan(mask);
    }
    const manuals = Array.from(document.querySelectorAll(".bs-manual-blur"));
    for (const el of manuals) {
      el.classList.remove("bs-manual-blur", "bs-blurred");
    }
    state.panicRevealed = false;
    document.documentElement.classList.remove("bs-panic-revealed");
    return { blurredCount: countBlurredElements() };
  }

  function togglePanic() {
    state.panicRevealed = !state.panicRevealed;
    document.documentElement.classList.toggle(
      "bs-panic-revealed",
      state.panicRevealed
    );
    return {
      panicRevealed: state.panicRevealed,
      blurredCount: countBlurredElements()
    };
  }

  function collectManualSelectors() {
    const detector = getDetector();
    if (!detector) return [];
    const selectors = new Set();
    document.querySelectorAll(".bs-manual-blur").forEach((el) => {
      const sel = detector.buildStableSelector(el);
      if (sel) selectors.add(sel);
    });
    return Array.from(selectors);
  }

  function applySavedSelectors(selectors = []) {
    let applied = 0;
    for (const sel of selectors) {
      try {
        document.querySelectorAll(sel).forEach((el) => {
          if (!el.classList.contains("bs-manual-blur")) {
            el.classList.add("bs-manual-blur", "bs-blurred");
            applied += 1;
          }
        });
      } catch {
        // Ignore invalid selectors cleanly
      }
    }
    return { applied, blurredCount: countBlurredElements() };
  }

  applyVisualOptions({ blurRadius: state.blurRadius, hoverPeek: state.hoverPeek });

  if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (!msg || !msg.type) return;
      switch (msg.type) {
        case "GET_STATUS": {
          const scan = scanSensitiveData(msg.options || {});
          sendResponse({
            pickMode: state.pickMode,
            panicRevealed: state.panicRevealed,
            blurredCount: countBlurredElements(),
            scan
          });
          break;
        }
        case "TOGGLE_PICK_MODE": {
          const next =
            typeof msg.enabled === "boolean" ? msg.enabled : !state.pickMode;
          sendResponse(setPickMode(next));
          break;
        }
        case "SCAN_SENSITIVE": {
          sendResponse(scanSensitiveData(msg.options || {}));
          break;
        }
        case "APPLY_AUTO_BLUR": {
          sendResponse(applyAutoBlur(msg.options || {}));
          break;
        }
        case "SET_OPTIONS": {
          applyVisualOptions(msg.options || {});
          sendResponse({ ok: true });
          break;
        }
        case "UNBLUR_ALL": {
          sendResponse(unblurAll());
          break;
        }
        case "TOGGLE_PANIC": {
          sendResponse(togglePanic());
          break;
        }
        case "COLLECT_SITE_RULES": {
          sendResponse({ selectors: collectManualSelectors() });
          break;
        }
        case "APPLY_SAVED_RULES": {
          applyVisualOptions(msg.options || {});
          const selRes = applySavedSelectors(msg.selectors || []);
          let autoRes = { applied: 0 };
          if (msg.autoBlurOnLoad) {
            autoRes = applyAutoBlur(msg.options || {});
          }
          sendResponse({
            applied: selRes.applied + autoRes.applied,
            blurredCount: countBlurredElements()
          });
          break;
        }
        default:
          break;
      }
    });
  }

  window.__blurShieldApi = {
    setPickMode,
    scanSensitiveData,
    applyAutoBlur,
    unblurAll,
    togglePanic,
    applyVisualOptions,
    collectManualSelectors,
    applySavedSelectors
  };
})();
