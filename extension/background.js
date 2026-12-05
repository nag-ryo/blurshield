const OPTIONS_KEY = "blurshield_options_v1";
const RULES_KEY = "blurshield_site_rules_v1";

async function ensureInjected(tabId) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: "GET_STATUS" });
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

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !/^https?:/i.test(tab.url || "")) return;

  try {
    await ensureInjected(tab.id);
    if (command === "toggle-blur-all") {
      await chrome.tabs.sendMessage(tab.id, { type: "TOGGLE_PANIC" });
    } else if (command === "toggle-pick-mode") {
      await chrome.tabs.sendMessage(tab.id, { type: "TOGGLE_PICK_MODE" });
    }
  } catch {
    // Restricted browser pages (chrome://, Chrome Web Store) cannot be scripted
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status !== "complete" || !tab.url || !/^https?:/i.test(tab.url)) {
    return;
  }

  let hostname = "";
  let originPattern = "";
  try {
    const parsed = new URL(tab.url);
    hostname = parsed.hostname;
    originPattern = `${parsed.origin}/*`;
  } catch {
    return;
  }

  const stored = await chrome.storage.local.get([RULES_KEY, OPTIONS_KEY]);
  const rulesMap = stored[RULES_KEY] || {};
  const siteRule = rulesMap[hostname];
  if (!siteRule) return;

  const hasPermission = await chrome.permissions.contains({
    origins: [originPattern]
  });
  if (!hasPermission) return;

  try {
    await ensureInjected(tabId);
    await chrome.tabs.sendMessage(tabId, {
      type: "APPLY_SAVED_RULES",
      selectors: siteRule.selectors || [],
      autoBlurOnLoad: Boolean(siteRule.autoBlurOnLoad),
      options: stored[OPTIONS_KEY] || {}
    });
  } catch {
    // Ignore restricted tabs
  }
});
