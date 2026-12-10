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
    // Core layout is set inline (not only in purerackdiagram.css) so hover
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

  return {
    tooltipText: tooltipText,
    imageSrc: imageSrc,
    renderPorts: renderPorts,
    shareUrl: shareUrl,
    VIEWER_ONLY_PARAMS: VIEWER_ONLY_PARAMS
  };
})();
