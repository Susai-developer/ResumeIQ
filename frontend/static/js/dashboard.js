/* Dashboard stats */
(function () {
  const root = document.getElementById("dashStats");
  if (!root) return;
  const STATUSES = ["Saved", "Applied", "Interview", "Offer", "Rejected"];

  function stat(label, value, sub) {
    return '<div class="card stat"><span class="label">' + RIQ.esc(label) + '</span><span class="value">' +
      RIQ.esc(value) + '</span><span class="sub">' + RIQ.esc(sub) + "</span></div>";
  }

  async function load() {
    try {
      const d = await api.get("/api/dashboard/stats");
      root.innerHTML =
        stat("Resumes", d.resumes, d.resumes ? "Saved or uploaded" : "None yet") +
        stat("Average ATS score", d.avg_score == null ? "-" : d.avg_score, d.avg_score == null ? "Analyze a resume" : "Out of 100") +
        stat("Applications", d.applications, "In your tracker") +
        stat("Mock interviews", d.interviews, d.best_interview == null ? "None yet" : "Best score " + d.best_interview);

      const list = document.getElementById("recentResumes");
      list.innerHTML = d.recent_resumes.length
        ? d.recent_resumes.map(function (r) {
            return "<li><div><strong>" + RIQ.esc(r.title) + '</strong><div class="muted">' + RIQ.esc(r.source) + " &middot; " +
              RIQ.esc(RIQ.fmtDate(r.updated_at)) + "</div></div>" +
              (r.ats_score != null ? RIQ.ring(r.ats_score, true) : '<span class="badge">Not analyzed</span>') + "</li>";
          }).join("")
        : "<li>" + RIQ.empty("No resumes yet", "Create one in the Resume Builder or upload one to analyze.") + "</li>";

      const total = d.applications || 0;
      document.getElementById("statusBars").innerHTML = total
        ? STATUSES.map(function (s) {
            const n = d.by_status[s] || 0;
            return '<div class="bar-row"><span>' + s + '</span><div class="bar"><span style="width:' + Math.round(100 * n / total) +
              '%"></span></div><span>' + n + "</span></div>";
          }).join("")
        : RIQ.empty("No applications tracked", "Add jobs in the Job Tracker to see progress here.");
    } catch (err) {
      root.innerHTML = '<div class="card">' + RIQ.empty("Could not load your dashboard", err.message) + "</div>";
    }
  }
  load();
})();
