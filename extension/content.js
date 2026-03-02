// content.js – NAVIX Extension
// Handles the Floating UI, Smart Help Popup, and Navigation Overlay.

let floatingUI = null;
let smartPopup = null;
let helpTriggered = false;
let navixActive = false;
let popupEnabled = true;

// Smart help tracking variables
let idleSeconds = 0;
let recentClicks = 0;
let recentScrolls = 0;
let lastScrollPos = 0;
let scrollDirection = 1;
let typingTimeout = null;

// Initialize Preferences
chrome.storage.local.get(['floating_enabled', 'popupEnabled', 'highlight_buttons_enabled', 'guide_mode_enabled'], (result) => {
    if (result.floating_enabled) {
        createFloatingUI();
    }
    popupEnabled = result.popupEnabled !== false;

    if (result.highlight_buttons_enabled !== false) {
        highlightImportantButtons();
    }
    window.navigationModeStepsEnabled = result.navigation_mode_enabled !== false;
});

// Listen for messages
chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === "NAVIX_OPENED") {
        navixActive = true;
        removeSmartPopup();
    }
    if (msg.action === "NAVIX_CLOSED") {
        navixActive = false;
    }
    if (msg.action === "SHOW_NAVIGATION_STEPS") {
        if (msg.steps && msg.steps.length > 0) {
            createNavigationOverlay(msg.steps, msg.goal);
        }
    }
    if (msg.type === "START_NAVIGATION_EXECUTION") {
        startNavigation();
    }
});

chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local') {
        if (changes.floating_enabled) {
            if (changes.floating_enabled.newValue) {
                createFloatingUI();
            } else {
                removeFloatingUI();
            }
        }
        if (changes.popupEnabled) {
            popupEnabled = changes.popupEnabled.newValue;
            if (!popupEnabled) removeSmartPopup();
        }
    }
});

// --- Floating UI ---

function createFloatingUI() {
    if (floatingUI) return;
    floatingUI = document.createElement('div');
    floatingUI.id = 'navix-floating-ui';
    floatingUI.innerHTML = `
        <div style="
            position: fixed;
            bottom: 20px;
            right: 20px;
            z-index: 999999;
            width: 50px;
            height: 50px;
            background: linear-gradient(135deg, #4F8CFF 0%, #8A5CFF 100%);
            border-radius: 50%;
            box-shadow: 0 4px 15px rgba(0,0,0,0.3);
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: transform 0.2s;
        ">
            <img src="${chrome.runtime.getURL('icons/icon48.png')}" style="width: 30px; height: 30px; filter: brightness(0) invert(1);">
        </div>
    `;
    const btn = floatingUI.firstElementChild;
    btn.onmouseenter = () => btn.style.transform = 'scale(1.1)';
    btn.onmouseleave = () => btn.style.transform = 'scale(1.0)';
    btn.onclick = () => {
        chrome.runtime.sendMessage({ action: "OPEN_EXTENSION_POPUP" });
    };
    document.body.appendChild(floatingUI);
}

function removeFloatingUI() {
    if (floatingUI) {
        floatingUI.remove();
        floatingUI = null;
    }
}

// --- Smart Help Logic ---

let smartHelpDismissed = false;
let smartHelpCooldownActive = false;
let autoDismissTimeout = null;

setInterval(() => {
    if (helpTriggered || smartHelpDismissed || smartHelpCooldownActive || navixActive) return;

    idleSeconds++;
    if (idleSeconds > 10) {
        showHelpPopup("Seem a bit quiet. Need navigation help?");
    }

    if (recentClicks > 0) recentClicks--;
    if (recentScrolls > 0) recentScrolls = Math.max(0, recentScrolls - 1);

}, 1000);

// Event Listeners
const resetIdle = () => { idleSeconds = 0; };

document.addEventListener('mousemove', resetIdle);
document.addEventListener('keydown', () => {
    resetIdle();
});

document.addEventListener('click', () => {
    resetIdle();
    recentClicks++;
    if (recentClicks > 6 && !helpTriggered && !smartHelpDismissed && !smartHelpCooldownActive && !navixActive) {
        showHelpPopup("Lots of clicking! Can I help you find something?");
    }
});

document.addEventListener('scroll', () => {
    resetIdle();
    const currentScroll = window.scrollY;
    const newDir = currentScroll > lastScrollPos ? 1 : -1;
    if (newDir !== scrollDirection) {
        recentScrolls += 2;
        scrollDirection = newDir;
    }
    lastScrollPos = currentScroll;

    if (recentScrolls > 8 && !helpTriggered && !smartHelpDismissed && !smartHelpCooldownActive && !navixActive) {
        showHelpPopup("Lost in the scroll? I can guide you.");
    }
});

