// popup.js – NAVIX Extension

// DOM Elements
const views = {
    welcome: document.getElementById('welcome-view'),
    main: document.getElementById('main-view'),
    settings: document.getElementById('settings-view')
};

const setupApiKey = document.getElementById('setup-api-key');
const setupModel = document.getElementById('setup-model');
const saveSetupBtn = document.getElementById('save-setup-btn');

const settingsApiKey = document.getElementById('settings-api-key');
const settingsModel = document.getElementById('settings-model');
const settingsTheme = document.getElementById('settings-theme');
const saveSettingsBtn = document.getElementById('save-settings-btn');
const clearDataBtn = document.getElementById('clear-data-btn');
const settingsIconBtn = document.getElementById('settings-icon-btn');
const headerNavigateBtn = document.getElementById('header-navigate-btn');
const backFromSettingsBtn = document.getElementById('back-from-settings');

const navigationTabBtn = document.querySelector('[data-tab="navigation-tab"]');
const chatTabBtn = document.querySelector('[data-tab="chat-tab"]');
const navigationPane = document.getElementById('navigation-tab');
const chatPane = document.getElementById('chat-tab');

const currentDomainDisplay = document.getElementById('current-domain');
const userGoalInput = document.getElementById('user-goal');
const generateNavigationBtn = document.getElementById('generate-navigation-btn');
const navigationOutput = document.getElementById('navigation-output');

const chatHistory = document.getElementById('chat-history');
const chatInput = document.getElementById('chat-input');
const sendChatBtn = document.getElementById('send-chat-btn');

// State
let state = {
    apiKey: '',
    model: 'gemini-3-flash-preview',
    theme: 'dark',
    url: '',
    domain: ''
};

// Initialization
document.addEventListener('DOMContentLoaded', async () => {
    const result = await chrome.storage.local.get(['apiKey', 'model', 'theme']);
    if (result.apiKey) state.apiKey = result.apiKey;
    if (result.model) state.model = result.model;
    if (result.theme) state.theme = result.theme;

    applyTheme(state.theme);

    if (!state.apiKey) {
        views.welcome.classList.remove('hidden');
        views.main.classList.add('hidden');
    } else {
        views.welcome.classList.add('hidden');
        views.main.classList.remove('hidden');
    }

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
            state.url = tabs[0].url;
            try {
                const urlObj = new URL(state.url);
                state.domain = urlObj.hostname;
                currentDomainDisplay.textContent = state.domain;
            } catch (e) {
                state.domain = "Unknown Site";
                currentDomainDisplay.textContent = state.domain;
            }
        }
    });

    setupListeners();

    // Signal that extension is open
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]?.id) {
            chrome.tabs.sendMessage(tabs[0].id, { action: "NAVIX_OPENED" }).catch(() => { });
        }
    });

    // Detect close
    window.addEventListener('unload', () => {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]?.id) {
                chrome.tabs.sendMessage(tabs[0].id, { action: "NAVIX_CLOSED" }).catch(() => { });
            }
        });
    });
});

// Theme Logic
function applyTheme(themeName) {
    document.documentElement.setAttribute('data-theme', themeName);
}

function setupListeners() {
    // Setup Save
    saveSetupBtn.addEventListener('click', () => {
        const key = setupApiKey.value.trim();
        const model = setupModel.value;
        if (key) {
            saveSettings(key, model, state.theme).then(() => {
                views.welcome.classList.add('hidden');
                views.main.classList.remove('hidden');
            });
        } else {
            showToast('Please enter a valid API Key.', 'error');
        }
    });

    // Settings Save
    saveSettingsBtn.addEventListener('click', () => {
        const key = settingsApiKey.value.trim();
        const model = settingsModel.value;
        const theme = settingsTheme.value;
        const smartPopupEnabled = document.getElementById('smartHelpToggle').checked;
        const highlightButtonsEnabled = document.getElementById('highlightToggle').checked;
        const navigationModeEnabled = document.getElementById('navigationToggle').checked;

        if (key) {
            saveSettings(key, model, theme, smartPopupEnabled, highlightButtonsEnabled, navigationModeEnabled).then(() => {
                applyTheme(theme);
                showToast('Settings Saved!', 'success');
                setTimeout(() => {
                    views.settings.classList.add('hidden');
                    views.main.classList.remove('hidden');
                }, 800);
            });
        } else {
            showToast('API Key cannot be empty.', 'error');
        }
    });

    // Clear Data
    clearDataBtn.addEventListener('click', () => {
        if (confirm("Are you sure? This will remove your API Key.")) {
            chrome.storage.local.clear(() => {
                location.reload();
            });
        }
    });

    settingsIconBtn.addEventListener('click', async () => {
        settingsApiKey.value = state.apiKey || '';
        settingsModel.value = state.model || 'gemini-2.5-flash';
        settingsTheme.value = state.theme || 'dark';

        // Load toggle states
        const result = await chrome.storage.local.get(['popupEnabled', 'highlight_buttons_enabled', 'navigation_mode_enabled']);
        document.getElementById('smartHelpToggle').checked = result.popupEnabled !== false;
        document.getElementById('highlightToggle').checked = result.highlight_buttons_enabled !== false;
        document.getElementById('navigationToggle').checked = result.navigation_mode_enabled !== false;

        views.main.classList.add('hidden');
        views.settings.classList.remove('hidden');
    });

    backFromSettingsBtn.addEventListener('click', () => {
        views.settings.classList.add('hidden');
        views.main.classList.remove('hidden');
    });

    headerNavigateBtn.addEventListener('click', () => {
        chrome.runtime.sendMessage({
            type: "START_NAVIGATION"
        });
    });

    // Tabs
    navigationTabBtn.addEventListener('click', () => switchTab('navigation'));
    chatTabBtn.addEventListener('click', () => switchTab('chat'));

    // Actions
    generateNavigationBtn.addEventListener('click', generateNavigation);

    userGoalInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            generateNavigation();
        }
    });

    sendChatBtn.addEventListener('click', sendChatMessage);

    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendChatMessage();
        }
    });
}

