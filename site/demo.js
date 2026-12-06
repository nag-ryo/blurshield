(function () {
  "use strict";

  const detector = window.BlurShieldDetector;
  const dashboard = document.getElementById("mock-dashboard");
  const statusEl = document.getElementById("demo-status");
  const autoBtn = document.getElementById("demo-auto-blur");
  const pickBtn = document.getElementById("demo-pick-btn");
  const unblurBtn = document.getElementById("demo-unblur-btn");
  const blurRange = document.getElementById("demo-blur-range");
  const blurVal = document.getElementById("demo-blur-val");
  const hoverPeek = document.getElementById("demo-hover-peek");
  const waitlistForm = document.getElementById("waitlist-form");
  const waitlistEmail = document.getElementById("waitlist-email");
  const waitlistMsg = document.getElementById("waitlist-msg");
  const proCta = document.getElementById("btn-pro-cta");
  const heroCwsCta = document.getElementById("hero-cws-cta");
  const pricingCwsCta = document.getElementById("pricing-cws-cta");

  let pickMode = false;

  function recordSiteEvent(name, props = {}) {
    try {
      const key = "blurshield_site_analytics_v1";
      const list = JSON.parse(localStorage.getItem(key) || "[]");
      list.push({ name, props, ts: new Date().toISOString() });
      localStorage.setItem(key, JSON.stringify(list.slice(-300)));
    } catch {
      // Ignore storage errors
    }
  }

  function collectTextNodes(root) {
    const nodes = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) {
          return NodeFilter.FILTER_REJECT;
        }
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (parent.closest(".bs-sensitive-mask")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let curr;
    while ((curr = walker.nextNode())) nodes.push(curr);
    return nodes;
  }

  function applyDemoAutoBlur() {
    if (!detector || !dashboard) return;
    const nodes = collectTextNodes(dashboard);
    const counts = {};
    let total = 0;

    for (const node of nodes) {
      const text = node.nodeValue;
      const res = detector.scanText(text);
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
        total += 1;
        cursor = m.end;
      }
      if (cursor < text.length) {
        frag.appendChild(document.createTextNode(text.slice(cursor)));
      }
      node.parentNode?.replaceChild(frag, node);
    }

    const totalBlurred = dashboard.querySelectorAll(".bs-blurred").length;
    const summary = Object.entries(counts)
      .map(([cat, cnt]) => `${cnt} ${detector.CATEGORY_LABELS[cat] || cat}`)
      .join(", ");
    statusEl.textContent =
      total > 0
        ? `Masked ${total} sensitive leaks (${summary}). Total blurred: ${totalBlurred}.`
        : `All detectable leaks already masked (${totalBlurred} blurred).`;
    recordSiteEvent("demo_auto_blur", { total, counts });
  }

  function unblurDemoAll() {
    if (!dashboard) return;
    dashboard.querySelectorAll(".bs-sensitive-mask").forEach((span) => {
      const parent = span.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(span.textContent || ""), span);
      parent.normalize();
    });
    dashboard.querySelectorAll(".bs-manual-blur").forEach((el) => {
      el.classList.remove("bs-manual-blur", "bs-blurred");
    });
    statusEl.textContent = "All demo blurs cleared.";
    recordSiteEvent("demo_unblur_all");
  }

  autoBtn?.addEventListener("click", applyDemoAutoBlur);

  pickBtn?.addEventListener("click", () => {
    pickMode = !pickMode;
    dashboard.classList.toggle("pick-mode", pickMode);
    pickBtn.classList.toggle("active", pickMode);
    pickBtn.textContent = pickMode ? "Pick Mode: On" : "Pick Mode: Off";
    statusEl.textContent = pickMode
      ? "Click any card or row below to toggle blur."
      : "Pick mode turned off.";
    recordSiteEvent("demo_pick_toggle", { pickMode });
  });

  dashboard?.addEventListener("click", (ev) => {
    if (!pickMode) return;
    const card = ev.target.closest(".demo-pickable");
    if (!card) return;
    card.classList.toggle("bs-manual-blur");
    card.classList.toggle("bs-blurred");
    const count = dashboard.querySelectorAll(".bs-blurred").length;
    statusEl.textContent = `Toggled element blur. Total blurred items: ${count}.`;
    recordSiteEvent("demo_element_toggled", { count });
  });

  unblurBtn?.addEventListener("click", unblurDemoAll);

  blurRange?.addEventListener("input", () => {
    const val = blurRange.value;
    blurVal.textContent = `${val}px`;
    document.documentElement.style.setProperty("--blur-px", `${val}px`);
  });

  hoverPeek?.addEventListener("change", () => {
    dashboard.classList.toggle("bs-hover-peek", hoverPeek.checked);
  });

  heroCwsCta?.addEventListener("click", () => {
    recordSiteEvent("site_cws_cta_click", { location: "hero" });
  });

  pricingCwsCta?.addEventListener("click", () => {
    recordSiteEvent("site_cws_cta_click", { location: "pricing" });
  });

  proCta?.addEventListener("click", (ev) => {
    recordSiteEvent("site_pro_cta_click");
    const checkoutUrl = proCta.getAttribute("data-checkout-url")?.trim();
    if (checkoutUrl) {
      ev.preventDefault();
      window.open(checkoutUrl, "_blank", "noopener,noreferrer");
    }
  });

  waitlistForm?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const email = waitlistEmail.value.trim();
    if (!email) return;
    recordSiteEvent("waitlist_submitted", { domain: email.split("@")[1] || "" });
    waitlistMsg.textContent =
      "You're on the Pro priority list! You can install BlurShield free on the Chrome Web Store right now — we'll email you as soon as $19 Lifetime checkout is live.";
    waitlistForm.reset();
  });

  recordSiteEvent("site_page_view");
})();
