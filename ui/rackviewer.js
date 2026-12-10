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

    ports.forEach(function (port) {
      if (!port.loc) {
        return;
      }
      var text = tooltipText(port);
      $("<div>")
        .addClass("port-hotspot")
        .css({
          position: "absolute",
          width: "20px",
          height: "20px",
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
    });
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
