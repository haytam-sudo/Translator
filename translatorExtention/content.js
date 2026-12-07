// Reports text selected on the page to the side panel (if it is open).
// May be injected more than once (manifest + programmatic injection into
// tabs that were open before the extension loaded), so guard against that.
(() => {
  if (window.__darijaSelectionWatcher) return;
  window.__darijaSelectionWatcher = true;

  let last = "";
  let timer = null;

  function report() {
    const text = window.getSelection().toString().trim();
    if (!text) {
      last = ""; // selection cleared → the same text can be sent again later
      return;
    }
    if (text === last) return;
    last = text;
    try {
      chrome.runtime
        .sendMessage({ type: "darija:selection", text })
        .catch(() => {}); // side panel closed → nobody listening
    } catch {
      // extension was reloaded: this old copy of the script is orphaned
    }
  }

  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(report, delay);
  }

  // Mouse selections: send shortly after the button is released.
  document.addEventListener("mouseup", () => schedule(100), true);
  // Keyboard selections (Shift+arrows, Ctrl+A, double-click…): send once the
  // selection stops changing. While dragging it keeps changing, so this
  // doesn't fire mid-drag.
  document.addEventListener("selectionchange", () => schedule(500));
})();
