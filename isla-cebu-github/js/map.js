// Both map providers share the same place markers and one persistent map.
const islandMap = (() => {
  const canvas = document.getElementById("map-canvas");
  const notice = document.getElementById("map-status");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let provider;
  let loading;
  let selected;
  let journey;
  let sequence = 0;

  function status(text = "") {
    notice.textContent = text;
    notice.hidden = !text;
  }

  // Fit all the local pins with room for controls. At this scale, projecting
  // longitude and latitude around the group's midpoint is sufficient.
  function cameraFor(spot) {
    const group = [spot, ...NEARBY[spot.id]];
    const x = group.map(item => item.lng);
    const y = group.map(item => item.lat);
    const lat = (Math.min(...y) + Math.max(...y)) / 2;
    const lng = (Math.min(...x) + Math.max(...x)) / 2;
    const width = Math.max(120, canvas.clientWidth - 148);
    const height = Math.max(84, canvas.clientHeight - 144);
    const scale = Math.min(
      width / (Math.max(...x) - Math.min(...x)),
      height * Math.cos(lat * Math.PI / 180) / (Math.max(...y) - Math.min(...y))
    );
    const zoom = Math.floor(Math.log2(scale * 360 / 256) * 4) / 4;
    return { lat, lng, zoom: Math.min(spot.zoom, zoom) };
  }

  let lastZoom;

  function settled(zoom, contains) {
    if (!journey) mapPins.layout();
    if (!selected) return;
    const zoomedOut = lastZoom !== undefined && zoom < lastZoom - .01;
    lastZoom = zoom;
    if (zoomedOut && (zoom <= 8 || SPOTS.some(other => other !== selected && contains(other)))) {
      canvas.dispatchEvent(new CustomEvent("island-overview"));
    }
  }

  const options = {
    canvas, status, cameraFor, settled,
    marker: mapPins.marker, nearby: mapPins.nearby, dismiss: mapPins.dismiss, layout: mapPins.layout,
    center: { lat: 10.34, lng: 123.68 },
    bounds: { north: 11.34, south: 9.39, east: 124.13, west: 123.28 },
    point: ({ lat, lng }) => ({ lat, lng }),
    animate: () => !reducedMotion.matches,
  };

  async function load() {
    status("Loading satellite map…");
    // A fresh source checkout can also run without the ignored local config.
    const key = typeof GOOGLE_MAPS_KEY === "string" ? GOOGLE_MAPS_KEY.trim() : "";
    if (key) {
      try {
        return await createGoogleMap(options, key);
      } catch {
        canvas.replaceChildren();
        console.warn("Google Maps could not start. Check the website key and Google Cloud API restrictions.");
      }
    }
    return createPreviewMap(options);
  }

  function recenter(animate = true) {
    mapPins.dismiss();
    if (!provider) return;
    lastZoom = undefined;
    if (journey) provider.fit(journey);
    else if (selected) provider.focus(selected, animate && options.animate());
    else {
      provider.overview();
      mapPins.layout();
    }
  }

  async function show(spot) {
    const ticket = ++sequence;
    if (selected !== spot) mapPins.highlight();
    selected = spot;
    lastZoom = undefined;
    mapPins.dismiss();
    journey = null;
    canvas.classList.toggle("zoomed", Boolean(spot));
    mapControls.routing(false);
    try {
      loading ??= load();
      provider = await loading;
      if (ticket !== sequence) return;
      status();
      provider.clear();
      provider.setLayer(mapControls.mapType());
      provider.resize();
      recenter();
    } catch {
      if (ticket !== sequence) return;
      loading = null;
      status("Map unavailable. You can still explore the guides and open directions in Google Maps.");
    }
  }

  async function route(origin, spot, plan) {
    // A request may start while the map library is still loading. Opening
    // another destination invalidates both the map view and its old route.
    const ticket = sequence;
    const map = await loading;
    if (ticket !== sequence || !map) return;
    const result = await map.calculate(origin, spot, plan);
    if (ticket !== sequence) return;
    journey = { ...result, origin, spot };
    lastZoom = undefined;
    mapPins.dismiss();
    map.draw(journey);
    map.fit(journey);
    mapControls.routing(true);
    return journey;
  }

  function setLayer(type) {
    mapPins.dismiss();
    provider?.setLayer(type);
    mapPins.layout();
  }

  function cancel() {
    sequence++;
    selected = null;
    mapPins.dismiss();
    provider?.clear();
    journey = null;
  }

  document.getElementById("recenter").addEventListener("click", () => recenter());
  new ResizeObserver(() => {
    if (provider && canvas.clientWidth) {
      provider.resize();
      recenter(false);
    }
  }).observe(canvas);

  return { show, route, cancel, setLayer, highlight: mapPins.highlight };
})();
