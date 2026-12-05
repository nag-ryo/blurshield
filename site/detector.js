(function (globalScope) {
  "use strict";

  const CATEGORY_LABELS = {
    email: "Email",
    currency: "Currency",
    apiKey: "API Key / Token",
    creditCard: "Card Number",
    phone: "Phone",
    custom: "Custom Keyword"
  };

  const CATEGORY_ORDER = [
    "apiKey",
    "creditCard",
    "email",
    "currency",
    "phone",
    "custom"
  ];

  function luhnCheck(digits) {
    let sum = 0;
    let shouldDouble = false;
    for (let i = digits.length - 1; i >= 0; i -= 1) {
      let d = Number(digits[i]);
      if (Number.isNaN(d)) return false;
      if (shouldDouble) {
        d *= 2;
        if (d > 9) d -= 9;
      }
      sum += d;
      shouldDouble = !shouldDouble;
    }
    return sum % 10 === 0;
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function buildPatterns(options = {}) {
    const categories = options.categories || {
      email: true,
      currency: true,
      apiKey: true,
      creditCard: true,
      phone: true
    };
    const customKeywords = Array.isArray(options.customKeywords)
      ? options.customKeywords.map((k) => String(k).trim()).filter((k) => k.length >= 2)
      : [];

    const specs = [];

    if (categories.apiKey !== false) {
      specs.push({
        category: "apiKey",
        regex:
          /(?:\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{16,}\b|\bpk_(?:live|test)_[A-Za-z0-9]{16,}\b|\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b|\bAKIA[0-9A-Z]{16}\b|\bxox[baprs]-[A-Za-z0-9-]{10,}\b|\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b|\bAIza[0-9A-Za-z_-]{35}\b|\bBearer\s+[A-Za-z0-9._~+/=-]{16,}\b)/g
      });
    }

    if (categories.creditCard !== false) {
      specs.push({
        category: "creditCard",
        regex:
          /(?:^|[^\d])((?:[456]\d{3}|3[47]\d{2})[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{3,4}|(?:[*•●]{4}[-\s]){3}\d{4})(?!\d)/g,
        captureGroup: 1,
        validate: (matchText) => {
          if (/[*•●]/.test(matchText)) return true;
          const hasSeparators = /[\s-]/.test(matchText);
          const digits = matchText.replace(/[\s-]/g, "");
          if (digits.length < 13 || digits.length > 16) return false;
          if (hasSeparators) return true;
          return luhnCheck(digits);
        }
      });
    }

    if (categories.email !== false) {
      specs.push({
        category: "email",
        regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g
      });
    }

    if (categories.currency !== false) {
      specs.push({
        category: "currency",
        regex:
          /(?:[$€£¥₩₹]\s?\d+(?:,\d{3})*(?:\.\d{1,2})?(?:[KMBkmb])?(?!\w)|\b\d+(?:,\d{3})*(?:\.\d{1,2})?\s?(?:USD|JPY|EUR|GBP|円)\b|\b(?:USD|JPY|EUR|GBP)\s?\d+(?:,\d{3})*(?:\.\d{1,2})?\b)/g
      });
    }

    if (categories.phone !== false) {
      specs.push({
        category: "phone",
        regex:
          /(?:\+\d{1,3}[-.\s]?(?:\(\d{1,4}\)[-.\s]?)?\d{2,4}[-.\s]\d{3,4}[-.\s]\d{4}|\(\d{3}\)[-.\s]?\d{3}[-.\s]\d{4}|\b\d{3}[-.\s]\d{3,4}[-.\s]\d{4}\b)/g,
        validate: (matchText) => {
          // Guard against YYYY-MM-DD dates (already excluded by {3,4}-{4}) or IP-like strings
          const dotCount = (matchText.match(/\./g) || []).length;
          return dotCount <= 2;
        }
      });
    }

    if (customKeywords.length > 0) {
      const joined = customKeywords
        .sort((a, b) => b.length - a.length)
        .map(escapeRegExp)
        .join("|");
      specs.push({
        category: "custom",
        regex: new RegExp(`(?:${joined})`, "gi")
      });
    }

    return specs;
  }

  /**
   * Scan a text string and return non-overlapping sorted matches + per-category counts.
   */
  function scanText(text, options = {}) {
    if (!text || typeof text !== "string") {
      return { matches: [], counts: {}, total: 0 };
    }

    const specs = buildPatterns(options);
    const rawMatches = [];

    for (const spec of specs) {
      spec.regex.lastIndex = 0;
      let m;
      while ((m = spec.regex.exec(text)) !== null) {
        const value = spec.captureGroup ? m[spec.captureGroup] : m[0];
        if (!value) continue;
        const start = spec.captureGroup
          ? m.index + m[0].indexOf(value)
          : m.index;
        const end = start + value.length;
        if (spec.validate && !spec.validate(value)) continue;
        rawMatches.push({
          category: spec.category,
          value,
          start,
          end
        });
      }
    }

    // Sort by start index, then higher category priority, then longer length
    rawMatches.sort((a, b) => {
      if (a.start !== b.start) return a.start - b.start;
      const prioDiff =
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
      if (prioDiff !== 0) return prioDiff;
      return b.end - b.start - (a.end - a.start);
    });

    const matches = [];
    const counts = {};
    let lastEnd = -1;

    for (const item of rawMatches) {
      if (item.start < lastEnd) continue;
      matches.push(item);
      counts[item.category] = (counts[item.category] || 0) + 1;
      lastEnd = item.end;
    }

    return {
      matches,
      counts,
      total: matches.length
    };
  }

  /**
   * Build a deterministic CSS selector for per-site auto-blur persistence.
   */
  function buildStableSelector(el) {
    if (!el || el.nodeType !== 1) return "";
    if (el.id && /^[A-Za-z][\w-]*$/.test(el.id)) {
      return `#${el.id}`;
    }

    const parts = [];
    let current = el;
    let depth = 0;

    while (current && current.nodeType === 1 && depth < 5) {
      const tag = current.tagName.toLowerCase();
      if (tag === "html" || tag === "body") break;

      if (current.id && /^[A-Za-z][\w-]*$/.test(current.id)) {
        parts.unshift(`#${current.id}`);
        break;
      }

      let part = tag;
      const dataTestId = current.getAttribute("data-testid");
      if (dataTestId) {
        part += `[data-testid="${dataTestId.replace(/"/g, '\\"')}"]`;
        parts.unshift(part);
        break;
      }

      const parent = current.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter(
          (c) => c.tagName === current.tagName
        );
        if (siblings.length > 1) {
          const index = siblings.indexOf(current) + 1;
          part += `:nth-of-type(${index})`;
        }
      }

      parts.unshift(part);
      current = parent;
      depth += 1;
    }

    return parts.join(" > ");
  }

  const api = {
    CATEGORY_LABELS,
    CATEGORY_ORDER,
    scanText,
    buildStableSelector
  };

  globalScope.BlurShieldDetector = api;
})(typeof globalThis !== "undefined" ? globalThis : self);
