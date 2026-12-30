/* Shared UI helpers available on every page as window.RIQ */
(function () {
  function esc(value) {
    const div = document.createElement("div");
    div.textContent = value == null ? "" : String(value);
    return div.innerHTML;
  }

  function toast(message, type) {
    let area = document.getElementById("toastArea");
    if (!area) {
      area = document.createElement("div");
      area.id = "toastArea";
      area.className = "toast-area";
      document.body.appendChild(area);
    }
    const el = document.createElement("div");
    el.className = "toast" + (type === "error" ? " toast-error" : "");
    el.textContent = message;
    area.appendChild(el);
    setTimeout(function () { el.remove(); }, type === "error" ? 6000 : 3500);
  }

  function busy(button, on, label) {
    if (!button) return;
    if (on) {
      button.dataset.label = button.innerHTML;
      button.disabled = true;
      button.innerHTML = '<span class="spinner"></span> ' + esc(label || "Working...");
    } else {
      button.disabled = false;
      if (button.dataset.label) button.innerHTML = button.dataset.label;
    }
  }

  function empty(title, text) {
    return '<div class="empty"><strong>' + esc(title) + "</strong>" + esc(text || "") + "</div>";
  }

  function loading(text) {
    return '<div class="loading-block">' + esc(text || "Loading...") + "</div>";
  }

  function ring(pct, small) {
    const p = Math.max(0, Math.min(100, Number(pct) || 0));
    return '<div class="ring' + (small ? " ring-sm" : "") + '" style="--pct:' + p + '"><span>' + p + "</span></div>";
  }

  function chips(list, cls) {
    return (list || []).map(function (s) { return '<span class="chip ' + (cls || "") + '">' + esc(s) + "</span>"; }).join("");
  }

  let profilePromise = null;
  function profile() {
    if (!profilePromise) {
      profilePromise = api.get("/api/profile").then(function (d) { return d.user; }).catch(function () { return null; });
    }
    return profilePromise;
  }

  function fmtDate(iso) {
    if (!iso) return "";
    const d = new Date(iso + (iso.endsWith("Z") ? "" : "Z"));
    return isNaN(d) ? "" : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  }

  window.RIQ = { esc: esc, toast: toast, busy: busy, empty: empty, loading: loading, ring: ring, chips: chips, profile: profile, fmtDate: fmtDate };

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js").catch(function () {});
    });
  }
})();
