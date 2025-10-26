import React, { useState, useEffect } from 'react';
import './Popup.css';

const Popup = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [summary, setSummary] = useState('');
  const [currentUrl, setCurrentUrl] = useState('');
  const [error, setError] = useState('');
  const [hasApiKey, setHasApiKey] = useState(true); // Assume true initially
  const [timeoutId, setTimeoutId] = useState(null);
  const [selectedFileType, setSelectedFileType] = useState('markdown');

  const fileTypes = [
    { value: 'markdown', label: 'Markdown (.md)', extension: 'md', mimeType: 'text/markdown' },
    { value: 'html', label: 'HTML (.html)', extension: 'html', mimeType: 'text/html' },
    { value: 'txt', label: 'Plain Text (.txt)', extension: 'txt', mimeType: 'text/plain' },
    { value: 'pdf', label: 'PDF (.pdf)', extension: 'pdf', mimeType: 'application/pdf' }
  ];

  useEffect(() => {
    // Get current tab URL
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        setCurrentUrl(tabs[0].url);
      }
    });

    // Check if API key is configured
    chrome.runtime.sendMessage({ type: 'GET_API_KEY' }, (response) => {
      if (chrome.runtime.lastError) {
        console.log('API key check error:', chrome.runtime.lastError);
        setHasApiKey(false);
        setError('Failed to communicate with background script. Please reload the extension.');
      } else if (response && response.success) {
        setHasApiKey(!!response.apiKey);
      } else {
        setHasApiKey(false);
      }
    });

    // Listen for messages from content script and background script
    const messageListener = (message, sender, sendResponse) => {
      if (message.type === 'SUMMARY_RESULT') {
        // Clear any existing timeout
        if (timeoutId) {
          clearTimeout(timeoutId);
          setTimeoutId(null);
        }
        setIsLoading(false);
        if (message.success) {
          setSummary(message.summary);
          setError('');
        } else {
          setError(message.error || 'Failed to generate summary');
        }
      } else if (message.type === 'RESET_STATE') {
        // Reset state when user navigates to a new page
        if (timeoutId) {
          clearTimeout(timeoutId);
          setTimeoutId(null);
        }
        setSummary('');
        setError('');
        setIsLoading(false);
      }
    };

    chrome.runtime.onMessage.addListener(messageListener);

    return () => {
      chrome.runtime.onMessage.removeListener(messageListener);
    };
  }, []);

  const handleSummarize = async () => {
    setIsLoading(true);
    setError('');
    setSummary('');

    // Set a timeout to handle cases where the background script doesn't respond
    const newTimeoutId = setTimeout(() => {
      setIsLoading(false);
      setError('Request timed out. Please try again.');
    }, 30000); // 30 second timeout
    
    setTimeoutId(newTimeoutId);

    // First, test if background script is responsive
    try {
      await new Promise((resolve, reject) => {
        chrome.runtime.sendMessage({ type: 'PING' }, (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            resolve(response);
          }
        });
      });
    } catch (error) {
      console.log('Background script not responsive:', error);
      clearTimeout(newTimeoutId);
      setTimeoutId(null);
      setIsLoading(false);
      setError('Background script not available. Please reload the extension.');
      return;
    }

    try {
      // Send message to content script to extract page content
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { type: 'EXTRACT_CONTENT' }, (response) => {
          if (chrome.runtime.lastError) {
            console.log('Content script communication error:', chrome.runtime.lastError);
            clearTimeout(newTimeoutId);
            setTimeoutId(null);
            setIsLoading(false);
            let errorMsg = 'Unknown error';
            try {
              errorMsg = chrome.runtime.lastError.message || chrome.runtime.lastError.toString() || 'Connection failed';
            } catch (e) {
              errorMsg = 'Failed to establish connection';
            }
            
            if (errorMsg.includes('Could not establish connection') || errorMsg.includes('Receiving end does not exist')) {
              setError('Content script not loaded. Please refresh the page and try again.');
            } else {
              setError(`Failed to communicate with the page: ${errorMsg}`);
            }
          } else if (response && response.success) {
            console.log('Content extraction initiated successfully');
            // The actual summary result will come via the message listener
            // Clear timeout when we get a successful response
            clearTimeout(newTimeoutId);
            setTimeoutId(null);
          } else {
            console.log('Content extraction failed:', response);
            clearTimeout(newTimeoutId);
            setTimeoutId(null);
            setIsLoading(false);
            setError('Failed to extract page content');
          }
        });
      }
    } catch (err) {
      console.log('Tab query error:', err);
      clearTimeout(newTimeoutId);
      setTimeoutId(null);
      setIsLoading(false);
      setError('Failed to access the current page');
    }
  };

  const handleDownload = () => {
    if (!summary) return;

    const fileType = fileTypes.find(ft => ft.value === selectedFileType);
    let content = summary;
    let mimeType = fileType.mimeType;
    let extension = fileType.extension;

    // Convert markdown to different formats
    if (selectedFileType === 'html') {
      content = convertMarkdownToHTML(summary);
    } else if (selectedFileType === 'txt') {
      content = convertMarkdownToPlainText(summary);
    } else if (selectedFileType === 'pdf') {
      // For PDF, we'll create an HTML version that can be printed to PDF
      content = convertMarkdownToHTML(summary);
      mimeType = 'text/html';
      extension = 'html';
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `page-summary-${new Date().toISOString().split('T')[0]}.${extension}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    // If PDF was selected, show a message about printing
    if (selectedFileType === 'pdf') {
      setTimeout(() => {
        alert('HTML file downloaded. To convert to PDF, open the file in your browser and use Print > Save as PDF.');
      }, 100);
    }
  };

  const handleReset = () => {
    setSummary('');
    setError('');
    setIsLoading(false);
  };

  const openOptions = () => {
    chrome.runtime.openOptionsPage();
  };

  // Convert markdown to HTML
  const convertMarkdownToHTML = (markdown) => {
    let html = markdown
      // Headers
      .replace(/^### (.*$)/gim, '<h3>$1</h3>')
      .replace(/^## (.*$)/gim, '<h2>$1</h2>')
      .replace(/^# (.*$)/gim, '<h1>$1</h1>')
      // Bold
      .replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>')
      // Italic
      .replace(/\*(.*?)\*/gim, '<em>$1</em>')
      // Links
      .replace(/\[([^\]]+)\]\(([^)]+)\)/gim, '<a href="$2">$1</a>')
      // Code blocks
      .replace(/```([^`]+)```/gim, '<pre><code>$1</code></pre>')
      // Inline code
      .replace(/`([^`]+)`/gim, '<code>$1</code>')
      // Lists
      .replace(/^\* (.*$)/gim, '<li>$1</li>')
      .replace(/^- (.*$)/gim, '<li>$1</li>')
      // Line breaks
      .replace(/\n/gim, '<br>');

    // Wrap list items in ul tags
    html = html.replace(/(<li>.*<\/li>)/gims, '<ul>$1</ul>');

    return `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Page Summary</title>
    <style>
        body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; line-height: 1.6; }
        h1, h2, h3 { color: #333; }
        code { background: #f4f4f4; padding: 2px 4px; border-radius: 3px; }
        pre { background: #f4f4f4; padding: 10px; border-radius: 5px; overflow-x: auto; }
        a { color: #0066cc; text-decoration: none; }
        a:hover { text-decoration: underline; }
        ul { padding-left: 20px; }
    </style>
</head>
<body>
    ${html}
</body>
</html>`;
  };

  // Convert markdown to plain text
  const convertMarkdownToPlainText = (markdown) => {
    return markdown
      // Remove headers
      .replace(/^#{1,6} /gim, '')
      // Remove bold/italic
      .replace(/\*\*(.*?)\*\*/gim, '$1')
      .replace(/\*(.*?)\*/gim, '$1')
      // Remove links (keep text)
      .replace(/\[([^\]]+)\]\([^)]+\)/gim, '$1')
      // Remove code blocks
      .replace(/```[^`]+```/gim, '')
      // Remove inline code
      .replace(/`([^`]+)`/gim, '$1')
      // Remove list markers
      .replace(/^[\*\-\+] /gim, '• ')
      // Clean up extra whitespace
      .replace(/\n\s*\n/gim, '\n\n')
      .trim();
  };

  return (
    <div className="popup-container">
      <div className="popup-header">
        <h1>Page Summary</h1>
        <div className="url-display">
          <span className="url-label">Current Page:</span>
          <span className="url-text" title={currentUrl}>
            {currentUrl ? new URL(currentUrl).hostname : 'Loading...'}
          </span>
        </div>
      </div>

      <div className="popup-content">
        {!hasApiKey && (
          <div className="config-section">
            <div className="config-icon">⚙️</div>
            <h3>Configuration Required</h3>
            <p>To use Page Summary, you need to configure your OpenAI API key first.</p>
            <div className="config-steps">
              <div className="step">
                <span className="step-number">1</span>
                <span>Get your API key from <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer">OpenAI Platform</a></span>
              </div>
              <div className="step">
                <span className="step-number">2</span>
                <span>Click "Open Settings" below to configure the extension</span>
              </div>
              <div className="step">
                <span className="step-number">3</span>
                <span>Enter your API key and select your preferred AI model</span>
              </div>
            </div>
            <button 
              className="config-btn primary"
              onClick={openOptions}
            >
              Open Settings
            </button>
          </div>
        )}

        {hasApiKey && !summary && !isLoading && !error && (
          <div className="welcome-section">
            <p>Click the button below to generate an AI-powered summary of the current webpage.</p>
            <button 
              className="summarize-btn primary"
              onClick={handleSummarize}
              disabled={!currentUrl}
            >
              Generate Summary
            </button>
          </div>
        )}

        {isLoading && (
          <div className="loading-section">
            <div className="spinner"></div>
            <p>Generating summary...</p>
          </div>
        )}

        {error && (
          <div className="error-section">
            <p className="error-message">{error}</p>
            <button className="retry-btn" onClick={handleSummarize}>
              Try Again
            </button>
          </div>
        )}

        {summary && (
          <div className="summary-section">
            <div className="summary-header">
              <h3>Summary</h3>
              <div className="summary-actions">
                <select 
                  value={selectedFileType} 
                  onChange={(e) => setSelectedFileType(e.target.value)}
                  className="file-type-select"
                >
                  {fileTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
                <button className="download-btn" onClick={handleDownload}>
                  Download
                </button>
                <button className="reset-btn" onClick={handleReset}>
                  Reset
                </button>
              </div>
            </div>
            <div className="summary-content markdown-content">
              <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>{summary}</pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Popup;
