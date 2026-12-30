/* Interview Preparation and AI Mock Interview */
(function () {
  /* ---- Preparation ---- */
  const prepRole = document.getElementById("prepRole");
  if (prepRole) {
    const out = document.getElementById("prepResults");
    function list(items) {
      return items.length ? '<ul class="q-list">' + items.map(function (q) { return "<li>" + RIQ.esc(q) + "</li>"; }).join("") + "</ul>" : RIQ.empty("No questions", "");
    }
    async function load() {
      out.innerHTML = RIQ.loading("Loading questions...");
      try {
        const d = await api.get("/api/interview/questions?role=" + encodeURIComponent(prepRole.value));
        out.innerHTML = '<div class="grid grid-2"><div class="card"><h3>Common questions</h3>' + list(d.general) + "</div>" +
          '<div class="card"><h3>' + RIQ.esc(prepRole.value || "Role") + " questions</h3>" + list(d.technical) + "</div></div>" +
          '<div class="card" style="margin-top:18px"><h3>Tips</h3><ul class="tips">' + d.tips.map(function (t) { return "<li>" + RIQ.esc(t) + "</li>"; }).join("") + "</ul></div>";
      } catch (err) { out.innerHTML = '<div class="card">' + RIQ.empty("Could not load questions", err.message) + "</div>"; }
    }
    prepRole.addEventListener("change", load);
    RIQ.profile().then(function (u) { if (u && u.target_role) prepRole.value = u.target_role; load(); });
  }

  /* ---- Mock interview ---- */
  const setup = document.getElementById("mockSetup");
  if (setup) {
    const stage = document.getElementById("mockStage");
    const roleSel = document.getElementById("mockRole");
    let questions = [], idx = 0, transcript = [], role = "";

    RIQ.profile().then(function (u) { if (u && u.target_role) roleSel.value = u.target_role; });

    document.getElementById("startMock").addEventListener("click", async function (e) {
      role = roleSel.value;
      RIQ.busy(e.currentTarget, true, "Preparing...");
      try {
        const d = await api.get("/api/interview/questions?role=" + encodeURIComponent(role));
        questions = d.general.slice(0, 2).concat(d.technical.slice(0, 3));
        idx = 0; transcript = [];
        setup.hidden = true; show();
      } catch (err) { RIQ.toast(err.message, "error"); }
      RIQ.busy(e.currentTarget, false);
    });

    function show() {
      stage.innerHTML = '<div class="card"><p class="muted">Question ' + (idx + 1) + " of " + questions.length + "</p>" +
        '<div class="mock-question">' + RIQ.esc(questions[idx]) + "</div>" +
        '<div class="field"><label for="answer">Your answer</label><textarea class="textarea" id="answer" placeholder="Type your answer as you would say it in an interview..."></textarea></div>' +
        '<button class="btn" id="submitAnswer">Submit answer</button><div id="fb"></div></div>';
      document.getElementById("submitAnswer").addEventListener("click", submit);
    }

    async function submit(e) {
      const btn = e.currentTarget;
      const answer = document.getElementById("answer").value;
      RIQ.busy(btn, true, "Evaluating...");
      try {
        const r = await api.post("/api/interview/evaluate", { role: role, question: questions[idx], answer: answer });
        transcript.push({ question: questions[idx], answer: answer, score: r.score, feedback: r.feedback });
        document.getElementById("answer").disabled = true;
        btn.remove();
        const last = idx === questions.length - 1;
        document.getElementById("fb").innerHTML = '<div class="feedback"><div class="row">' + RIQ.ring(r.score, true) + '<div><strong>Feedback</strong><div>' + RIQ.esc(r.feedback) +
          '</div><div class="muted">' + (r.ai_used ? "Evaluated by AI" : "Basic rule-based evaluation (AI not configured)") + "</div></div></div></div>" +
          '<div style="margin-top:14px"><button class="btn" id="nextQ">' + (last ? "Finish interview" : "Next question") + "</button></div>";
        document.getElementById("nextQ").addEventListener("click", last ? finish : function () { idx++; show(); });
      } catch (err) { RIQ.toast(err.message, "error"); RIQ.busy(btn, false); }
    }

    async function finish(e) {
      RIQ.busy(e.currentTarget, true, "Saving...");
      try {
        const d = await api.post("/api/interview/finish", { role: role, transcript: transcript });
        stage.innerHTML = '<div class="card"><div class="score-head">' + RIQ.ring(d.session.score) + "<div><h3>Interview complete</h3><p class=\"muted\">Average score across " +
          transcript.length + ' answers. Practice again to improve.</p><button class="btn btn-ghost" onclick="location.reload()">Start another</button></div></div></div>';
      } catch (err) { RIQ.toast(err.message, "error"); RIQ.busy(e.currentTarget, false); }
    }
  }
})();
