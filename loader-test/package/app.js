/* AI Savvy Founders loader test.
   __VERSION__ and __BUILT__ are stamped by the GitHub Action at publish time. */
(function () {
  var VERSION = "__VERSION__";
  var BUILT = "__BUILT__";

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }

  function mount(root) {
    root.textContent = "";
    var card = el("div", { class: "app-card" });
    card.appendChild(el("h2", {}, "app.js is running"));

    var rows = [
      ["Version", VERSION],
      ["Built", BUILT],
      ["Opened", new Date().toISOString()],
      ["Release note", "Update test 2: this text only exists in 0.0.3"],
    ];
    var dl = el("dl", { class: "kv" });
    rows.forEach(function (r) {
      dl.appendChild(el("dt", {}, r[0]));
      dl.appendChild(el("dd", {}, r[1]));
    });
    card.appendChild(dl);

    var input = el("input", { id: "ask-input", type: "text", value: "Say hello in five words." });
    var btn = el("button", { id: "ask-btn", type: "button" }, "Ask Claude");
    var out = el("p", { id: "ask-out", class: "out" }, "This call runs on the viewer's own Claude usage.");
    btn.addEventListener("click", async function () {
      btn.disabled = true;
      out.textContent = "Asking...";
      try {
        var sample = await window.claude.use("sample");
        if (!sample) { out.textContent = "The sample capability is not available in this view."; return; }
        var res = await sample(input.value, { onText: function (t) { out.textContent = t.text; } });
        out.textContent = res.text;
      } catch (e) {
        out.textContent = "Call failed: " + ((e && (e.code || e.message)) || "unknown error");
      } finally {
        btn.disabled = false;
      }
    });
    var row = el("div", { class: "ask" });
    row.appendChild(input);
    row.appendChild(btn);
    card.appendChild(row);
    card.appendChild(out);
    root.appendChild(card);
  }

  window.ASFApp = { version: VERSION, built: BUILT, mount: mount };
})();
