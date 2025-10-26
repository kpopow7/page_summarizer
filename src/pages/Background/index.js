// Page Summary Background Script
console.log('Page Summary background script loaded');

// Configuration
const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

// Store current page state
let currentPageUrl = null;
let currentSummary = null;

// Function to get OpenAI API key from storage
async function getApiKey() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(['openaiApiKey'], (result) => {
      resolve(result.openaiApiKey);
    });
  });
}

// Function to set OpenAI API key in storage
async function setApiKey(apiKey) {
  return new Promise((resolve) => {
    chrome.storage.sync.set({ openaiApiKey: apiKey }, () => {
      resolve();
    });
  });
}

// Function to get selected model from storage
async function getSelectedModel() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(['selectedModel'], (result) => {
      resolve(result.selectedModel || 'gpt-3.5-turbo');
    });
  });
}

// Function to set selected model in storage
async function setSelectedModel(model) {
  return new Promise((resolve) => {
    chrome.storage.sync.set({ selectedModel: model }, () => {
      resolve();
    });
  });
}

// Function to call OpenAI API for summarization
async function summarizeContent(pageData) {
  try {
    const apiKey = await getApiKey();
    const selectedModel = await getSelectedModel();
    
    if (!apiKey) {
      throw new Error('OpenAI API key not configured. Please set it in the extension options.');
    }

    const prompt = `Please provide a comprehensive summary of the following webpage content in Markdown format. Focus on the main topics, key points, and important information. Make it concise but informative.

Use proper Markdown formatting with:
- Headers (# ## ###)
- Bullet points (- or *)
- Bold text (**text**)
- Links if relevant
- Code blocks if applicable

Title: ${pageData.title}
URL: ${pageData.url}
Content: ${pageData.content}

Please provide a well-structured Markdown summary that captures the essence of this webpage.`;

    const response = await fetch(OPENAI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: selectedModel,
        messages: [
          {
            role: 'system',
            content: 'You are a helpful assistant that creates clear, concise summaries of web content in Markdown format. Focus on the main topics and key information. Always format your response using proper Markdown syntax with headers, bullet points, bold text, and other formatting elements as appropriate.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 500,
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`OpenAI API error: ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    return data.choices[0].message.content.trim();
  } catch (error) {
    console.error('Error calling OpenAI API:', error);
    throw error;
  }
}

// Function to reset extension state
function resetExtensionState() {
  currentSummary = null;
  currentPageUrl = null;
  
  // Notify popup to reset its state
  chrome.runtime.sendMessage({
    type: 'RESET_STATE'
  }).catch((error) => {
    // Ignore errors if popup is not open
    console.log('Could not send reset message to popup:', error.message);
  });
}

// Listen for messages from content script and popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'SUMMARIZE_CONTENT') {
    console.log('Background script received SUMMARIZE_CONTENT message');
    
    // Check if this is a new page
    if (currentPageUrl !== message.data.url) {
      currentPageUrl = message.data.url;
      currentSummary = null; // Reset summary for new page
    }

    // If we already have a summary for this page, return it
    if (currentSummary) {
      console.log('Returning cached summary');
      chrome.runtime.sendMessage({
        type: 'SUMMARY_RESULT',
        success: true,
        summary: currentSummary
      }).catch((error) => {
        console.log('Could not send cached summary to popup:', error.message);
      });
      sendResponse({ success: true, message: 'Cached summary returned' });
      return;
    }

    // Generate new summary
    console.log('Generating new summary...');
    summarizeContent(message.data)
      .then(summary => {
        currentSummary = summary;
        console.log('Summary generated successfully');
        chrome.runtime.sendMessage({
          type: 'SUMMARY_RESULT',
          success: true,
          summary: summary
        }).catch((error) => {
          console.log('Could not send summary result to popup:', error.message);
        });
      })
      .catch(error => {
        console.error('Summarization failed:', error);
        chrome.runtime.sendMessage({
          type: 'SUMMARY_RESULT',
          success: false,
          error: error.message
        }).catch((error) => {
          console.log('Could not send error result to popup:', error.message);
        });
      });
    
    // Send immediate response to content script
    sendResponse({ success: true, message: 'Summary generation started' });
    return true; // Keep message channel open for async response
  }
  
  else if (message.type === 'PAGE_NAVIGATED') {
    // Reset state when user navigates to a new page
    if (currentPageUrl !== message.url) {
      resetExtensionState();
    }
  }
  
  else if (message.type === 'SET_API_KEY') {
    setApiKey(message.apiKey)
      .then(() => {
        sendResponse({ success: true });
      })
      .catch(error => {
        sendResponse({ success: false, error: error.message });
      });
    return true; // Keep message channel open for async response
  }
  
  else if (message.type === 'GET_API_KEY') {
    getApiKey()
      .then(apiKey => {
        sendResponse({ success: true, apiKey: apiKey });
      });
    return true; // Keep message channel open for async response
  }
  
  else if (message.type === 'SET_SELECTED_MODEL') {
    setSelectedModel(message.model)
      .then(() => {
        sendResponse({ success: true });
      })
      .catch(error => {
        sendResponse({ success: false, error: error.message });
      });
    return true; // Keep message channel open for async response
  }
  
  else if (message.type === 'GET_SELECTED_MODEL') {
    getSelectedModel()
      .then(model => {
        sendResponse({ success: true, model: model });
      });
    return true; // Keep message channel open for async response
  }
  
  else if (message.type === 'PING') {
    // Simple ping to test if background script is responsive
    sendResponse({ success: true, message: 'pong' });
    return true;
  }
});

// Listen for tab updates to detect navigation
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    // Check if this is a different page
    if (currentPageUrl !== tab.url) {
      resetExtensionState();
    }
  }
});

// Listen for tab activation to reset state when switching tabs
chrome.tabs.onActivated.addListener((activeInfo) => {
  chrome.tabs.get(activeInfo.tabId, (tab) => {
    if (tab.url && currentPageUrl !== tab.url) {
      resetExtensionState();
    }
  });
});
