# NAVIX – Your AI Guide for Every Website

> **NAVIX** is a Chrome Extension (Manifest V3) that helps users understand and navigate any website using an AI assistant powered by the Gemini API.

---

## ✨ Features

### 🗣️ AI Chat Guide
Ask questions about any website in natural language. NAVIX responds with context-aware guidance using the Gemini API.

### 🧭 Navigation Mode
Enter your goal (e.g., "Create an account") and NAVIX generates a step-by-step visual guide, highlighting the exact buttons and links to click on the page.

### 💡 Smart Help Popups
Detects when you might be confused (excessive scrolling, rapid clicking, idle time) and offers contextual help via a non-intrusive popup.

### 🔦 Button Highlighting
Automatically highlights important interactive elements on any page — login buttons, sign-up links, submit actions — making them easier to find.

### 🌗 Theme System
Choose between a premium **Dark Mode** and a clean **Light Mode**. Your preference persists across sessions.

---

## 🛠️ Installation (Developer Mode)

1. Download or clone this repository
2. Open **Chrome** and go to `chrome://extensions/`
3. Enable **Developer Mode** (toggle in the top-right corner)
4. Click **Load unpacked**
5. Select the `extension` folder inside this project
6. NAVIX will appear in your browser toolbar

---

## 🚀 How to Use

1. Click the **NAVIX icon** in your Chrome toolbar
2. On first use, you'll be prompted to enter your **Gemini API Key**
3. Choose between:
   - **Navigation Mode**: Describe your goal → get step-by-step guidance
   - **Ask AI**: Chat directly with the AI about anything on the page
4. Open **Settings** (⚙️) to customize:
   - Theme (Dark/Light)
   - Toggle Smart Help Popups
   - Toggle Button Highlighting
   - Toggle Navigation Mode overlay

---

## 🔑 API Key Setup

1. Visit [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Create or sign in to your Google account
3. Generate a new API key
4. Paste the key into the NAVIX setup screen or Settings page

> Your API key is stored **locally** in your browser using `chrome.storage.local`. It is never sent anywhere except directly to the Google Gemini API.

---

## 📁 Folder Structure

```
extension/
├── manifest.json        # Chrome Extension manifest (MV3)
├── popup.html           # Main popup UI
├── popup.css            # Styles (dark/light theme)
├── popup.js             # Popup logic & API calls
├── content.js           # Content script (floating UI, smart help, navigation overlay)
├── background.js        # Service worker (Gemini API proxy)
└── icons/
    ├── icon16.png
    ├── icon32.png
    ├── icon48.png
    └── icon128.png
```

---

## 🔒 Privacy

- **No data collection**: NAVIX does not collect, store, or transmit any user data
- **Local storage only**: Your API key and preferences are stored in `chrome.storage.local`
- **Direct API calls**: All Gemini API requests go directly from your browser to Google's API servers
- **No analytics**: No tracking, no telemetry, no third-party scripts

---

## 🔮 Future Scope

- **Multi-language support** for non-English websites
- **Voice commands** for hands-free navigation
- **Page annotation** – save and share step-by-step guides
- **Custom prompts** – tailor the AI's personality and response style
- **Keyboard shortcuts** for power users
- **History panel** – browse past conversations and guides

---

## 📄 License

This project is for personal and educational use.
