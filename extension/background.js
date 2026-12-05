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
