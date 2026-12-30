/* Job Recommendations and Job Tracker */
(function () {
  /* ---- Recommendations ---- */
  const jobForm = document.getElementById("jobForm");

  if (jobForm) {
    const out = document.getElementById("jobResults");

    RIQ.profile().then(function (u) {
      if (!u) return;

      if (u.skills && !jobForm.skills.value) {
        jobForm.skills.value = u.skills;
      }

      if (u.target_role) {
        jobForm.role.value = u.target_role;
      }
    });

    function safeJobUrl(value) {
      try {
        const url = new URL(value);

        return url.protocol === "https:"
          ? url.href
          : "";
      } catch (e) {
        return "";
      }
    }

    function renderJobs(jobs, source) {
      if (!jobs || !jobs.length) {
        out.innerHTML =
          '<div class="card">' +
          RIQ.empty(
            "No jobs found",
            "Try adding more skills or choosing a different role."
          ) +
          "</div>";

        return;
      }

      const cards = jobs.map(function (j, i) {
        const companyUrl = safeJobUrl(
          j.company_application_url
        );

        const providerUrl = safeJobUrl(
          j.provider_url || j.url
        );

        const description = j.description
          ? RIQ.esc(
              j.description.replace(/\s+/g, " ").trim().slice(0, 350)
            )
          : "Job description not available.";

        const location = j.location || "Remote";
        const salary = j.salary || "Not specified";
        const level = j.level || "Not specified";

        return (
          '<div class="card job-card">' +

            '<div class="top">' +
              '<div>' +
                '<h3>' + RIQ.esc(j.title) + '</h3>' +
                '<span class="muted">' +
                  RIQ.esc(j.org) +
                  " &middot; " +
                  RIQ.esc(level) +
                '</span>' +
              '</div>' +

              RIQ.ring(j.match, true) +
            '</div>' +

            '<div class="job-details">' +
              '<p><strong>Location:</strong> ' +
                RIQ.esc(location) +
              '</p>' +

              '<p><strong>Salary:</strong> ' +
                RIQ.esc(salary) +
              '</p>' +

              (j.publication_date
                ? '<p><strong>Posted:</strong> ' +
                    RIQ.esc(String(j.publication_date || "").slice(0, 10)) +
                  '</p>'
                : '') +
            '</div>' +

            '<div class="job-description">' +
              '<p>' +
                description +
                (j.description && j.description.length > 350 ? "..." : "") +
              '</p>' +
            '</div>' +

            '<div class="job-skills">' +
              '<strong>Matched skills</strong>' +
              RIQ.chips(j.matched || []) +

              '<strong>Skills to improve</strong>' +
              RIQ.chips(j.missing || [], "chip-miss") +
            '</div>' +

            '<div class="job-actions">' +

              (companyUrl
                ? '<a class="btn btn-sm" href="' +
                    RIQ.esc(companyUrl) +
                    '" target="_blank" rel="noopener noreferrer">' +
                    'Apply on Company Website' +
                  '</a>'
                : '') +

              (providerUrl
                ? '<a class="btn btn-ghost btn-sm" href="' +
                    RIQ.esc(providerUrl) +
                    '" target="_blank" rel="noopener noreferrer">' +
                    'View Original Job' +
                  '</a>'
                : '') +

              '<button class="btn btn-ghost btn-sm" data-track="' +
                i +
                '">' +
                'Add to Tracker' +
              '</button>' +

            '</div>' +

          '</div>'
        );
      }).join("");

      out.innerHTML =
        '<div class="job-results-head">' +
          '<h3>Available Job Opportunities</h3>' +
          '<p class="muted">' +
            jobs.length +
            ' matching jobs found' +
          '</p>' +
        '</div>' +

        '<div class="grid grid-2">' +
          cards +
        '</div>' +

        (source
          ? '<p class="muted" style="margin-top:16px">' +
              RIQ.esc(
                source.attribution ||
                "Job listings provided by " + source.name
              ) +
            '</p>'
          : '');

      out._jobs = jobs;
    }

    jobForm.addEventListener("submit", async function (e) {
      e.preventDefault();

      const btn = jobForm.querySelector('button[type="submit"]');

      RIQ.busy(btn, true, "Finding Jobs...");

      out.innerHTML = RIQ.loading(
        "Searching available job opportunities..."
      );

      try {
        const d = await api.post(
          "/api/jobs/recommendations",
          {
            role: jobForm.role.value,
            skills: jobForm.skills.value
          }
        );

        renderJobs(d.jobs || [], d.source);

      } catch (err) {
        out.innerHTML =
          '<div class="card">' +
          RIQ.empty(
            "Could not load job recommendations",
            err.message
          ) +
          "</div>";
      }

      RIQ.busy(btn, false);
    });

    out.addEventListener("click", async function (e) {
      const button = e.target.closest("[data-track]");

      if (!button) return;

      const idx = Number(button.dataset.track);

      const j = out._jobs && out._jobs[idx];

      if (!j) return;

      const trackerLink =
        safeJobUrl(j.company_application_url) ||
        safeJobUrl(j.provider_url || j.url);

      try {
        await api.post("/api/tracker", {
          company: j.org,
          role: j.title,
          link: trackerLink,
          status: "Saved"
        });

        button.textContent = "Added";
        button.disabled = true;

        RIQ.toast("Job added to your tracker.");

      } catch (err) {
        RIQ.toast(err.message, "error");
      }
    });
  }

  /* ---- Job Tracker ---- */
  const board = document.getElementById("board");

  if (board) {
    const form = document.getElementById("trackerForm");

    let statuses = [];
    let apps = [];

    function render() {
      board.innerHTML = statuses.map(function (s) {
        const items = apps.filter(function (a) {
          return a.status === s;
        });

        return (
          '<div class="column">' +

            '<h4>' +
              RIQ.esc(s) +
              '<span class="badge">' +
                items.length +
              '</span>' +
            '</h4>' +

            items.map(function (a) {
              return (
                '<div class="app-card">' +

                  '<strong>' +
                    RIQ.esc(a.role) +
                  '</strong>' +

                  '<span class="muted">' +
                    RIQ.esc(a.company) +
                  '</span>' +

                  (a.link
                    ? '<div><a href="' +
                        RIQ.esc(a.link) +
                        '" target="_blank" rel="noopener noreferrer">' +
                        'View Application' +
                      '</a></div>'
                    : '') +

                  '<select class="select" data-move="' +
                    a.id +
                    '" aria-label="Move to status">' +

                    statuses.map(function (t) {
                      return (
                        '<option' +
                        (t === a.status ? ' selected' : '') +
                        '>' +
                        RIQ.esc(t) +
                        '</option>'
                      );
                    }).join("") +

                  '</select>' +

                  '<button class="btn btn-danger btn-sm" ' +
                    'style="margin-top:8px" ' +
                    'data-del="' +
                    a.id +
                    '">' +
                    'Delete' +
                  '</button>' +

                '</div>'
              );
            }).join("") +

          '</div>'
        );
      }).join("");

      document.getElementById("trackerEmpty").hidden =
        apps.length > 0;
    }

    async function load() {
      board.innerHTML = RIQ.loading(
        "Loading applications..."
      );

      try {
        const d = await api.get("/api/tracker");

        statuses = d.statuses;
        apps = d.applications;

        render();

      } catch (err) {
        board.innerHTML = RIQ.empty(
          "Could not load tracker",
          err.message
        );
      }
    }

    form.addEventListener("submit", async function (e) {
      e.preventDefault();

      const btn = form.querySelector('button[type="submit"]');

      RIQ.busy(btn, true, "Adding...");

      try {
        const d = await api.post("/api/tracker", {
          company: form.company.value,
          role: form.role.value,
          link: form.link.value,
          status: form.status.value
        });

        apps.unshift(d.application);

        render();
        form.reset();

        RIQ.toast("Application added.");

      } catch (err) {
        RIQ.toast(err.message, "error");
      }

      RIQ.busy(btn, false);
    });

    board.addEventListener("change", async function (e) {
      const id = e.target.dataset.move;

      if (!id) return;

      try {
        const d = await api.put(
          "/api/tracker/" + id,
          { status: e.target.value }
        );

        apps = apps.map(function (a) {
          return a.id === d.application.id
            ? d.application
            : a;
        });

        render();

      } catch (err) {
        RIQ.toast(err.message, "error");
        load();
      }
    });

    board.addEventListener("click", async function (e) {
      const id = e.target.dataset.del;

      if (!id || !confirm("Delete this application?")) return;

      try {
        await api.del("/api/tracker/" + id);

        apps = apps.filter(function (a) {
          return a.id !== Number(id);
        });

        render();

      } catch (err) {
        RIQ.toast(err.message, "error");
      }
    });

    load();
  }
})();