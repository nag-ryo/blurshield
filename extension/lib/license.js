(function (globalScope) {
  "use strict";

  const POLAR_API_BASE = "https://api.polar.sh/v1/customer-portal/license-keys";

  function normalizeKey(raw) {
    return String(raw || "").trim();
  }

  function maskLicenseKey(raw) {
    const key = normalizeKey(raw);
    if (!key) return "";
    if (key.length <= 10) return `${key.slice(0, 4)}****`;
    return `${key.slice(0, 6)}...${key.slice(-4)}`;
  }

  function canRunAutoBlur(isPro, usedCount, limit = 3) {
    if (isPro) return { allowed: true, remaining: Infinity };
    const used = Math.max(0, Number(usedCount) || 0);
    const remaining = Math.max(0, limit - used);
    return { allowed: remaining > 0, remaining };
  }

  async function parseErrorMessage(res, fallback) {
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") return data.detail;
      if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
        return data.detail[0].msg;
      }
      if (typeof data?.error === "string") return data.error;
    } catch {
      // Ignore JSON parse errors
    }
    return fallback;
  }

  async function activateLicense(rawKey, opts = {}) {
    const key = normalizeKey(rawKey);
    const orgId = opts.orgId || globalScope.BlurShieldConfig?.POLAR_ORG_ID;
    const fetchImpl = opts.fetchImpl || globalScope.fetch;
    const label = opts.label || "BlurShield Browser Extension";

    if (!key) {
      return { ok: false, error: "Please enter a valid license key." };
    }
    if (!orgId) {
      return { ok: false, error: "Missing organization identifier." };
    }

    try {
      const res = await fetchImpl(`${POLAR_API_BASE}/activate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key,
          organization_id: orgId,
          label
        })
      });

      if (!res.ok) {
        const msg = await parseErrorMessage(
          res,
          res.status === 404
            ? "License key not found. Check for typos and try again."
            : res.status === 403
              ? "Activation limit reached or license disabled."
              : `Activation failed (HTTP ${res.status}).`
        );
        return { ok: false, status: res.status, error: msg };
      }

      const data = await res.json();
      const licenseStatus = data?.license_key?.status || data?.status || "granted";
      if (licenseStatus !== "granted") {
        return {
          ok: false,
          error: `License is not active (${licenseStatus}).`
        };
      }

      return {
        ok: true,
        license: {
          key,
          activationId: data?.id || data?.activation?.id || null,
          status: licenseStatus,
          validatedAt: new Date().toISOString()
        }
      };
    } catch {
      return {
        ok: false,
        offline: true,
        error: "Network error while verifying license. Please check your connection."
      };
    }
  }

  async function validateLicense(rawKey, activationId, opts = {}) {
    const key = normalizeKey(rawKey);
    const orgId = opts.orgId || globalScope.BlurShieldConfig?.POLAR_ORG_ID;
    const fetchImpl = opts.fetchImpl || globalScope.fetch;

    if (!key || !orgId) {
      return { ok: false, valid: false, error: "Missing license key or org ID." };
    }

    const payload = {
      key,
      organization_id: orgId
    };
    if (activationId) {
      payload.activation_id = activationId;
    }

    try {
      const res = await fetchImpl(`${POLAR_API_BASE}/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        if (res.status === 404 || res.status === 403 || res.status === 422) {
          return { ok: true, valid: false, status: res.status };
        }
        return { ok: false, valid: true, offline: true, status: res.status };
      }

      const data = await res.json();
      const valid = data?.status === "granted";
      return {
        ok: true,
        valid,
        status: data?.status || "unknown",
        validatedAt: new Date().toISOString()
      };
    } catch {
      // Respect cached license while offline
      return { ok: false, valid: true, offline: true };
    }
  }

  async function deactivateLicense(rawKey, activationId, opts = {}) {
    const key = normalizeKey(rawKey);
    const orgId = opts.orgId || globalScope.BlurShieldConfig?.POLAR_ORG_ID;
    const fetchImpl = opts.fetchImpl || globalScope.fetch;

    if (!key || !activationId || !orgId) {
      return { ok: true, localOnly: true };
    }

    try {
      const res = await fetchImpl(`${POLAR_API_BASE}/deactivate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key,
          organization_id: orgId,
          activation_id: activationId
        })
      });
      return { ok: res.ok || res.status === 404, status: res.status };
    } catch {
      return { ok: false, offline: true };
    }
  }

  const api = {
    POLAR_API_BASE,
    normalizeKey,
    maskLicenseKey,
    canRunAutoBlur,
    activateLicense,
    validateLicense,
    deactivateLicense
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  globalScope.BlurShieldLicense = api;
})(typeof globalThis !== "undefined" ? globalThis : self);
