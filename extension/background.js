// background.js – NAVIX Extension
// Handles Gemini API calls to avoid CORS issues and manage state.

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "generateContent") {
        handleGeminiRequest(request.prompt, request.apiKey, request.history, request.image)
            .then(response => sendResponse({ success: true, data: response }))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true;
    }

    if (request.action === "START_GUIDE_MODE" || request.action === "OPEN_EXTENSION_POPUP") {
        try {
            chrome.action.openPopup();
        } catch (e) {
            // Could not open popup automatically – requires user gesture
        }
    }

    if (request.type === "START_NAVIGATION") {
        chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
            if (tabs[0]?.id) {
                chrome.tabs.sendMessage(tabs[0].id, {
                    type: "START_NAVIGATION_EXECUTION"
                });
            }
        });
    }
});

async function handleGeminiRequest(prompt, apiKey, history = [], image = null) {
    if (!apiKey) {
        throw new Error("API Key is missing.");
    }

    const result = await chrome.storage.local.get(['model']);
    let model = result.model || 'gemini-3-flash-preview';

    const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    let userParts = [];
    userParts.push({ text: prompt });

    if (image && typeof image === 'string' && image.length > 0) {
        userParts.push({
            inlineData: {
                data: image,
                mimeType: "image/jpeg"
            }
        });
    }

    let contents = [...history];
    contents.push({ role: "user", parts: userParts });

    const payload = {
        contents: contents,
        generationConfig: {}
    };

    const MAX_RETRIES = 3;
    let attempt = 0;

    while (attempt <= MAX_RETRIES) {
        try {
            const response = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            if (response.status === 429) {
                attempt++;
                if (attempt > MAX_RETRIES) {
                    throw new Error("Rate limit exceeded. Please try again later.");
                }
                const delay = Math.pow(2, attempt - 1) * 1000;
                await new Promise(resolve => setTimeout(resolve, delay));
                continue;
            }

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error?.message || `API Error: ${response.status}`);
            }

            const data = await response.json();
            const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text;

            if (!generatedText) {
                throw new Error("No content generated.");
            }

            return generatedText;

        } catch (error) {
            if (error.message.includes("Rate limit")) throw error;
            if (attempt === MAX_RETRIES) throw error;
            throw error;
        }
    }
}
