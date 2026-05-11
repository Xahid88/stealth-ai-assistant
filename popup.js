document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const apiKeyInput = document.getElementById('apiKey');
  const enableAgentInput = document.getElementById('enableAgent');
  const autoFillInput = document.getElementById('autoFill');
  const autoSubmitInput = document.getElementById('autoSubmit');
  const startDelayInput = document.getElementById('startDelay');
  const saveBtn = document.getElementById('saveBtn');
  const saveMsg = document.getElementById('saveMsg');
  const statusDot = document.getElementById('statusIndicator');

  // Load saved settings
  chrome.storage.sync.get(['apiKey', 'enableAgent', 'autoFill', 'autoSubmit', 'startDelay'], (data) => {
    if (data.apiKey) apiKeyInput.value = data.apiKey;
    if (data.enableAgent !== undefined) {
      enableAgentInput.checked = data.enableAgent;
      if (data.enableAgent) statusDot.classList.add('active');
    }
    if (data.autoFill !== undefined) autoFillInput.checked = data.autoFill;
    if (data.autoSubmit !== undefined) autoSubmitInput.checked = data.autoSubmit;
    if (data.startDelay !== undefined) startDelayInput.value = data.startDelay;
  });

  // Save settings
  saveBtn.addEventListener('click', () => {
    const settings = {
      apiKey: apiKeyInput.value,
      enableAgent: enableAgentInput.checked,
      autoFill: autoFillInput.checked,
      autoSubmit: autoSubmitInput.checked,
      startDelay: parseInt(startDelayInput.value) || 0
    };

    chrome.storage.sync.set(settings, () => {
      // Show save message
      saveMsg.classList.remove('hidden');
      setTimeout(() => saveMsg.classList.add('hidden'), 2000);

      // Update status dot
      if (settings.enableAgent) {
        statusDot.classList.add('active');
      } else {
        statusDot.classList.remove('active');
      }

      // Notify the content script of the state change
      chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
        if (tabs[0]) {
          chrome.tabs.sendMessage(tabs[0].id, { action: "settingsUpdated", settings: settings });
        }
      });
    });
  });
});
