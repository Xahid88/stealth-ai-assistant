chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'askGemini') {
    
    chrome.storage.sync.get(['apiKey'], async (data) => {
      if (!data.apiKey) {
        sendResponse({ error: "No API Key found." });
        return;
      }

      const prompt = `You are a stealthy exam/quiz assistant. Provide strictly the answer and nothing else.
      Context: We found the following question on a screen.
      Question Type: ${request.type}
      Question Text: "${request.questionText}"
      Options (if any): ${JSON.stringify(request.options || [])}
      
      Instructions: 
      If it's multiple choice (MCQ), return ONLY the exact text of the correct option.
      If it's a written question, provide a concise, direct answer to put in a text box. No markdown, no pleasantries.`;

      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro-latest:generateContent?key=${data.apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2 }
          })
        });

        const result = await response.json();
        
        if (result.error) {
          sendResponse({ error: result.error.message });
        } else {
          const aiText = result.candidates[0].content.parts[0].text.trim();
          sendResponse({ answer: aiText });
        }
      } catch (err) {
        sendResponse({ error: err.toString() });
      }
    });

    return true; // Keep the message channel open for async response
  }
});
