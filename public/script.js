const chatFeed = document.getElementById("chat-feed");
const chatContainer = document.getElementById("chat-container");
const welcomeScreen = document.getElementById("welcome-screen");
const chatForm = document.getElementById("chat-form");
const messageInput = document.getElementById("message-input");
const sendButton = document.getElementById("send-btn");
const newChatButton = document.getElementById("new-chat");

let sessionId = createSessionId();
let isSending = false;

function createSessionId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return "session-" + Date.now() + "-" + Math.random().toString(36).slice(2, 10);
}

function formatTime(date = new Date()) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function scrollToBottom() {
  chatFeed.scrollTop = chatFeed.scrollHeight;
}

function autoResizeInput() {
  messageInput.style.height = "auto";
  messageInput.style.height = Math.min(messageInput.scrollHeight, 150) + "px";
  updateSendState();
}

function updateSendState() {
  sendButton.disabled = isSending || messageInput.value.trim().length === 0;
}

/* Safe Rich Text Rendering */
function appendInlineFormatted(parent, text) {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      const strong = document.createElement("strong");
      strong.textContent = token.slice(2, -2);
      parent.appendChild(strong);
    } else if (token.startsWith("`") && token.endsWith("`")) {
      const code = document.createElement("code");
      code.textContent = token.slice(1, -1);
      parent.appendChild(code);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parent.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

function renderFormattedText(container, text) {
  container.textContent = "";
  const lines = text.split("\n");
  let listEl = null;
  let listType = null;
  let paragraphLines = [];

  function flushParagraph() {
    if (paragraphLines.length === 0) return;
    const p = document.createElement("p");
    paragraphLines.forEach((line, idx) => {
      if (idx > 0) p.appendChild(document.createElement("br"));
      appendInlineFormatted(p, line);
    });
    container.appendChild(p);
    paragraphLines = [];
  }

  function flushList() {
    if (!listEl) return;
    container.appendChild(listEl);
    listEl = null;
    listType = null;
  }

  lines.forEach((line) => {
    const bulletMatch = line.match(/^\s*[-*]\s+(.+)$/);
    const orderedMatch = line.match(/^\s*\d+\.\s+(.+)$/);

    if (bulletMatch) {
      flushParagraph();
      if (listType !== "ul") {
        flushList();
        listEl = document.createElement("ul");
        listType = "ul";
      }
      const li = document.createElement("li");
      appendInlineFormatted(li, bulletMatch[1]);
      listEl.appendChild(li);
    } else if (orderedMatch) {
      flushParagraph();
      if (listType !== "ol") {
        flushList();
        listEl = document.createElement("ol");
        listType = "ol";
      }
      const li = document.createElement("li");
      appendInlineFormatted(li, orderedMatch[1]);
      listEl.appendChild(li);
    } else if (line.trim() === "") {
      flushParagraph();
      flushList();
    } else {
      flushList();
      paragraphLines.push(line);
    }
  });

  flushParagraph();
  flushList();
}

function createCopyButton(getText) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "copy-btn";
  btn.setAttribute("aria-label", "Copy response");
  btn.innerHTML =
    '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>' +
    '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>' +
    "</svg><span>Copy</span>";

  btn.addEventListener("click", async () => {
    const text = getText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      const label = btn.querySelector("span");
      label.textContent = "Copied";
      setTimeout(() => {
        label.textContent = "Copy";
      }, 1600);
    } catch {
      // Ignore clipboard failures
    }
  });

  return btn;
}

function createLoadingElement() {
  const wrapper = document.createElement("div");
  wrapper.className = "bot-loading";
  wrapper.setAttribute("role", "status");
  wrapper.setAttribute("aria-label", "Assistant is thinking");

  const header = document.createElement("div");
  header.className = "loading-header";

  const spinner = document.createElement("span");
  spinner.className = "spinner";
  spinner.setAttribute("aria-hidden", "true");

  const label = document.createElement("span");
  label.textContent = "Thinking...";

  header.appendChild(spinner);
  header.appendChild(label);

  const bars = document.createElement("div");
  bars.className = "loading-bars";
  bars.setAttribute("aria-hidden", "true");

  const bar1 = document.createElement("div");
  bar1.className = "loading-bar";
  const bar2 = document.createElement("div");
  bar2.className = "loading-bar short";

  bars.appendChild(bar1);
  bars.appendChild(bar2);

  wrapper.appendChild(header);
  wrapper.appendChild(bars);
  return wrapper;
}

function appendMessage(who, text, options = {}) {
  const { isLoading = false } = options;
  welcomeScreen.hidden = true;

  const row = document.createElement("div");
  row.className = `message-row ${who}`;

  const box = document.createElement("div");
  box.className = "message-box";

  const content = document.createElement("div");
  content.className = "message-content";

  if (isLoading) {
    box.appendChild(createLoadingElement());
  } else {
    renderFormattedText(content, text);
    box.appendChild(content);
  }

  const meta = document.createElement("div");
  meta.className = "message-meta";

  const timeEl = document.createElement("span");
  timeEl.textContent = formatTime();
  meta.appendChild(timeEl);

  let currentText = text || "";
  if (who === "bot") {
    const copyBtn = createCopyButton(() => currentText);
    if (isLoading) copyBtn.hidden = true;
    meta.appendChild(copyBtn);

    row._setReply = (replyText, isError = false) => {
      currentText = replyText;
      box.textContent = "";
      box.classList.toggle("is-error", isError);
      renderFormattedText(content, replyText);
      box.appendChild(content);
      copyBtn.hidden = isError || !replyText;
      timeEl.textContent = formatTime();
      scrollToBottom();
    };
  }

  row.appendChild(box);
  row.appendChild(meta);
  chatContainer.appendChild(row);
  scrollToBottom();
  return row;
}

async function sendMessage(rawText) {
  const message = (rawText ?? messageInput.value).trim();
  if (!message || isSending) return;

  isSending = true;
  messageInput.value = "";
  autoResizeInput();

  appendMessage("user", message);
  const botRow = appendMessage("bot", "", { isLoading: true });

  try {
    const response = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, session_id: sessionId }),
    });

    if (!response.ok) {
      throw new Error(`Server responded with status ${response.status}`);
    }

    const data = await response.json();
    const answer = typeof data.answer === "string" && data.answer.trim()
      ? data.answer.trim()
      : "I received an empty response. Please try asking again.";
    botRow._setReply(answer, false);
  } catch (err) {
    botRow._setReply(`Unable to reach the assistant (${err.message}). Please try again.`, true);
  } finally {
    isSending = false;
    updateSendState();
    messageInput.focus();
  }
}

function startNewChat() {
  if (isSending) return;
  sessionId = createSessionId();
  chatContainer.querySelectorAll(".message-row").forEach((el) => el.remove());
  welcomeScreen.hidden = false;
  messageInput.value = "";
  autoResizeInput();
  messageInput.focus();
}

/* Events */
chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  sendMessage();
});

messageInput.addEventListener("input", autoResizeInput);

messageInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

newChatButton.addEventListener("click", startNewChat);

document.querySelectorAll(".suggestion-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const prompt = btn.getAttribute("data-prompt");
    if (prompt) sendMessage(prompt);
  });
});

updateSendState();
messageInput.focus();
