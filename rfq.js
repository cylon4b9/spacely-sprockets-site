// RFQ submit — works in two deploy modes from one artifact:
//   1. Backend present (Node/serverless): POST JSON to /api/rfq → server-side
//      capture, validation, and the token-guarded leads view.
//   2. Static host (e.g. GitHub Pages, no backend): fall back to a mailto: to
//      the RFQ inbox so the form still delivers a lead with zero backend.
// No framework, no build step — plain DOM.
(function () {
  "use strict";
  var ENDPOINT = "/api/rfq";
  var RFQ_INBOX = "me@pkinney.dev"; // interim lead routing (CEO, SPA-12)

  var form = document.getElementById("rfq-form");
  if (!form) return;
  var statusEl = document.getElementById("rfq-status");
  var submitBtn = document.getElementById("rfq-submit");

  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.className = "form-status" + (kind ? " " + kind : "");
  }

  function fieldsFromForm() {
    return {
      name: form.name.value,
      email: form.email.value,
      organization: form.organization.value,
      application: form.application.value,
      message: form.message.value,
    };
  }

  // Minimal client-side gate so the mailto path doesn't open a blank email.
  function clientValid(d) {
    return (
      d.name.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim()) && d.application.trim()
    );
  }

  function mailtoFallback(d) {
    if (!clientValid(d)) {
      setStatus("Please add your name, a valid email, and the application.", "err");
      return;
    }
    var subject = "RFQ — " + d.application + (d.organization ? " — " + d.organization : "");
    var body =
      "Name: " +
      d.name +
      "\nEmail: " +
      d.email +
      "\nOrganization: " +
      d.organization +
      "\nApplication: " +
      d.application +
      "\n\nDetails:\n" +
      d.message +
      "\n";
    window.location.href =
      "mailto:" +
      RFQ_INBOX +
      "?subject=" +
      encodeURIComponent(subject) +
      "&body=" +
      encodeURIComponent(body);
    setStatus("Opening your email client to send the request…", "ok");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var data = fieldsFromForm();

    submitBtn.disabled = true;
    setStatus("Sending…", "");

    fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    })
      .then(function (res) {
        // No backend on this host (static deploy) → 404/405 → use mailto.
        if (res.status === 404 || res.status === 405) {
          mailtoFallback(data);
          return null;
        }
        return res.json().then(function (body) {
          return { status: res.status, body: body };
        });
      })
      .then(function (r) {
        if (r === null) return; // handled by mailto fallback
        if (r.status === 201 && r.body && r.body.ok) {
          form.reset();
          setStatus("Thanks — your request is in. We'll be in touch.", "ok");
        } else {
          var errs = r.body && r.body.errors ? r.body.errors.join("; ") : "Something went wrong.";
          setStatus("Couldn't send: " + errs, "err");
        }
      })
      .catch(function () {
        // Network error (e.g. static host with no endpoint) → mailto fallback.
        mailtoFallback(data);
      })
      .finally(function () {
        submitBtn.disabled = false;
      });
  });
})();
