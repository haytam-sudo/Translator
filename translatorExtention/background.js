const MENU_ID = "translate-to-darija";

// Clicking the toolbar icon opens the side panel.
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(() => {});

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: "Translate \"%s\" to Darija",
    contexts: ["selection"]
  });
});

/**
 * Chrome only injects manifest content scripts into pages loaded after the
 * extension, so tabs that were already open would never report selections.
 * Inject into them now (content.js ignores a second injection).
 */
async function injectIntoOpenTabs() {
  const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*", "file:///*"] });
  for (const tab of tabs) {
    chrome.scripting
      .executeScript({ target: { tabId: tab.id, allFrames: true }, files: ["content.js"] })
      .catch(() => {}); // restricted or discarded tab
  }
}
chrome.runtime.onInstalled.addListener(injectIntoOpenTabs);
chrome.runtime.onStartup.addListener(injectIntoOpenTabs);

/**
 * Hand text to the side panel. Stored in session storage so it reaches the
 * panel whether it is already open (storage.onChanged) or still loading.
 */
function sendToPanel(text, autoTranslate) {
  return chrome.storage.session.set({
    pending: { text, autoTranslate, at: Date.now() }
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID || !tab) return;
  // sidePanel.open() must run inside the user gesture, before any await.
  chrome.sidePanel.open({ windowId: tab.windowId });
  sendToPanel(info.selectionText, true);
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command !== "translate-selection" || !tab) return;
  chrome.sidePanel.open({ windowId: tab.windowId });
  chrome.scripting
    .executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: () => window.getSelection().toString()
    })
    .then((results) => {
      const text = results.map((r) => r.result).find((t) => t && t.trim());
      if (text) sendToPanel(text, true);
    })
    .catch(() => {}); // restricted page (chrome://, Web Store…)
});
