// Progressive-enhancement RFQ submit: POST the form as JSON to /api/rfq and
// report status inline. No framework, no build step — plain DOM.
(function () {
  "use strict";
  var form = document.getElementById("rfq-form");
  if (!form) return;
  var statusEl = document.getElementById("rfq-status");
  var submitBtn = document.getElementById("rfq-submit");

  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.className = "form-status" + (kind ? " " + kind : "");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var data = {
      name: form.name.value,
      email: form.email.value,
      organization: form.organization.value,
      application: form.application.value,
      message: form.message.value,
    };

    submitBtn.disabled = true;
    setStatus("Sending…", "");

    fetch("/api/rfq", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    })
      .then(function (res) {
        return res.json().then(function (body) {
          return { status: res.status, body: body };
        });
      })
      .then(function (r) {
        if (r.status === 201 && r.body && r.body.ok) {
          form.reset();
          setStatus("Thanks — your request is in. We'll be in touch.", "ok");
        } else {
          var errs = r.body && r.body.errors ? r.body.errors.join("; ") : "Something went wrong.";
          setStatus("Couldn't send: " + errs, "err");
        }
      })
      .catch(function () {
        setStatus("Network error — please try again or email us directly.", "err");
      })
      .finally(function () {
        submitBtn.disabled = false;
      });
  });
})();
