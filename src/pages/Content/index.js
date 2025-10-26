// Page Summary Content Script
(function() {
  'use strict';
  
  console.log('Page Summary content script loaded');
  console.log('Chrome runtime available:', typeof chrome !== 'undefined' && !!chrome.runtime);
  console.log('Current URL:', window.location.href);

  // Safety check - ensure we're in the right context
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    console.error('Content script loaded in wrong context');
    return;
  }

  // Check if Chrome APIs are available
  if (typeof chrome === 'undefined' || !chrome.runtime) {
    console.error('Chrome APIs not available');
    return;
  }

// Track current page URL to detect navigation changes
let currentUrl = window.location.href;

// Function to extract meaningful content from the page
function extractPageContent() {
  try {
    // Create a clone of the document to avoid modifying the original
    const docClone = document.cloneNode(true);
    
    // Remove unwanted elements from the clone
    const unwantedSelectors = 'script, style, nav, header, footer, aside, .advertisement, .ads, .sidebar, .menu, .navigation, .cookie-banner, .popup, .modal';
    const unwantedElements = docClone.querySelectorAll(unwantedSelectors);
    unwantedElements.forEach(el => {
      try {
        el.remove();
      } catch (e) {
        console.log('Could not remove element:', e);
      }
    });

    // Get main content areas from the clone
    const mainContent = docClone.querySelector('main') || 
                       docClone.querySelector('[role="main"]') || 
                       docClone.querySelector('.main-content') ||
                       docClone.querySelector('#main') ||
                       docClone.querySelector('#content') ||
                       docClone.querySelector('article') ||
                       docClone.body;

    if (!mainContent) {
      throw new Error('Could not find main content area');
    }

    // Extract text content
    let textContent = mainContent.innerText || mainContent.textContent || '';
    
    // Clean up the text
    textContent = textContent
      .replace(/\s+/g, ' ') // Replace multiple whitespace with single space
      .replace(/\n\s*\n/g, '\n') // Remove empty lines
      .trim();

    // Limit content length to avoid API limits (approximately 3000 words)
    const words = textContent.split(' ');
    if (words.length > 3000) {
      textContent = words.slice(0, 3000).join(' ') + '...';
    }

    return {
      url: window.location.href,
      title: document.title,
      content: textContent,
      wordCount: words.length
    };
  } catch (error) {
    console.error('Error in extractPageContent:', error);
    // Fallback: extract basic text from body
    const fallbackContent = document.body.innerText || document.body.textContent || '';
    return {
      url: window.location.href,
      title: document.title,
      content: fallbackContent.substring(0, 5000),
      wordCount: fallbackContent.split(' ').length
    };
  }
}

// Function to detect page navigation
function checkForNavigation() {
  try {
    if (window.location.href !== currentUrl) {
      currentUrl = window.location.href;
      // Notify background script about page change
      chrome.runtime.sendMessage({
        type: 'PAGE_NAVIGATED',
        url: currentUrl
      }).catch(error => {
        console.log('Error sending navigation message:', error);
      });
    }
  } catch (error) {
    console.error('Error in checkForNavigation:', error);
  }
}

// Function to test background script connection
function testBackgroundConnection() {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type: 'PING' }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('Background script ping failed:', chrome.runtime.lastError);
        reject(chrome.runtime.lastError);
      } else {
        console.log('Background script ping successful:', response);
        resolve(response);
      }
    });
  });
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'EXTRACT_CONTENT') {
    try {
      const pageData = extractPageContent();
      
      // First test if background script is responsive
      console.log('Testing background script connection...');
      testBackgroundConnection()
        .then(() => {
          // Send extracted content to background script for processing
          console.log('Sending content to background script:', pageData);
          chrome.runtime.sendMessage({
            type: 'SUMMARIZE_CONTENT',
            data: pageData
          }, (response) => {
            if (chrome.runtime.lastError) {
              // Properly handle chrome.runtime.lastError
              let errorMsg = 'Unknown error';
              try {
                if (chrome.runtime.lastError.message) {
                  errorMsg = chrome.runtime.lastError.message;
                } else {
                  // Try to extract meaningful information from the error object
                  errorMsg = chrome.runtime.lastError.toString() || 'Connection failed';
                }
              } catch (e) {
                errorMsg = 'Failed to establish connection with background script';
              }
              
              console.error('Error sending content to background:', chrome.runtime.lastError);
              console.error('Error message:', errorMsg);
              
              // Send error back to popup
              chrome.runtime.sendMessage({
                type: 'SUMMARY_RESULT',
                success: false,
                error: `Failed to communicate with background script: ${errorMsg}`
              }).catch(err => {
                console.log('Error sending error message to popup:', err);
              });
            } else {
              console.log('Content successfully sent to background script, response:', response);
            }
          });
        })
        .catch((error) => {
          console.error('Background script connection test failed:', error);
          // Send error back to popup
          chrome.runtime.sendMessage({
            type: 'SUMMARY_RESULT',
            success: false,
            error: 'Background script is not available. Please reload the extension.'
          }).catch(err => {
            console.log('Error sending error message to popup:', err);
          });
        });
      
      // Send response back to popup to acknowledge receipt
      sendResponse({ success: true, message: 'Content extraction initiated' });
    } catch (error) {
      console.error('Error extracting content:', error);
      // Send error back to popup
      chrome.runtime.sendMessage({
        type: 'SUMMARY_RESULT',
        success: false,
        error: 'Failed to extract page content'
      }).catch(err => {
        console.log('Error sending error message to popup:', err);
      });
      sendResponse({ success: false, error: error.message });
    }
    return true; // Keep message channel open for async response
  }
});

// Monitor for page navigation (for SPA applications)
let lastUrl = window.location.href;
try {
  new MutationObserver(() => {
    try {
      const url = window.location.href;
      if (url !== lastUrl) {
        lastUrl = url;
        checkForNavigation();
      }
    } catch (error) {
      console.error('Error in MutationObserver:', error);
    }
  }).observe(document, { subtree: true, childList: true });
} catch (error) {
  console.error('Error setting up MutationObserver:', error);
}

// Also listen for popstate events (back/forward navigation)
try {
  window.addEventListener('popstate', checkForNavigation);
} catch (error) {
  console.error('Error setting up popstate listener:', error);
}

// Listen for pushstate/replacestate (programmatic navigation)
try {
  const originalPushState = history.pushState;
  const originalReplaceState = history.replaceState;

  history.pushState = function(...args) {
    try {
      originalPushState.apply(history, args);
      setTimeout(checkForNavigation, 100);
    } catch (error) {
      console.error('Error in pushState:', error);
    }
  };

  history.replaceState = function(...args) {
    try {
      originalReplaceState.apply(history, args);
      setTimeout(checkForNavigation, 100);
    } catch (error) {
      console.error('Error in replaceState:', error);
    }
  };
} catch (error) {
  console.error('Error setting up history listeners:', error);
}

})(); // End of IIFE