document.addEventListener('input', (e) => {
    resetIdle();
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        clearTimeout(typingTimeout);
        typingTimeout = setTimeout(() => {
            if (!helpTriggered && !smartHelpDismissed && !smartHelpCooldownActive && !navixActive) {
                if (document.activeElement === e.target) {
                    showHelpPopup("Writing something? I can help draft or fill this.");
                }
            }
        }, 4000);
    }
});

document.addEventListener('submit', () => {
    clearTimeout(typingTimeout);
});

// --- Smart Popup UI ---

function showHelpPopup(message) {
    if (helpTriggered || smartHelpDismissed) return;
    if (!popupEnabled) return;
    if (navixActive) return;

    removeSmartPopup();
    helpTriggered = true;

    if (autoDismissTimeout) clearTimeout(autoDismissTimeout);

    smartPopup = document.createElement('div');
    smartPopup.id = 'navix_smartPopup';
    smartPopup.style.cssText = "position: fixed; bottom: 80px; right: 20px; z-index: 2147483647; pointer-events: auto; animation: navixSlideIn 0.3s ease-out;";

    const displayMessage = "Need help finding something?";

    smartPopup.innerHTML = `
        <div style="
            background: #121826;
            color: #E6EAF2;
            padding: 16px;
            border-radius: 12px;
            box-shadow: 0 10px 25px rgba(0,0,0,0.4);
            font-family: 'Inter', sans-serif;
            width: 250px;
            border: 1px solid #1F2937;
        ">
            <style>
                @keyframes navixSlideIn {
                    from { opacity: 0; transform: translateY(20px); }
                    to { opacity: 1; transform: translateY(0); }
                }
            </style>
            <div style="font-size: 14px; margin-bottom: 12px; line-height: 1.4;">
                ${displayMessage}
            </div>
            <div style="display: flex; gap: 8px;">
                <button id="navix_startGuide" style="
                    flex: 1;
                    background: linear-gradient(135deg, #4F8CFF, #8A5CFF);
                    border: none;
                    color: white;
                    padding: 8px 12px;
                    border-radius: 6px;
                    font-size: 12px;
                    cursor: pointer;
                    font-weight: 500;
                ">Start Navigation Mode</button>
                <button id="navix_closePopup" style="
                    background: transparent;
                    border: 1px solid #1F2937;
                    color: #8B93A7;
                    padding: 8px 12px;
                    border-radius: 6px;
                    font-size: 12px;
                    cursor: pointer;
                ">Dismiss</button>
            </div>
        </div>
    `;

    document.body.appendChild(smartPopup);
    attachSmartPopupEvents();

    autoDismissTimeout = setTimeout(() => {
        removeSmartPopup();
        triggerCooldown();
    }, 8000);
}

function triggerCooldown() {
    helpTriggered = false;
    smartHelpCooldownActive = true;
    setTimeout(() => {
        smartHelpCooldownActive = false;
    }, 45000);
}

function attachSmartPopupEvents() {
    setTimeout(() => {
        const startBtn = document.getElementById("navix_startGuide");
        const closeBtn = document.getElementById("navix_closePopup");

        if (startBtn) {
            startBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (autoDismissTimeout) clearTimeout(autoDismissTimeout);
                removeSmartPopup();
                smartHelpDismissed = true;
                chrome.runtime.sendMessage({ action: "OPEN_EXTENSION_POPUP" });
            });
        }

        if (closeBtn) {
            closeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (autoDismissTimeout) clearTimeout(autoDismissTimeout);
                removeSmartPopup();
                smartHelpDismissed = true;
            });
        }
    }, 50);
}

function removeSmartPopup() {
    const existing = document.getElementById("navix_smartPopup");
    if (existing) {
        existing.remove();
    }
    if (smartPopup) {
        smartPopup.remove();
        smartPopup = null;
    }
}

// --- Highlight Important Buttons ---

function highlightImportantButtons() {
    const keywords = ["login", "sign", "submit", "next", "upload", "deploy", "create", "start", "register", "pay"];
    const elements = document.querySelectorAll('button, a, input[type="submit"], input[type="button"]');

    elements.forEach(el => {
        let text = (el.innerText || el.value || "").toLowerCase();
        if (keywords.some(k => text.includes(k))) {
            if (el.dataset.navixHighlighted) return;

            el.style.outline = "2px solid #4F8CFF";
            el.style.boxShadow = "0 0 10px rgba(79, 140, 255, 0.4)";
            el.style.borderRadius = "6px";
            el.style.transition = "all 0.3s ease";
            el.dataset.navixHighlighted = "true";
        }
    });
}

