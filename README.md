# Page Summary Chrome Extension

A powerful Chrome extension that uses OpenAI's GPT-3.5-turbo model to generate AI-powered summaries of webpages. Simply click the extension icon and hit "Generate Summary" to get a comprehensive summary of any webpage you're visiting.

## Features

- 🤖 **AI-Powered Summarization**: Choose from multiple OpenAI models (GPT-3.5-turbo, GPT-4, GPT-4o, etc.)
- 🔄 **Auto-Reset**: Automatically resets when you navigate to new pages
- 💾 **Multiple Export Formats**: Download summaries as Markdown, HTML, Plain Text, or PDF files
- 🌐 **Universal Compatibility**: Works on all websites
- 🧠 **Smart Content Extraction**: Automatically removes navigation, ads, and irrelevant content
- 🔒 **Privacy-Focused**: Your API key is stored locally and never shared
- ⚙️ **Easy Configuration**: Clear setup instructions and model selection
- 🎯 **Smart Error Handling**: Helpful messages when configuration is needed

## Installation

1. **Clone or download this repository**
2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Build the extension**:
   ```bash
   npm run build
   ```

4. **Load the extension in Chrome**:
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" in the top right
   - Click "Load unpacked" and select the `chrome-boiler` folder
   - The Page Summary extension should now appear in your extensions

## Setup

1. **Get an OpenAI API Key**:
   - Visit [OpenAI Platform](https://platform.openai.com/api-keys)
   - Create an account or sign in
   - Generate a new API key

2. **Configure the Extension**:
   - Right-click the Page Summary extension icon
   - Select "Options" from the context menu
   - Enter your OpenAI API key
   - Select your preferred AI model (GPT-3.5-turbo recommended for most users)
   - Click "Save Settings"

## Usage

1. **Navigate to any webpage** you want to summarize
2. **Click the Page Summary extension icon** in your browser toolbar
3. **Click "Generate Summary"** to create an AI-powered summary
4. **View the summary** in the popup window
5. **Select your preferred file format** (Markdown, HTML, Plain Text, or PDF)
6. **Download the summary** in your chosen format or reset to try again

## Development

### Available Scripts

- `npm run build` - Build the extension for production
- `npm start` - Start the development server
- `npm run prettier` - Format code with Prettier

### Project Structure

```
src/
├── pages/
│   ├── Popup/          # Extension popup UI
│   ├── Content/        # Content script for page interaction
│   ├── Background/     # Background script for API calls
│   └── Options/        # Settings page for API key configuration
├── assets/             # Extension icons and images
└── manifest.json       # Extension configuration
```

### Key Components

- **Popup**: React-based UI for user interaction
- **Content Script**: Extracts page content and handles navigation detection
- **Background Script**: Manages OpenAI API calls and extension state
- **Options Page**: Configuration interface for API key management

## API Usage

The extension uses OpenAI's Chat Completions API with the following configuration:
- **Available Models**: GPT-3.5-turbo, GPT-4, GPT-4-turbo-preview, GPT-4o, GPT-4o-mini
- **Default Model**: `gpt-3.5-turbo` (recommended for speed and cost-effectiveness)
- **Max Tokens**: 500 (for concise summaries)
- **Temperature**: 0.7 (balanced creativity)
- **User Selection**: Choose your preferred model in the extension settings
- **Output Format**: Summaries are generated in Markdown format for maximum compatibility

## Export Formats

The extension supports multiple export formats:

- **Markdown (.md)**: Native format with full formatting preserved
- **HTML (.html)**: Styled HTML with CSS for web viewing and printing
- **Plain Text (.txt)**: Clean text format without markdown syntax
- **PDF (.pdf)**: HTML file that can be printed to PDF using your browser

### Format Conversion Features:
- **Smart Markdown Parsing**: Converts headers, lists, bold/italic text, links, and code blocks
- **Styled HTML Output**: Includes CSS styling for professional appearance
- **Clean Text Conversion**: Removes markdown syntax while preserving structure
- **PDF-Ready HTML**: Optimized for browser printing to PDF

## Privacy & Security

- Your OpenAI API key is stored locally using Chrome's storage API
- No data is sent to third-party services except OpenAI
- Page content is only processed when you explicitly request a summary
- The extension automatically resets when you navigate to new pages

## Troubleshooting

### Common Issues

1. **"OpenAI API key not configured" error**:
   - Make sure you've set your API key in the extension options
   - Verify your API key is valid and has sufficient credits

2. **"Failed to extract page content" error**:
   - Try refreshing the page and clicking "Generate Summary" again
   - Some pages with heavy JavaScript might need a moment to load

3. **Extension not working on certain sites**:
   - Check if the site blocks content scripts
   - Try disabling other extensions that might interfere

### Getting Help

If you encounter issues:
1. Check the browser console for error messages
2. Verify your OpenAI API key is correct and has credits
3. Ensure the extension has the necessary permissions

## License

MIT License - feel free to modify and distribute as needed.

## Contributing

Contributions are welcome! Please feel free to submit issues and pull requests.

---

**Note**: This extension requires an OpenAI API key to function. API usage will incur costs based on OpenAI's pricing. Make sure to monitor your usage to avoid unexpected charges.