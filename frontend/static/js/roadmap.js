/* Learning Roadmap */
(function () {
  const form = document.getElementById("roadmapForm");
  if (!form) return;
  const out = document.getElementById("roadmapResults");

  RIQ.profile().then(function (u) {
    if (!u) return;
    if (u.skills && !form.skills.value) form.skills.value = u.skills;
    if (u.target_role) form.role.value = u.target_role;
  });

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    RIQ.busy(btn, true, "Building...");
    out.innerHTML = RIQ.loading("Building your roadmap...");
    try {
      const d = await api.post("/api/roadmap", { role: form.role.value, skills: form.skills.value });
      out.innerHTML = d.phases.length
        ? '<div class="card"><h3>Your path to ' + RIQ.esc(d.role) + ' <span class="badge">' + d.phases.reduce(function (n, p) { return n + p.weeks; }, 0) + ' weeks est.</span></h3><ol class="timeline">' +
          d.phases.map(function (p) {
            return "<li><h4>" + RIQ.esc(p.title) + ' <span class="muted">(' + p.weeks + ' weeks)</span></h4><ul class="tips">' +
              p.tasks.map(function (t) { return "<li>" + RIQ.esc(t) + "</li>"; }).join("") + "</ul></li>";
          }).join("") + "</ol></div>"
        : '<div class="card">' + RIQ.empty("No gaps to close", "You already have every core skill for this role. Focus on projects and interviews.") + "</div>";
    } catch (err) {
      out.innerHTML = '<div class="card">' + RIQ.empty("Could not build roadmap", err.message) + "</div>";
    }
    RIQ.busy(btn, false);
  });
})();