// --- Navigation Mode Overlay ---

let navigationState = {
    steps: [],
    currentIndex: -1,
    activeTarget: null,
    isNavigationActive: false
};

let navigationUI = null;
let injectedStyles = null;

function ensureStyles() {
    if (!injectedStyles) {
        injectedStyles = document.createElement('style');
        injectedStyles.innerHTML = `
            .navix-nav-highlight {
                position: absolute;
                border-radius: 8px;
                pointer-events: none;
                z-index: 2147483640;
                transition: all 0.3s ease;
                border: 3px solid #4F8CFF;
                box-shadow: 0 0 10px rgba(79, 140, 255, 0.5);
                background: rgba(79, 140, 255, 0.1);
            }
        `;
        document.head.appendChild(injectedStyles);
    }
}

function createNavigationOverlay(intents, goal = "") {
    exitNavigation();
    ensureStyles();

    const selectors = 'a, button, input:not([type="hidden"]), select, [role="button"], [role="link"], [role="menuitem"]';
    const allElements = Array.from(document.querySelectorAll(selectors));

    let matchedSteps = [];
    let usedElements = new Set();

    intents.forEach((intent) => {
        const searchTerms = intent.toLowerCase().split(/\W+/).filter(w => w.length > 2);
        if (searchTerms.length === 0) return;

        let bestMatch = null;
        let highestScore = 0;

        for (let el of allElements) {
            if (usedElements.has(el)) continue;

            const rect = el.getBoundingClientRect();
            const style = window.getComputedStyle(el);
            if (rect.width === 0 || rect.height === 0 || rect.top < 0 || style.opacity === '0' || style.visibility === 'hidden' || style.display === 'none') {
                continue;
            }

            const text = (el.innerText || el.value || el.name || el.id || el.placeholder || el.getAttribute('aria-label') || el.title || "").toLowerCase();
            if (!text) continue;

            let score = 0;
            searchTerms.forEach(term => {
                if (text.includes(term)) score += 2;
                else if (text.split(/\W+/).some(t => t.includes(term))) score += 1;
            });

            if (text === intent.toLowerCase()) score += 5;

            if (score > 0) {
                if (rect.top < 200) score += 0.5;
                if (rect.left > window.innerWidth / 2) score += 0.5;
            }

            if (score > highestScore) {
                highestScore = score;
                bestMatch = el;
            }
        }

        if (bestMatch && highestScore >= 1) {
            matchedSteps.push({
                element: bestMatch,
                intent: intent
            });
            usedElements.add(bestMatch);
        }
    });

    if (matchedSteps.length > 0) {
        navigationState.steps = matchedSteps;
        navigationState.currentIndex = -1;
        navigationState.activeElement = null;
        navigationState.isNavigationEnabled = window.navigationModeStepsEnabled || true;
        navigationState.isNavigating = false;
    }
}

function startNavigation() {
    if (navigationState.steps.length === 0) return;

    navigationState.isNavigating = true;
    navigationState.currentIndex = 0;
    createNavigationUI();
    renderActiveNavigationStep();
    updateNavigationUI();
}

let activeClickListener = null;

function removeNavigationHighlight() {
    if (navigationState.activeTarget) {
        navigationState.activeTarget.remove();
        navigationState.activeTarget = null;
    }
    if (navigationState.activeElement && activeClickListener) {
        navigationState.activeElement.removeEventListener('click', activeClickListener, true);
        activeClickListener = null;
    }
    navigationState.activeElement = null;
}

function renderActiveNavigationStep() {
    removeNavigationHighlight();

    const step = navigationState.steps[navigationState.currentIndex];
    if (!step || !step.element) return;

    navigationState.activeElement = step.element;

    const overlay = createHighlightBox(step.element);
    document.body.appendChild(overlay);
    navigationState.activeTarget = overlay;

    activeClickListener = () => {
        setTimeout(() => {
            nextNavigationStep();
        }, 100);
    };
    navigationState.activeElement.addEventListener('click', activeClickListener, true);
}

function createHighlightBox(el) {
    const rect = el.getBoundingClientRect();
    const highlight = document.createElement('div');
    highlight.className = 'navix-nav-highlight';

    const padding = 6;
    highlight.style.left = (rect.left + window.scrollX - padding) + 'px';
    highlight.style.top = (rect.top + window.scrollY - padding) + 'px';
    highlight.style.width = (rect.width + padding * 2) + 'px';
    highlight.style.height = (rect.height + padding * 2) + 'px';

    const computedStyle = window.getComputedStyle(el);
    highlight.style.borderRadius = computedStyle.borderRadius === '0px' ? '8px' : computedStyle.borderRadius;

    const y = highlight.getBoundingClientRect().top + window.scrollY - (window.innerHeight / 2);
    window.scrollTo({ top: y, behavior: 'smooth' });

    return highlight;
}

