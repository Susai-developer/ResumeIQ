/* AI Career Assistant chat */
(function () {
  const form = document.getElementById("chatForm");
  if (!form) return;
  const log = document.getElementById("chatLog");
  const input = document.getElementById("chatInput");
  const history = [];

  function add(role, text) {
    const div = document.createElement("div");
    div.className = "msg " + (role === "user" ? "user" : "bot");
    div.textContent = text;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    return div;
  }

  add("bot", "Hi! I can help with your resume, job search, skills and interview prep. What would you like to work on?");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const message = input.value.trim();
    if (!message) return;
    input.value = "";
    add("user", message);
    const pending = add("bot", "Thinking...");
    const btn = form.querySelector("button");
    btn.disabled = true;
    try {
      const d = await api.post("/api/assistant/chat", { message: message, history: history });
      pending.textContent = d.reply;
      history.push({ role: "user", text: message }, { role: "model", text: d.reply });
    } catch (err) {
      pending.textContent = err.message;
    }
    btn.disabled = false;
    log.scrollTop = log.scrollHeight;
    input.focus();
  });

  document.querySelectorAll("[data-prompt]").forEach(function (b) {
    b.addEventListener("click", function () { input.value = b.dataset.prompt; form.requestSubmit(); });
  });
})();
