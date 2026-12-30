/* Profile and Settings */
(function () {
  const pf = document.getElementById("profileForm");
  if (pf) {
    RIQ.profile().then(function (u) {
      if (!u) return;
      pf.full_name.value = u.full_name; pf.email.value = u.email; pf.phone.value = u.phone;
      pf.location.value = u.location; pf.target_role.value = u.target_role; pf.skills.value = u.skills;
    });
    pf.addEventListener("submit", async function (e) {
      e.preventDefault();
      const btn = pf.querySelector("button[type=submit]");
      RIQ.busy(btn, true, "Saving...");
      try {
        await api.put("/api/profile", {
          full_name: pf.full_name.value, phone: pf.phone.value, location: pf.location.value,
          target_role: pf.target_role.value, skills: pf.skills.value
        });
        RIQ.toast("Profile updated.");
      } catch (err) { RIQ.toast(err.message, "error"); }
      RIQ.busy(btn, false);
    });
  }

  const pw = document.getElementById("passwordForm");
  if (pw) {
    pw.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (pw.new_password.value !== pw.confirm.value) { RIQ.toast("New passwords do not match.", "error"); return; }
      const btn = pw.querySelector("button[type=submit]");
      RIQ.busy(btn, true, "Updating...");
      try {
        await api.post("/api/settings/password", { current_password: pw.current_password.value, new_password: pw.new_password.value });
        RIQ.toast("Password changed.");
        pw.reset();
      } catch (err) { RIQ.toast(err.message, "error"); }
      RIQ.busy(btn, false);
    });
  }
})();
