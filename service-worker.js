const RULESET_ID = "youtube_ad_rules";
const SETTINGS_KEY = "enabled";
const tabCounts = new Map();

chrome.action.setBadgeBackgroundColor({ color: "#1976d2" });
chrome.action.setBadgeTextColor?.({ color: "#ffffff" });

const setRulesetState = async (enabled) => {
  await chrome.declarativeNetRequest.updateEnabledRulesets({
    enableRulesetIds: enabled ? [RULESET_ID] : [],
    disableRulesetIds: enabled ? [] : [RULESET_ID]
  });
};

const formatCount = (count) => {
  if (count > 999) {
    return "999+";
  }

  return count > 0 ? String(count) : "";
};

const addBlockedCount = async (tabId, count = 1) => {
  if (!Number.isInteger(tabId) || count < 1) {
    return;
  }

  const nextCount = (tabCounts.get(tabId) || 0) + count;
  tabCounts.set(tabId, nextCount);

  await chrome.action.setBadgeText({
    tabId,
    text: formatCount(nextCount)
  });
};

const resetBlockedCount = async (tabId) => {
  if (!Number.isInteger(tabId)) {
    return;
  }

  tabCounts.delete(tabId);
  await chrome.action.setBadgeText({ tabId, text: "" });
};

chrome.runtime.onInstalled.addListener(async () => {
  const data = await chrome.storage.local.get({ [SETTINGS_KEY]: true });
  await setRulesetState(data[SETTINGS_KEY] !== false);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "ads-blocked") {
    addBlockedCount(_sender.tab?.id, Number(message.count) || 1);
    return false;
  }

  if (message?.type === "reset-badge") {
    resetBlockedCount(_sender.tab?.id);
    return false;
  }

  if (message?.type !== "set-enabled") {
    return false;
  }

  chrome.storage.local
    .set({ [SETTINGS_KEY]: message.enabled !== false })
    .then(() => setRulesetState(message.enabled !== false))
    .then(() => sendResponse({ ok: true }))
    .catch((error) => sendResponse({ ok: false, error: error.message }));

  return true;
});

if (chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener((info) => {
    addBlockedCount(info.request.tabId, 1);
  });
}