function nextNavigationStep() {
    if (!navigationState.isNavigating) return;
    if (navigationState.currentIndex >= navigationState.steps.length - 1) return;

    navigationState.currentIndex++;
    renderActiveNavigationStep();
    updateNavigationUI();
}

function prevNavigationStep() {
    if (!navigationState.isNavigating) return;
    if (navigationState.currentIndex <= 0) return;

    navigationState.currentIndex--;
    renderActiveNavigationStep();
    updateNavigationUI();
}

function exitNavigation() {
    removeNavigationHighlight();

    navigationState = {
        steps: [],
        currentIndex: -1,
        activeElement: null,
        isNavigationEnabled: false,
        isNavigating: false
    };

    removeNavUI();
}

function removeNavUI() {
    if (navigationUI) {
        navigationUI.remove();
        navigationUI = null;
    }
}

function createNavigationUI() {
    if (navigationUI) navigationUI.remove();

    navigationUI = document.createElement('div');
    navigationUI.id = 'navix-navigation-ui';
    navigationUI.style.cssText = `
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: #121826;
        color: #E6EAF2;
        padding: 12px 20px;
        border-radius: 30px;
        display: flex;
        align-items: center;
        gap: 15px;
        z-index: 2147483647;
        box-shadow: 0 10px 25px rgba(0,0,0,0.5);
        font-family: 'Inter', sans-serif;
        border: 1px solid #1F2937;
    `;

    updateNavigationUI();
    document.body.appendChild(navigationUI);
}

function updateNavigationUI() {
    if (!navigationUI) return;

    if (!navigationState.isNavigating) {
        navigationUI.style.display = 'none';
        return;
    }

    navigationUI.style.display = 'flex';

    const count = navigationState.steps.length;
    const currentIndex = navigationState.currentIndex;
    const currentIntent = navigationState.steps[currentIndex]?.intent || "";

    const isFirst = currentIndex === 0;
    const isLast = currentIndex === count - 1;

    navigationUI.innerHTML = `
        <div style="display: flex; flex-direction: column; align-items: flex-start;">
            <div style="font-size: 14px; font-weight: 600;">Step ${currentIndex + 1} of ${count}</div>
            <div style="font-size: 12px; color: #8B93A7; max-width: 250px; text-overflow: ellipsis; white-space: nowrap; overflow: hidden;">Click: '${currentIntent}'</div>
        </div>
        <div style="display: flex; gap: 8px;">
            <button id="navix-nav-prev" style="
                background: ${isFirst ? 'transparent' : '#1F2937'};
                color: ${isFirst ? '#4B5563' : '#E6EAF2'};
                border: ${isFirst ? '1px solid #1F2937' : 'none'}; padding: 8px 14px; border-radius: 15px; cursor: ${isFirst ? 'default' : 'pointer'}; font-weight: 500; font-size: 13px;
            " ${isFirst ? 'disabled' : ''}>Prev</button>
            <button id="navix-nav-next" style="
                background: ${isLast ? 'transparent' : 'linear-gradient(135deg, #4F8CFF, #8A5CFF)'};
                color: ${isLast ? '#4B5563' : 'white'};
                border: ${isLast ? '1px solid #1F2937' : 'none'}; padding: 8px 14px; border-radius: 15px; cursor: ${isLast ? 'default' : 'pointer'}; font-weight: 500; font-size: 13px;
            " ${isLast ? 'disabled' : ''}>Next</button>
            <button id="navix-nav-exit" style="
                background: transparent;
                color: #EF4444;
                border: 1px solid #EF4444; padding: 8px 14px; border-radius: 15px; cursor: pointer; font-weight: 500; font-size: 13px;
                margin-left: 8px; transition: all 0.2s;
            " onmouseover="this.style.background='#EF4444'; this.style.color='white'" onmouseout="this.style.background='transparent'; this.style.color='#EF4444'">Exit</button>
        </div>
    `;

    const prevBtn = navigationUI.querySelector('#navix-nav-prev');
    const nextBtn = navigationUI.querySelector('#navix-nav-next');
    const exitBtn = navigationUI.querySelector('#navix-nav-exit');

    if (prevBtn) prevBtn.addEventListener('click', prevNavigationStep);
    if (nextBtn) nextBtn.addEventListener('click', nextNavigationStep);
    if (exitBtn) exitBtn.addEventListener('click', exitNavigation);
}
