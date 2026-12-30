/* Login and signup forms */
(function () {
  function wire(formId, endpoint, pick) {
    const form = document.getElementById(formId);
    if (!form) return;
    const errBox = document.getElementById("formError");
    const btn = form.querySelector("button[type=submit]");

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      errBox.classList.remove("show");
      const payload = pick(form);
      if (payload.error) {
        errBox.textContent = payload.error;
        errBox.classList.add("show");
        return;
      }
      RIQ.busy(btn, true, "Please wait...");
      try {
        const res = await api.post(endpoint, payload.data);
        window.location.href = res.redirect || "/dashboard";
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.add("show");
        RIQ.busy(btn, false);
      }
    });
  }

  wire("loginForm", "/api/auth/login", function (f) {
    return { data: { email: f.email.value.trim(), password: f.password.value } };
  });

  wire("signupForm", "/api/auth/signup", function (f) {
    if (f.password.value.length < 8) return { error: "Password must be at least 8 characters." };
    if (f.password.value !== f.confirm.value) return { error: "Passwords do not match." };
    return { data: { full_name: f.full_name.value.trim(), email: f.email.value.trim(), password: f.password.value } };
  });
})();
