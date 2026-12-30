/* ResumeIQ Floating AI Assistant */

document.addEventListener("DOMContentLoaded", () => {
    const openButton = document.getElementById("aiFloatingButton");
    const overlay = document.getElementById("aiChatOverlay");
    const closeButton = document.getElementById("aiChatClose");
    const form = document.getElementById("aiChatForm");
    const input = document.getElementById("aiChatInput");
    const sendButton = document.getElementById("aiChatSend");
    const messages = document.getElementById("aiChatMessages");

    if (
        !openButton ||
        !overlay ||
        !closeButton ||
        !form ||
        !input ||
        !sendButton ||
        !messages
    ) {
        return;
    }

    let conversationHistory = [];
    let isSending = false;

    function openChat() {
        overlay.classList.add("active");
        input.focus();
    }

    function closeChat() {
        overlay.classList.remove("active");
    }

    function addMessage(text, type) {
        const message = document.createElement("div");

        message.className = `ai-chat-message ${type}`;
        message.textContent = text;

        messages.appendChild(message);
        messages.scrollTop = messages.scrollHeight;

        return message;
    }

    function setLoading(loading) {
        isSending = loading;
        sendButton.disabled = loading;
        input.disabled = loading;
        sendButton.textContent = loading ? "..." : "➤";
    }

    async function sendMessage(messageText) {
        const message = messageText.trim();

        if (!message || isSending) {
            return;
        }

        addMessage(message, "user");

        input.value = "";
        setLoading(true);

        const loadingMessage = addMessage(
            "ResumeIQ AI is thinking...",
            "bot"
        );

        loadingMessage.classList.add("ai-chat-loading");

        try {
            if (!window.api || typeof window.api.post !== "function") {
                throw new Error("API connection is not available.");
            }

            const response = await window.api.post(
                "/api/assistant/chat",
                {
                    message: message,
                    history: conversationHistory
                }
            );

            const reply = response.reply;

            if (!reply) {
                throw new Error(
                    response.error || "The AI did not return a response."
                );
            }

            loadingMessage.remove();

            addMessage(reply, "bot");

            conversationHistory.push(
                {
                    role: "user",
                    text: message
                },
                {
                    role: "model",
                    text: reply
                }
            );

            if (conversationHistory.length > 20) {
                conversationHistory =
                    conversationHistory.slice(-20);
            }

        } catch (error) {
            loadingMessage.remove();

            addMessage(
                error.message || "Unable to connect to ResumeIQ AI. Please try again.",
                "bot"
            );

            console.error("ResumeIQ chatbot error:", error);

        } finally {
            setLoading(false);
            input.focus();
        }
    }

    openButton.addEventListener("click", openChat);

    closeButton.addEventListener("click", closeChat);

    overlay.addEventListener("click", (event) => {
        if (event.target === overlay) {
            closeChat();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (
            event.key === "Escape" &&
            overlay.classList.contains("active")
        ) {
            closeChat();
        }
    });

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        sendMessage(input.value);
    });

    document.querySelectorAll("[data-ai-prompt]").forEach((button) => {
        button.addEventListener("click", () => {
            const prompt = button.dataset.aiPrompt;

            if (prompt) {
                sendMessage(prompt);
            }
        });
    });
});