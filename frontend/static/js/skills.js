/* Skill Gap Analysis */
(function () {
  const form = document.getElementById("skillForm");
  if (!form) return;
  const out = document.getElementById("skillResults");

  RIQ.profile().then(function (u) {
    if (!u) return;
    if (u.skills && !form.skills.value) form.skills.value = u.skills;
    if (u.target_role) form.role.value = u.target_role;
  });

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    RIQ.busy(btn, true, "Analyzing...");
    out.innerHTML = RIQ.loading("Comparing your skills...");
    try {
      const d = await api.post("/api/skills/gap", { role: form.role.value, skills: form.skills.value });
      out.innerHTML =
        '<div class="card"><div class="score-head">' + RIQ.ring(d.readiness) + "<div><h3>" + RIQ.esc(d.role) + ' readiness</h3><p class="muted">' +
        d.matched.length + " of " + d.required.length + " core skills matched.</p></div></div></div>" +
        '<div class="grid grid-2" style="margin-top:18px"><div class="card"><h3>Skills you have</h3>' + (RIQ.chips(d.matched) || '<span class="muted">None matched yet</span>') +
        '</div><div class="card"><h3>Skills to learn</h3>' + (RIQ.chips(d.missing, "chip-miss") || '<span class="muted">No gaps found. Great work!</span>') + "</div></div>" +
        (d.extra.length ? '<div class="card" style="margin-top:18px"><h3>Additional skills</h3>' + RIQ.chips(d.extra) + "</div>" : "");
    } catch (err) {
      out.innerHTML = '<div class="card">' + RIQ.empty("Analysis failed", err.message) + "</div>";
    }
    RIQ.busy(btn, false);
  });
})();
