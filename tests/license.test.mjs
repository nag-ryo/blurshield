import test from "node:test";
import assert from "node:assert/strict";
import "../extension/lib/license.js";

const licenseApi = globalThis.BlurShieldLicense;

const TEST_ORG = "033308bb-adee-45e5-99de-4b7a898a1c81";

test("canRunAutoBlur enforces 3 free runs and allows unlimited for Pro", () => {
  assert.deepEqual(licenseApi.canRunAutoBlur(false, 0, 3), { allowed: true, remaining: 3 });
  assert.deepEqual(licenseApi.canRunAutoBlur(false, 2, 3), { allowed: true, remaining: 1 });
  assert.deepEqual(licenseApi.canRunAutoBlur(false, 3, 3), { allowed: false, remaining: 0 });
  assert.deepEqual(licenseApi.canRunAutoBlur(true, 99, 3), { allowed: true, remaining: Infinity });
});

test("maskLicenseKey hides middle characters cleanly", () => {
  assert.equal(licenseApi.maskLicenseKey("BLUR-1234-5678-ABCD"), "BLUR-1...ABCD");
  assert.equal(licenseApi.maskLicenseKey(""), "");
});

test("activateLicense succeeds against Polar customer-portal endpoint", async () => {
  let capturedUrl = "";
  let capturedBody = null;
  const mockFetch = async (url, init) => {
    capturedUrl = url;
    capturedBody = JSON.parse(init.body);
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          id: "act_12345",
          license_key: { status: "granted" }
        };
      }
    };
  };

  const res = await licenseApi.activateLicense("  BLUR-TEST-KEY-9999  ", {
    orgId: TEST_ORG,
    fetchImpl: mockFetch
  });

  assert.equal(capturedUrl, "https://api.polar.sh/v1/customer-portal/license-keys/activate");
  assert.equal(capturedBody.key, "BLUR-TEST-KEY-9999");
  assert.equal(capturedBody.organization_id, TEST_ORG);
  assert.equal(res.ok, true);
  assert.equal(res.license.activationId, "act_12345");
  assert.equal(res.license.status, "granted");
});

test("activateLicense returns friendly error on 404 invalid key", async () => {
  const mockFetch = async () => ({
    ok: false,
    status: 404,
    async json() {
      return { detail: "Not found" };
    }
  });

  const res = await licenseApi.activateLicense("BLUR-BAD-KEY", {
    orgId: TEST_ORG,
    fetchImpl: mockFetch
  });

  assert.equal(res.ok, false);
  assert.equal(res.status, 404);
  assert.equal(res.error, "Not found");
});

test("validateLicense marks revoked/404 invalid and stays valid when offline", async () => {
  const revokedFetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return { status: "revoked" };
    }
  });
  const resRevoked = await licenseApi.validateLicense("BLUR-1", "act_1", {
    orgId: TEST_ORG,
    fetchImpl: revokedFetch
  });
  assert.equal(resRevoked.ok, true);
  assert.equal(resRevoked.valid, false);

  const offlineFetch = async () => {
    throw new Error("network down");
  };
  const resOffline = await licenseApi.validateLicense("BLUR-1", "act_1", {
    orgId: TEST_ORG,
    fetchImpl: offlineFetch
  });
  assert.equal(resOffline.offline, true);
  assert.equal(resOffline.valid, true);
});

test("deactivateLicense sends activation_id to Polar deactivate endpoint", async () => {
  let calledUrl = "";
  const mockFetch = async (url) => {
    calledUrl = url;
    return { ok: true, status: 204 };
  };
  const res = await licenseApi.deactivateLicense("BLUR-1", "act_1", {
    orgId: TEST_ORG,
    fetchImpl: mockFetch
  });
  assert.equal(calledUrl, "https://api.polar.sh/v1/customer-portal/license-keys/deactivate");
  assert.equal(res.ok, true);
});
