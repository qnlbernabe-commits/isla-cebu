// Maps JavaScript API with the Routes library. Only loaded for a configured site.
async function createGoogleMap(options, key) {
  const { canvas, point, marker, center, bounds } = options;
  const maps = await new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const params = new URLSearchParams({
      key, loading: "async", callback: "initCebuMaps", v: "weekly",
    });
    const timer = setTimeout(reject, 15000);
    window.initCebuMaps = () => {
      clearTimeout(timer);
      resolve(window.google.maps);
    };
    script.async = true;
    script.onerror = reject;
    script.src = "https://maps.googleapis.com/maps/api/js?" + params;
    document.head.append(script);
  });

  const { Map, OverlayView } = await maps.importLibrary("maps");
  const host = document.createElement("div");
  host.className = "google-surface";
  canvas.replaceChildren(host);
  const map = await new Promise((resolve, reject) => {
    const timer = setTimeout(reject, 15000);
    window.gm_authFailure = () => {
      clearTimeout(timer);
      reject(new Error("Google Maps authorization failed"));
    };
    const instance = new Map(host, {
      center, zoom: 8, mapTypeId: "hybrid", tilt: 0,
      isFractionalZoomEnabled: true, minZoom: 6,
      // Keep street names visible and remove competing business and landmark pins.
      renderingType: "RASTER",
      styles: [
        { featureType: "poi", elementType: "labels", stylers: [{ visibility: "off" }] },
        { featureType: "transit", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
      ],
      mapTypeControl: false, streetViewControl: false, fullscreenControl: false,
      clickableIcons: false, gestureHandling: "greedy",
    });
    maps.event.addListenerOnce(instance, "idle", () => {
      clearTimeout(timer);
      resolve(instance);
    });
  });

  class MapPoint extends OverlayView {
    constructor(location, node) {
      super();
      this.position = new maps.LatLng(point(location));
      this.node = node;
      this.setMap(map);
    }
    onAdd() {
      this.getPanes().overlayMouseTarget.append(this.node);
      OverlayView.preventMapHitsAndGesturesFrom(this.node);
    }
    draw() {
      const p = this.getProjection().fromLatLngToDivPixel(this.position);
      if (p) this.node.style.transform = `translate(${p.x}px,${p.y}px)`;
    }
    onRemove() { this.node.remove(); }
  }

  const pins = SPOTS.map(spot => new MapPoint(spot, marker(spot)));
  let overlays = [];
  let frame;

  // Ignore intermediate camera positions during our own fly-in.
  map.addListener("bounds_changed", options.dismiss);
  map.addListener("idle", () => {
    if (!frame) options.settled(map.getZoom(), spot => map.getBounds()?.contains(point(spot)));
  });

  function clear() {
    cancelAnimationFrame(frame);
    frame = null;
    overlays.forEach(item => item.setMap(null));
    overlays = [];
  }

  function overview() {
    clear();
    pins.forEach(pin => { pin.node.hidden = false; });
    map.fitBounds(bounds, { top: 50, bottom: 42, left: 24, right: 24 });
  }

  function focus(spot, animate) {
    clear();
    pins.forEach(pin => { pin.node.hidden = pin.node.dataset.place !== spot.id; });
    const target = options.cameraFor(spot);
    for (const { place, node } of options.nearby(spot)) {
      overlays.push(new MapPoint(place, node));
    }
    const start = map.getCenter().toJSON();
    const zoom = map.getZoom();
    const time = performance.now();

    // Pan early in the transition so the destination stays in view while zooming.
    function fly(now) {
      const t = animate ? Math.min(1, Math.max(0, (now - time) / 680)) : 1;
      const pan = 1 - Math.pow(1 - t, 6);
      map.moveCamera({
        center: {
          lat: start.lat + (target.lat - start.lat) * pan,
          lng: start.lng + (target.lng - start.lng) * pan,
        },
        zoom: zoom + (target.zoom - zoom) * t * t * (3 - 2 * t),
      });
      frame = t < 1 ? requestAnimationFrame(fly) : null;
      if (!frame) options.settled(map.getZoom(), () => false);
    }
    fly(time);
  }

  async function calculate(origin, spot, plan) {
    const { Route } = await maps.importLibrary("routes");
    const { routes } = await Route.computeRoutes({
      origin: point(origin),
      destination: point(spot),
      intermediates: plan.ports.map(location => ({ location })),
      travelMode: plan.walking ? "WALKING" : "DRIVING",
      fields: ["path", "distanceMeters", "durationMillis", "warnings"],
    });
    const result = routes?.[0];
    if (!result?.path?.length) throw new Error("No Google route");
    return {
      path: result.path,
      meters: result.distanceMeters,
      seconds: result.durationMillis / 1000,
      warnings: result.warnings,
      source: "Google Maps",
    };
  }

  function draw({ path, origin, spot }) {
    clear();
    pins.forEach(pin => { pin.node.hidden = true; });
    for (const [strokeWeight, strokeColor] of [[9, "#fff"], [5, "#1760ea"]]) {
      overlays.push(new maps.Polyline({ map, path, strokeColor, strokeWeight, zIndex: 10 - strokeWeight }));
    }
    for (const [position, label] of [[origin, "A"], [spot, "B"]]) {
      const badge = document.createElement("div");
      badge.className = "route-end";
      badge.textContent = label;
      overlays.push(new MapPoint(position, badge));
    }
  }

  function fit({ path, origin, spot }) {
    const box = new maps.LatLngBounds();
    path.forEach(p => box.extend(p));
    box.extend(point(origin));
    box.extend(point(spot));
    map.fitBounds(box, 48);
  }

  function setLayer(type) {
    if (map.getMapTypeId() !== type) map.setMapTypeId(type);
  }

  return { overview, focus, clear, calculate, draw, fit, setLayer, resize: () => maps.event.trigger(map, "resize") };
}
