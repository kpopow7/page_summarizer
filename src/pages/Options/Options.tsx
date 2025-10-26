import React, { useState, useEffect } from 'react';
import './Options.css';

const Options: React.FC = () => {
  const [apiKey, setApiKey] = useState('');
  const [selectedModel, setSelectedModel] = useState('gpt-3.5-turbo');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error' | ''>('');

  const availableModels = [
    { value: 'gpt-3.5-turbo', label: 'GPT-3.5 Turbo (Fast & Cost-effective)', cost: 'Low' },
    { value: 'gpt-4', label: 'GPT-4 (Most Capable)', cost: 'High' },
    { value: 'gpt-4-turbo-preview', label: 'GPT-4 Turbo (Latest & Fast)', cost: 'Medium' },
    { value: 'gpt-4o', label: 'GPT-4o (Optimized)', cost: 'Medium' },
    { value: 'gpt-4o-mini', label: 'GPT-4o Mini (Efficient)', cost: 'Low' }
  ];

  useEffect(() => {
    // Load existing API key and model
    chrome.runtime.sendMessage({ type: 'GET_API_KEY' }, (response) => {
      if (response && response.success) {
        setApiKey(response.apiKey || '');
      }
    });
    
    chrome.runtime.sendMessage({ type: 'GET_SELECTED_MODEL' }, (response) => {
      if (response && response.success) {
        setSelectedModel(response.model || 'gpt-3.5-turbo');
      }
    });
  }, []);

  const handleSave = async () => {
    if (!apiKey.trim()) {
      setMessage('Please enter an API key');
      setMessageType('error');
      return;
    }

    setIsLoading(true);
    setMessage('');

    try {
      // Save both API key and model
      chrome.runtime.sendMessage({ 
        type: 'SET_API_KEY', 
        apiKey: apiKey.trim() 
      }, (response) => {
        if (response && response.success) {
          chrome.runtime.sendMessage({
            type: 'SET_SELECTED_MODEL',
            model: selectedModel
          }, (modelResponse) => {
            setIsLoading(false);
            if (modelResponse && modelResponse.success) {
              setMessage('Settings saved successfully!');
              setMessageType('success');
            } else {
              setMessage('API key saved, but failed to save model selection');
              setMessageType('error');
            }
          });
        } else {
          setIsLoading(false);
          setMessage('Failed to save API key');
          setMessageType('error');
        }
      });
    } catch (error) {
      setIsLoading(false);
      setMessage('Error saving settings');
      setMessageType('error');
    }
  };

  const handleClear = () => {
    setApiKey('');
    setMessage('');
    setMessageType('');
  };

  return (
    <div className="options-container">
      <div className="options-header">
        <h1>Page Summary Extension Settings</h1>
        <p>Configure your OpenAI API key to enable AI-powered webpage summarization.</p>
      </div>

      <div className="options-content">
        <div className="api-key-section">
          <label htmlFor="apiKey" className="api-key-label">
            OpenAI API Key
          </label>
          <div className="input-group">
            <input
              id="apiKey"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Enter your OpenAI API key"
              className="api-key-input"
            />
            <button 
              type="button" 
              onClick={handleClear}
              className="clear-btn"
              disabled={!apiKey}
            >
              Clear
            </button>
          </div>
          <p className="api-key-help">
            Your API key is stored locally and never shared. Get your API key from{' '}
            <a 
              href="https://platform.openai.com/api-keys" 
              target="_blank" 
              rel="noopener noreferrer"
            >
              OpenAI Platform
            </a>
          </p>
        </div>

        <div className="model-section">
          <label htmlFor="modelSelect" className="model-label">
            AI Model Selection
          </label>
          <select
            id="modelSelect"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="model-select"
          >
            {availableModels.map((model) => (
              <option key={model.value} value={model.value}>
                {model.label} ({model.cost} cost)
              </option>
            ))}
          </select>
          <p className="model-help">
            Choose the AI model for summarization. GPT-3.5 Turbo is recommended for most use cases due to its speed and cost-effectiveness.
          </p>
        </div>

        {message && (
          <div className={`message ${messageType}`}>
            {message}
          </div>
        )}

        <div className="actions">
          <button 
            onClick={handleSave}
            disabled={isLoading || !apiKey.trim()}
            className="save-btn"
          >
            {isLoading ? 'Saving...' : 'Save Settings'}
          </button>
        </div>

        <div className="info-section">
          <h3>How to use:</h3>
          <ol>
            <li>Enter your OpenAI API key above and save it</li>
            <li>Navigate to any webpage you want to summarize</li>
            <li>Click the Page Summary extension icon</li>
            <li>Click "Generate Summary" to create an AI-powered summary</li>
            <li>Download the summary or reset to try again</li>
          </ol>
          
          <h3>Features:</h3>
          <ul>
            <li>✅ AI-powered webpage summarization using OpenAI GPT-3.5-turbo</li>
            <li>✅ Automatic reset when navigating to new pages</li>
            <li>✅ Download summaries as text files</li>
            <li>✅ Works with all websites</li>
            <li>✅ Smart content extraction (removes navigation, ads, etc.)</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default Options;
