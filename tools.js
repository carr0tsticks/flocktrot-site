// Shared by the free tool pages (/split-trip-costs/, /group-camping-checklist/,
// /group-trip-dates/), 2026-11-30. No dependencies, nothing leaves the page:
// what someone types is kept in their own browser (localStorage), and "Copy a
// link" puts it in the link's #fragment, which browsers never send to a server.
(function () {
  "use strict";
  var FT = (window.FT = {});

  // Links into the website carry where the sign-up came from, the way the
  // homepage's do: app.flocktrot.com reads src / c for its sign-in funnel.
  var appUrl = "https://app.flocktrot.com/";
  FT.tagAppLinks = function (tool) {
    var q = new URLSearchParams(location.search);
    var clean = function (s) { return (s || "").replace(/[^a-z0-9_-]/gi, "").toLowerCase().slice(0, 40); };
    var src = clean(q.get("utm_source")) || "site";
    var camp = clean(q.get("utm_campaign")) || tool;
    appUrl = "https://app.flocktrot.com/?src=" + src + "&c=" + camp;
    document.querySelectorAll("a[data-app-link]").forEach(function (a) { a.href = appUrl; });
  };

  // "Save this as a trip": the same link, carrying what was made here in its
  // #fragment (never sent to a server). The website keeps it through sign-in
  // and asks before making a trip from it (web/src/lib/toolImport.js in the
  // app's repo, which also documents the two payload shapes). With nothing
  // worth carrying yet, it's the plain sign-up link.
  FT.setTripLinks = function (payload) {
    var href = payload ? appUrl + "#import=" + FT.encode(payload) : appUrl;
    document.querySelectorAll("a[data-trip-link]").forEach(function (a) { a.href = href; });
    // .when-trip / .when-no-trip wording follows (styles.css)
    document.body.classList.toggle("can-save", Boolean(payload));
  };

  // Sticky-header hairline, as on the homepage.
  (function () {
    var header = document.querySelector(".site-header");
    if (!header) return;
    var update = function () { header.setAttribute("data-scrolled", window.scrollY > 4 ? "true" : "false"); };
    window.addEventListener("scroll", update, { passive: true });
    update();
  })();

  // el("div", { class: "x", onclick: fn }, [child, "text"]). Text only ever
  // goes in as a text node, so nothing typed or read from a link can be HTML.
  FT.el = function (tag, attrs, kids) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k.slice(0, 2) === "on") node.addEventListener(k.slice(2), v);
      else if (k === "value") node.value = v;
      else if (k === "checked" || k === "disabled" || k === "selected") node[k] = Boolean(v);
      else node.setAttribute(k, v === true ? "" : v);
    });
    [].concat(kids === undefined || kids === null ? [] : kids).forEach(function (kid) {
      if (kid === null || kid === undefined || kid === false) return;
      node.appendChild(typeof kid === "object" ? kid : document.createTextNode(String(kid)));
    });
    return node;
  };

  // A tiny inline icon: plus, minus, x.
  FT.icon = function (name) {
    var paths = { plus: "M12 5v14M5 12h14", minus: "M5 12h14", x: "M6 6l12 12M18 6L6 18" };
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS(ns, "path");
    path.setAttribute("d", paths[name]);
    svg.appendChild(path);
    return svg;
  };

  FT.stepper = function (value, min, max, label, onChange) {
    var out = FT.el("output", { "aria-live": "polite" }, value);
    var less = FT.el("button", { type: "button", class: "icon-btn", "aria-label": "Fewer " + label, disabled: value <= min, onclick: function () { onChange(Math.max(min, value - 1)); } }, FT.icon("minus"));
    var more = FT.el("button", { type: "button", class: "icon-btn", "aria-label": "More " + label, disabled: value >= max, onclick: function () { onChange(Math.min(max, value + 1)); } }, FT.icon("plus"));
    return FT.el("span", { class: "stepper" }, [less, out, more]);
  };

  FT.uid = function () { return Math.random().toString(36).slice(2, 8); };
  FT.text = function (v, max) { return String(v === null || v === undefined ? "" : v).slice(0, max); };
  FT.int = function (v, min, max, fallback) {
    var n = Math.round(Number(v));
    return isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };

  // ---- state in the link (#s=…) or in this browser ----
  FT.encode = function (obj) {
    var bytes = new TextEncoder().encode(JSON.stringify(obj));
    var bin = "";
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  FT.decode = function (str) {
    try {
      var bin = atob(String(str).replace(/-/g, "+").replace(/_/g, "/"));
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (e) { return null; }
  };
  // What to open with: a shared link wins, then what this browser last had.
  FT.load = function (key) {
    var m = /^#s=([A-Za-z0-9_-]{1,20000})$/.exec(location.hash);
    if (m) {
      var fromLink = FT.decode(m[1]);
      if (fromLink) return { data: fromLink, from: "link" };
    }
    try {
      var saved = JSON.parse(localStorage.getItem(key) || "null");
      if (saved) return { data: saved, from: "saved" };
    } catch (e) { /* private window, blocked storage: start fresh */ }
    return null;
  };
  FT.save = function (key, obj) {
    try { localStorage.setItem(key, JSON.stringify(obj)); } catch (e) { /* fine without it */ }
    // once someone edits a shared link's copy, the old link no longer describes it
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  };
  FT.forget = function (key) {
    try { localStorage.removeItem(key); } catch (e) { /* nothing to forget */ }
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  };
  FT.linkFor = function (obj) {
    return location.origin + location.pathname + "#s=" + FT.encode(obj);
  };

  // Copy, and say so on the button that was pressed.
  FT.copy = function (text, btn) {
    var label = btn.textContent;
    var done = function (ok) {
      btn.textContent = ok ? "Copied" : "Couldn't copy";
      setTimeout(function () { btn.textContent = label; }, 1600);
    };
    var fallback = function () {
      var ta = FT.el("textarea", { readonly: true, style: "position:fixed;left:-999px;top:0" });
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      ta.remove();
      done(ok);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    } else fallback();
  };
})();
