import test from "node:test";
import assert from "node:assert/strict";
import "../extension/lib/detector.js";

const { scanText } = globalThis.BlurShieldDetector;

test("detects emails, currencies, API keys, cards, and phones accurately", () => {
  const sample = [
    "Contact ceo@acme-client.com or billing@northstar-labs.io.",
    "MRR is $48,920.50 and payout is ¥1,250,000 (€15,000.00).",
    "OPENAI_API_KEY=sk-proj-9xK2mP7qR4tV8wZ1aB3cD5eF6gH7jK8m",
    "GITHUB_TOKEN=ghp_A1B2C3D4E5F6G7H8I9J0K1L2M3N4O5P6",
    "AWS=AKIAIOSFODNN7EXAMPLE",
    "Card: 4532-1234-5678-9012 and Phone: +1-415-555-0199"
  ].join(" ");

  const res = scanText(sample);
  assert.equal(res.counts.email, 2);
  assert.equal(res.counts.currency, 3);
  assert.equal(res.counts.apiKey, 3);
  assert.equal(res.counts.creditCard, 1);
  assert.equal(res.counts.phone, 1);
  assert.equal(res.total, 10);
});

test("avoids false positives on normal dates, version numbers, and plain prose", () => {
  const safeText =
    "Release v1.0.0 shipped on 2026-12-05 with 120 active modules and 99.9% uptime across 42 nodes.";
  const res = scanText(safeText);
  assert.equal(res.total, 0);
});

test("supports custom keywords case-insensitively", () => {
  const text = "Meeting with Project Apollo regarding Northwind Corp acquisition.";
  const res = scanText(text, {
    categories: {
      email: false,
      currency: false,
      apiKey: false,
      creditCard: false,
      phone: false
    },
    customKeywords: ["project apollo", "Northwind Corp"]
  });
  assert.equal(res.counts.custom, 2);
  assert.equal(res.total, 2);
});