function saveSettings(key, model, theme, smartPopupEnabled, highlightButtonsEnabled, navigationModeEnabled) {
    return new Promise((resolve) => {
        chrome.storage.local.set({
            apiKey: key,
            model: model,
            theme: theme,
            popupEnabled: smartPopupEnabled,
            highlight_buttons_enabled: highlightButtonsEnabled,
            navigation_mode_enabled: navigationModeEnabled
        }, () => {
            state.apiKey = key;
            state.model = model;
            state.theme = theme;
            resolve();
        });
    });
}

function switchTab(tabName) {
    if (tabName === 'navigation') {
        navigationTabBtn.classList.add('active');
        chatTabBtn.classList.remove('active');
        navigationPane.classList.add('active');
        chatPane.classList.remove('active');
    } else {
        chatTabBtn.classList.add('active');
        navigationTabBtn.classList.remove('active');
        chatPane.classList.add('active');
        navigationPane.classList.remove('active');
        setTimeout(() => chatInput.focus(), 100);
    }
}

async function generateNavigation() {
    const goal = userGoalInput.value.trim();
    if (!goal) {
        showToast("Please enter a goal first.", "error");
        return;
    }

    const originalBtnText = generateNavigationBtn.innerHTML;
    generateNavigationBtn.innerHTML = '<div class="spinner light"></div> Generating...';
    generateNavigationBtn.disabled = true;

    navigationOutput.classList.remove('hidden');
    navigationOutput.querySelector('.content').innerHTML = '<div style="text-align:center; padding:20px; color:var(--text-muted);">Analyzing page structure...</div>';

    const prompt = `
    You are an expert web navigation assistant.
    The user is on the website: ${state.domain} (${state.url}).
    Their goal is: "${goal}".
    
    I have provided a screenshot of the current webpage. Use this image to accurately identify the visual text, layout, and exact targets representing the navigation intents. 
    Please provide a clear, step-by-step guide on how to achieve this goal on this specific website. 
    Use markdown formatting. Be concise and direct.
    
    CRITICAL INSTRUCTION: At the very end of your response, you MUST include a JSON array of up to 4 action intents required to accomplish this goal.
    Format it exactly like this within a triple backtick json block:
    \`\`\`json
    ["intent 1", "intent 2", "intent 3"]
    \`\`\`
    Each intent should be a short action phrase matching likely UI buttons/links (e.g. "login", "create new project", "deploy", "settings"). They MUST be strictly ordered in the sequence the user needs to click them.
    `;

    let base64Image = null;
    try {
        const dataUrl = await new Promise((resolve, reject) => {
            chrome.tabs.captureVisibleTab(null, { format: 'jpeg', quality: 50 }, (dataUri) => {
                if (chrome.runtime.lastError) {
                    reject(chrome.runtime.lastError);
                } else {
                    resolve(dataUri);
                }
            });
        });
        if (dataUrl && dataUrl.includes(',')) {
            base64Image = dataUrl.split(',')[1];
        }
    } catch (screenshotError) {
        // Screenshot capture failed, proceeding with text-only prompt
    }

    try {
        const response = await chrome.runtime.sendMessage({
            action: "generateContent",
            prompt: prompt,
            apiKey: state.apiKey,
            image: base64Image,
            history: []
        });

        if (!response.success) throw new Error(response.error);

        let intents = [];
        const jsonMatch = response.data.match(/```json\n([\s\S]*?)\n```/);
        if (jsonMatch && jsonMatch[1]) {
            try {
                intents = JSON.parse(jsonMatch[1]);
            } catch (e) {
                const lines = response.data.split('\n').filter(line => line.trim().length > 0);
                intents = lines
                    .map(line => line.replace(/^[\d\.\-\*#]+\s+/, '').trim())
                    .slice(0, 4);
            }
        } else {
            const lines = response.data.split('\n').filter(line => line.trim().length > 0);
            intents = lines
                .map(line => line.replace(/^[\d\.\-\*#]+\s+/, '').trim())
                .filter(i => !i.startsWith('```') && !i.startsWith('You are'))
                .slice(0, 4);
        }

        const cleanMarkdown = response.data.replace(/```json\n[\s\S]*?\n```/, '').trim();
        navigationOutput.querySelector('.content').innerHTML = parseMarkdown(cleanMarkdown);

        if (intents.length > 0) {
            headerNavigateBtn.style.display = 'inline-block';
        } else {
            headerNavigateBtn.style.display = 'none';
        }

        const navigationModeEnabled = document.getElementById('navigationToggle') ? document.getElementById('navigationToggle').checked : true;
        if (navigationModeEnabled) {
            if (intents.length > 0) {
                chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                    if (tabs[0]?.id) {
                        chrome.tabs.sendMessage(tabs[0].id, {
                            action: "SHOW_NAVIGATION_STEPS",
                            steps: intents,
                            goal: goal
                        }).catch(() => { });
                    }
                });
            }
        }

    } catch (e) {
        navigationOutput.querySelector('.content').innerHTML = `<div style="color: var(--danger); padding:10px; border:1px solid var(--danger); border-radius:8px;">Error: ${e.message}</div>`;
    } finally {
        generateNavigationBtn.innerHTML = originalBtnText;
        generateNavigationBtn.disabled = false;
    }
}

let chatHistoryState = [];

async function sendChatMessage() {
    const text = chatInput.value.trim();
    if (!text) return;

    appendMessage('user', text);
    chatInput.value = '';
    chatInput.style.height = '46px';

    const spinnerHtml = '<div class="spinner dark" style="width:16px;height:16px;border-width:2px; vertical-align:middle; margin-right:8px;"></div> Thinking...';
    const loadingId = appendMessage('ai', spinnerHtml);
    const loadingEl = document.getElementById(loadingId);

    try {
        const response = await chrome.runtime.sendMessage({
            action: "generateContent",
            prompt: text,
            apiKey: state.apiKey,
            history: chatHistoryState
        });

        if (loadingEl) loadingEl.remove();

        if (!response.success) throw new Error(response.error);

        const htmlContent = parseMarkdown(response.data);
        appendMessage('ai', htmlContent);

        chatHistoryState.push({ role: 'user', parts: [{ text: text }] });
        chatHistoryState.push({ role: 'model', parts: [{ text: response.data }] });

    } catch (e) {
        if (loadingEl) loadingEl.remove();
        appendMessage('ai', `<span style="color:var(--danger)">Error: ${e.message}</span>`);
    }
}

function appendMessage(role, content) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', role);
    msgDiv.id = 'msg-' + Date.now();

    if (role === 'user') {
        msgDiv.textContent = content;
    } else {
        msgDiv.innerHTML = content;
    }

    chatHistory.appendChild(msgDiv);
    chatHistory.scrollTop = chatHistory.scrollHeight;
    return msgDiv.id;
}

function parseMarkdown(text) {
    if (!text) return '';
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>')
        .replace(/\n\n/g, '<br><br>')
        .replace(/\n/g, '<br>');
}

// Toast Notification
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.textContent = message;
    toast.style.position = 'fixed';
    toast.style.bottom = '20px';
    toast.style.left = '50%';
    toast.style.transform = 'translateX(-50%)';
    toast.style.padding = '10px 20px';
    toast.style.borderRadius = '8px';
    toast.style.background = type === 'error' ? 'var(--danger)' : (type === 'success' ? 'var(--success)' : 'var(--card-bg)');
    toast.style.color = '#fff';
    toast.style.boxShadow = 'var(--shadow-hover)';
    toast.style.zIndex = '1000';
    toast.style.fontSize = '0.9rem';
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease';

    document.body.appendChild(toast);

    setTimeout(() => toast.style.opacity = '1', 10);

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}
