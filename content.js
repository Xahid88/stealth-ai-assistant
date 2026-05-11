// Configuration State
let config = {
  enableAgent: false,
  autoFill: false,
  autoSubmit: false,
  startDelay: 0
};

// Store processed question nodes to avoid duplicate API calls
const processedNodes = new Set();

// Listen for updates from the Control Panel
chrome.runtime.onMessage.addListener((request) => {
  if (request.action === "settingsUpdated") {
    config = request.settings;
    if (config.enableAgent) {
      setTimeout(scanScreen, config.startDelay * 1000);
    }
  }
});

// Load initial config
chrome.storage.sync.get(['enableAgent', 'autoFill', 'autoSubmit', 'startDelay'], (data) => {
  config = { ...config, ...data };
  if (config.enableAgent) {
    setTimeout(scanScreen, config.startDelay * 1000);
  }
});

// Continuously scan for dynamically loaded questions
const observer = new MutationObserver((mutations) => {
  if (config.enableAgent) {
    // Basic debounce
    clearTimeout(window.scanTimeout);
    window.scanTimeout = setTimeout(scanScreen, 1500);
  }
});
observer.observe(document.body, { childList: true, subtree: true });

function scanScreen() {
  if (!config.enableAgent) return;

  // 1. Look for typical Multiple Choice Structures (radio buttons)
  const radioGroups = document.querySelectorAll('input[type="radio"]');
  const mcqMap = new Map(); // Map name -> Array of options
  
  radioGroups.forEach(radio => {
    if (processedNodes.has(radio)) return;
    const name = radio.name || radio.getAttribute('name');
    if (!name) return;
    
    if (!mcqMap.has(name)) mcqMap.set(name, []);
    
    // Attempt to find the text of the option (usually a label next to it)
    let label = document.querySelector(`label[for="${radio.id}"]`);
    let text = label ? label.innerText : radio.parentElement.innerText;
    
    mcqMap.get(name).push({
      element: radio,
      text: text.trim()
    });
  });

  // Process found MCQs
  mcqMap.forEach((options, name) => {
    // Find the question text. Often it's the preceding header or paragraph.
    // For simplicity, we just grab the parent container's text
    const container = options[0].element.closest('div, form, fieldset');
    const questionText = container ? container.innerText.split('\n')[0] : "Identify the correct option.";
    
    solveMCQ(options, questionText);
  });

  // 2. Look for Text inputs / Textareas (Written Questions)
  const textInputs = document.querySelectorAll('textarea, input[type="text"]');
  textInputs.forEach(input => {
    if (processedNodes.has(input)) return;
    
    // Find question context
    let label = document.querySelector(`label[for="${input.id}"]`);
    let questionText = label ? label.innerText : null;
    
    if (!questionText) {
      // Look at placeholders or previous sibling text
      questionText = input.placeholder || (input.previousElementSibling ? input.previousElementSibling.innerText : null);
    }

    if (questionText && questionText.length > 5) {
      solveTextQuestion(input, questionText);
    }
  });
}

function solveMCQ(options, questionText) {
  // Mark as processed
  options.forEach(opt => processedNodes.add(opt.element));

  const optionTexts = options.map(opt => opt.text);

  chrome.runtime.sendMessage({
    action: 'askGemini',
    type: 'MCQ',
    questionText: questionText,
    options: optionTexts
  }, (response) => {
    if (response && response.answer) {
      const correctText = response.answer;
      
      // Find the matching option
      const correctOption = options.find(opt => correctText.includes(opt.text) || opt.text.includes(correctText));
      
      if (correctOption) {
        // Inject a subtle mark behind the correct question
        injectSubtleMark(correctOption.element);
        
        if (config.autoFill) {
          correctOption.element.click();
        }
      }
    }
  });
}

function solveTextQuestion(inputElement, questionText) {
  processedNodes.add(inputElement);

  chrome.runtime.sendMessage({
    action: 'askGemini',
    type: 'Written',
    questionText: questionText
  }, (response) => {
    if (response && response.answer) {
      if (config.autoFill) {
        inputElement.value = response.answer;
        // Trigger React/Angular state changes
        inputElement.dispatchEvent(new Event('input', { bubbles: true }));
        inputElement.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        // Just suggest it next to the question invisibly
        injectSubtleSuggestion(inputElement, response.answer);
      }
    }
  });
}

function injectSubtleMark(element) {
  const mark = document.createElement('span');
  mark.innerHTML = ' &nbsp;✓';
  // Very subtle styling
  mark.style.color = 'rgba(0, 200, 0, 0.4)';
  mark.style.fontSize = '12px';
  mark.style.position = 'absolute';
  mark.style.marginLeft = '5px';
  mark.style.pointerEvents = 'none'; // Don't interfere with clicks
  
  element.parentNode.insertBefore(mark, element.nextSibling);
}

function injectSubtleSuggestion(element, answer) {
  const hint = document.createElement('div');
  hint.innerText = `[AI: ${answer}]`;
  hint.style.color = 'rgba(100, 100, 100, 0.5)';
  hint.style.fontSize = '10px';
  hint.style.marginTop = '2px';
  hint.style.pointerEvents = 'none';
  
  element.parentNode.insertBefore(hint, element.nextSibling);
}
