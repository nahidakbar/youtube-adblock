const SETTINGS_KEY = "enabled";
const enabledInput = document.querySelector("#enabled");
const stateText = document.querySelector("#state");

const render = (enabled) => {
  enabledInput.checked = enabled;
  stateText.textContent = enabled ? "Enabled" : "Paused";
};

chrome.storage.local.get({ [SETTINGS_KEY]: true }).then((data) => {
  render(data[SETTINGS_KEY] !== false);
});

enabledInput.addEventListener("change", () => {
  const enabled = enabledInput.checked;
  render(enabled);
  chrome.runtime.sendMessage({ type: "set-enabled", enabled }, (response) => {
    if (!response?.ok) {
      render(!enabled);
    }
  });
});
