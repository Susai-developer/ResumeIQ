/* Shared API client. All Flask calls go through here. */
(function () {
  class ApiError extends Error {
    constructor(message, status) {
      super(message);
      this.status = status;
    }
  }

  async function request(path, options) {
    const opts = options || {};
    const init = { method: opts.method || "GET", credentials: "include", headers: {} };

    if (opts.form) {
      init.body = opts.form;
    } else if (opts.body !== undefined) {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(opts.body);
    }

    let res;
    try {
      res = await fetch(path, init);
    } catch (err) {
      throw new ApiError("Cannot reach the server. Check your connection and try again.", 0);
    }

    let data = {};
    try {
      data = await res.json();
    } catch (err) {
      data = {};
    }

    if (res.status === 401 && !path.startsWith("/api/auth/")) {
      window.location.href = document.body.dataset.loginUrl || "/login";
      throw new ApiError("Please sign in again.", 401);
    }
    if (!res.ok) {
      throw new ApiError(data.error || "Something went wrong (" + res.status + ").", res.status);
    }
    return data;
  }

  window.api = {
    ApiError: ApiError,
    get: function (path) { return request(path); },
    post: function (path, body) { return request(path, { method: "POST", body: body || {} }); },
    put: function (path, body) { return request(path, { method: "PUT", body: body || {} }); },
    del: function (path) { return request(path, { method: "DELETE" }); },
    upload: function (path, formData) { return request(path, { method: "POST", form: formData }); }
  };
})();
