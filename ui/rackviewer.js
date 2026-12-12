"use strict";

// Shared rendering helpers for the builder UI (index.html) and the
// read-only share viewer (viewer.html).
var RackViewer = (function () {

  var PORT_FIELDS = {
    name: "Name",
    pci_card: "PCI Card",
    pci_slot: "PCI Slot",
    pci_slot_height: "PCI Slot Height",
    default_card: "Default Card",
    port_type: "Port Type",
    services: "Services",
    port_connector: "Port Connector",
    port_speeds: "Port Speeds",
    port_sfp_present: "Port SFP Present",
    port_sfp_connector: "Port SFP Connector",
    port_sfp_speed: "Port SFP Speed",
    symbol_name: "Symbol Name"
  };

  // Query params that only make sense to the viewer page, or that change the
  // API's response type, and so must never be forwarded to the API.
  // Hotspot square size in screen pixels, shrunk per port when neighbours
  // are close so targets never overlap (keeping HOTSPOT_GAP px between them).
  var HOTSPOT_SIZE = 24;
  var HOTSPOT_GAP = 2;
  var MIN_HOTSPOT = 8;

  var VIEWER_ONLY_PARAMS = ["env", "json", "vssx", "individual"];

  function tooltipText(port) {
    var content = "";
    for (var key in PORT_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(port, key) && port[key] != null) {
        var value = port[key];
        if (Array.isArray(value)) {
          value = value.join(", ");
        }
        if (typeof value === "boolean") {
          value = value ? "Yes" : "No";
        }
        content += PORT_FIELDS[key] + ": " + value + "\n";
      }
    }
    return content.trim();
  }

  // Turn an API JSON response into something usable as an <img src>.
  async function imageSrc(diagram) {
    if (diagram.image_type === "png") {
      var resp = await fetch("data:image/png;base64," + diagram.image);
      return URL.createObjectURL(await resp.blob());
    }
    if (diagram.image_type === "link") {
      return diagram.image;
    }
    throw new Error("Unknown image type: " + diagram.image_type);
  }

  /**
   * GET an API JSON URL. Resolves to the parsed body (which may carry .error);
   * rejects with a user-facing message when the service can't be reached or
   * answers with something other than the diagram JSON (e.g. an API Gateway 504).
   */
  async function fetchDiagram(jsonUrl) {
    var resp;
    try {
      resp = await fetch(jsonUrl);
    } catch (e) {
      throw new Error("Could not reach the diagram service. Check your connection and try again.");
    }
    var body = null;
    try {
      body = await resp.json();
    } catch (e) {
      // Not JSON: fall through to the status message below.
    }
    if (body && body.error) return body;
    if (!resp.ok || !body) {
      var detail = body && body.message ? ": " + body.message : "";
      throw new Error("The diagram service returned an error (HTTP " + resp.status + ")" + detail + ". Try again in a moment.");
    }
    return body;
  }

  /** Free an image URL made by imageSrc once it is no longer shown. */
  function releaseImageSrc(src) {
    if (src && src.indexOf("blob:") === 0) URL.revokeObjectURL(src);
  }

  // Place a hover hotspot over every port. Hotspots are positioned as a
  // percentage of the image's natural size so they stay aligned when the
  // page is resized or zoomed. $wrapper must be position: relative and
  // contain only the image.
  function renderPorts($wrapper, img, ports) {
    $wrapper.find(".port-hotspot").remove();
    $(".port-tooltip").remove();
    if (!ports || !ports.length) {
      return;
    }

    var w = img.naturalWidth;
    var h = img.naturalHeight;
    // Core layout is set inline (not only in theme.css) so hover
    // still works if a browser is holding an older cached stylesheet.
    var $tooltip = $("<div>").addClass("port-tooltip").css({
      position: "absolute",
      display: "none",
      "background-color": "#fff",
      border: "1px solid #333",
      padding: "6px 8px",
      "white-space": "pre-wrap",
      "pointer-events": "none",
      "z-index": 20
    }).appendTo("body");

    ports = ports.filter(function (p) { return p.loc; });

    // For each port, the distance to its nearest neighbour in natural image
    // pixels (Chebyshev, since hotspots are squares). Two squares centred
    // that far apart can't overlap while each is smaller than that distance.
    var nearest = ports.map(function (a, i) {
      var best = Infinity;
      ports.forEach(function (b, j) {
        if (i !== j) {
          best = Math.min(best, Math.max(Math.abs(a.loc[0] - b.loc[0]), Math.abs(a.loc[1] - b.loc[1])));
        }
      });
      return best;
    });

    var $hotspots = [];

    function sizeHotspots() {
      var scale = img.clientWidth / w;
      if (!scale) {
        return;
      }
      $hotspots.forEach(function ($h, i) {
        var size = Math.max(MIN_HOTSPOT, Math.min(HOTSPOT_SIZE, nearest[i] * scale - HOTSPOT_GAP));
        $h.css({ width: size + "px", height: size + "px" });
      });
    }

    ports.forEach(function (port) {
      var text = tooltipText(port);
      var $h = $("<div>")
        .addClass("port-hotspot")
        .css({
          position: "absolute",
          transform: "translate(-50%, -50%)",
          cursor: "pointer",
          "z-index": 10,
          left: (port.loc[0] / w * 100) + "%",
          top: (port.loc[1] / h * 100) + "%"
        })
        .on("mouseenter mousemove", function (e) {
          $tooltip.text(text).css({
            top: (e.pageY + 12) + "px",
            left: (e.pageX + 12) + "px",
            display: "block"
          });
        })
        .on("mouseleave", function () {
          $tooltip.hide();
        })
        .appendTo($wrapper);
      $hotspots.push($h);
    });

    sizeHotspots();
    if (img._hotspotObserver) {
      img._hotspotObserver.disconnect();
    }
    if (window.ResizeObserver) {
      img._hotspotObserver = new ResizeObserver(sizeHotspots);
      img._hotspotObserver.observe(img);
    }
  }

  // Build a viewer.html link from an API URL produced by the builder UI.
  function shareUrl(apiUrl, apiEndpoint, env) {
    var query = apiUrl.indexOf(apiEndpoint) === 0
      ? apiUrl.substring(apiEndpoint.length)
      : apiUrl.substring(apiUrl.indexOf("?") + 1);
    var params = new URLSearchParams(query);
    VIEWER_ONLY_PARAMS.forEach(function (p) { params.delete(p); });
    if (env && env !== "prod") {
      params.set("env", env);
    }
    return new URL("viewer.html", window.location.href).href + "?" + params.toString();
  }

  // Params worth showing as a one-line summary of a configuration.
  var SUMMARY_FIELDS = {
    model: "Model", protocol: "Default cards", face: "View", chassis: "Chassis",
    blades: "Blades", no_of_blades: "Blades", datapacks: "Data packs", csize: "Capacity",
    drive_size: "DFM size", no_of_drives_per_blade: "DFMs per blade", addoncards: "Add-on cards"
  };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /** Fill container with summary chips for a URLSearchParams of API params. */
  function renderSummary(container, params) {
    container.textContent = "";
    function chip(label, value) {
      var c = el("span", "chip");
      c.appendChild(el("b", null, label + ": "));
      c.appendChild(document.createTextNode(value));
      container.appendChild(c);
    }
    Object.keys(SUMMARY_FIELDS).forEach(function (key) {
      var v = params.get(key);
      if (v) chip(SUMMARY_FIELDS[key], key === "model" && v === "fb" ? "FlashBlade Gen1" : v);
    });
    if (params.get("datapacksv2")) chip("Data packs", "custom");
    if (params.get("bladesv2")) chip("Blades", "custom");
  }

  function cellText(v) {
    if (v == null) return "";
    if (Array.isArray(v)) return v.join(", ");
    if (typeof v === "boolean") return v ? "Yes" : "No";
    return String(v);
  }

  /** Fill a <tbody> with one row per port. */
  function renderPortTable(tbody, ports) {
    tbody.textContent = "";
    (ports || []).forEach(function (p) {
      var tr = el("tr");
      [p.name, p.pci_slot, p.pci_card, p.port_type, p.port_connector, p.port_speeds, p.services]
        .forEach(function (v) { tr.appendChild(el("td", null, cellText(v))); });
      tbody.appendChild(tr);
    });
  }

  /** Copy to the clipboard; if the browser blocks it, show the text to copy by hand. Resolves true when copied. */
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      window.prompt("Copy this link:", text);
      return false;
    }
  }

  /** Short notification at the bottom right. kind: "success" | "error" | "info". */
  function toast(kind, text) {
    var box = document.getElementById("toasts");
    if (!box) {
      box = el("div", "toasts");
      box.id = "toasts";
      box.setAttribute("aria-live", "polite");
      document.body.appendChild(box);
    }
    var t = el("div", "toast " + kind, text);
    t.setAttribute("role", kind === "error" ? "alert" : "status");
    box.appendChild(t);
    setTimeout(function () { t.remove(); }, kind === "error" ? 6000 : 3500);
  }

  /** Simple modal dialog; closes on Escape, backdrop click or the close button. */
  function modal(title, body) {
    var backdrop = el("div", "modal-backdrop");
    var box = el("div", "modal");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", title);
    var head = el("div", "modal-head");
    head.appendChild(el("h2", null, title));
    var close = el("button", "btn small ghost", "Close");
    close.type = "button";
    head.appendChild(close);
    box.appendChild(head);
    box.appendChild(body);
    backdrop.appendChild(box);
    var opener = document.activeElement;
    function done() {
      document.removeEventListener("keydown", onKey);
      backdrop.remove();
      if (opener && opener.focus) opener.focus();
    }
    function onKey(e) { if (e.key === "Escape") done(); }
    close.addEventListener("click", done);
    backdrop.addEventListener("click", function (e) { if (e.target === backdrop) done(); });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(backdrop);
    close.focus();
    return done;
  }

  return {
    renderSummary: renderSummary,
    renderPortTable: renderPortTable,
    copyText: copyText,
    toast: toast,
    modal: modal,
    tooltipText: tooltipText,
    imageSrc: imageSrc,
    fetchDiagram: fetchDiagram,
    releaseImageSrc: releaseImageSrc,
    renderPorts: renderPorts,
    shareUrl: shareUrl,
    VIEWER_ONLY_PARAMS: VIEWER_ONLY_PARAMS
  };
})();
