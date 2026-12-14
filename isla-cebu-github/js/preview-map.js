// A keyless, non-commercial preview. This provider never receives Google map data.
async function createPreviewMap(options) {
  const { canvas, marker, center, bounds, status } = options;
  const cdn = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet";
  function include(element) {
    return new Promise((resolve, reject) => {
      element.onload = resolve;
      element.onerror = reject;
      document.head.append(element);
    });
  }
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = cdn + ".css";
  const script = document.createElement("script");
  script.src = cdn + ".js";
  await Promise.all([include(css), include(script)]);

  const L = window.L;
  const map = L.map(canvas, {
    zoomControl: false, zoomSnap: .25, minZoom: 6, maxZoom: 18,
    center, zoom: 8, preferCanvas: true,
  });
  L.control.zoom({ position: "topright" }).addTo(map);
  map.attributionControl.setPrefix(false);
  const tiles = "https://tiles.maps.eox.at/wmts/1.0.0/";
  const settings = { maxNativeZoom: 14, maxZoom: 18, noWrap: true };
  const satellite = L.tileLayer(tiles + "s2cloudless_3857/default/g/{z}/{y}/{x}.jpg", {
    ...settings,
    attribution: '<a href="https://cloudless.eox.at/">EOxCloudless</a> by <a href="https://eox.at/">EOX IT Services GmbH</a> (Contains modified Copernicus Sentinel data 2016 &amp; 2017) · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>',
  }).addTo(map);
  const streets = L.tileLayer(tiles + "overlay_bright_3857/default/g/{z}/{y}/{x}.png", {
    ...settings,
    attribution: '<a href="https://maps.eox.at/">EOX Maps</a> · Natural Earth · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
  }).addTo(map);

  const credit = '<a href="https://maps.eox.at/">EOX Maps</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> and others';
  const base = name => L.tileLayer(tiles + name + "_3857/default/g/{z}/{y}/{x}.jpg", {
    ...settings, attribution: credit,
  });
  const mapLayers = {
    hybrid: [satellite, streets],
    satellite: [satellite],
    roadmap: [base("osm")],
    terrain: [base("terrain"), L.tileLayer(tiles + "overlay_3857/default/g/{z}/{y}/{x}.png", {
      ...settings, attribution: credit,
    })],
  };
  let currentType = "hybrid";

  function setLayer(type) {
    if (type === currentType) return;
    const old = mapLayers[currentType];
    currentType = type;
    status();
    for (const tiles of old) {
      if (!mapLayers[type].includes(tiles)) map.removeLayer(tiles);
    }
    for (const tiles of mapLayers[type]) {
      if (!map.hasLayer(tiles)) tiles.addTo(map);
    }
  }

  for (const baseLayer of [satellite, mapLayers.roadmap[0], mapLayers.terrain[0]]) {
    let loaded = false;
    baseLayer.on("tileload", () => {
      if (!loaded && map.hasLayer(baseLayer)) status();
      loaded = true;
    });
    baseLayer.on("load", () => {
      if (!loaded && map.hasLayer(baseLayer)) status("Map tiles unavailable. Try another layer.");
    });
  }

  const layer = L.layerGroup().addTo(map);
  map.on("movestart", options.dismiss);
  map.on("moveend", options.layout);
  map.on("zoomend", () => {
    if (layer.getLayers().length) options.settled(map.getZoom(), spot => map.getBounds().contains(spot));
  });
  function mark(location, content) {
    const icon = L.divIcon({ html: content, className: "map-anchor", iconSize: [0, 0] });
    L.marker(location, { icon, keyboard: false, riseOnHover: true }).addTo(layer);
  }

  function clear() {
    layer.clearLayers();
    map.stop();
  }

  function overview() {
    clear();
    SPOTS.forEach(spot => mark(spot, marker(spot)));
    map.fitBounds([[bounds.south, bounds.west], [bounds.north, bounds.east]], {
      paddingTopLeft: [30, 20], paddingBottomRight: [30, 55], animate: false,
    });
  }

  function focus(spot, animate) {
    clear();
    mark(spot, marker(spot));
    const target = options.cameraFor(spot);
    const zoom = Math.min(target.zoom, 16);
    for (const { place, node } of options.nearby(spot)) mark(place, node);
    map.flyTo(target, zoom, { animate, duration: .75 });
    if (!animate || map.getZoom() === zoom) options.settled(zoom, () => false);
  }

  // The demo server allows at most one request per second.
  let lastRequest = 0;
  async function calculate(origin, spot, plan) {
    if (Date.now() - lastRequest < 1000) throw new Error("Please wait a second before retrying.");
    lastRequest = Date.now();
    const host = plan.walking ? "routing.openstreetmap.de/routed-foot" : "router.project-osrm.org";
    const points = `${origin.lng},${origin.lat};${spot.lng},${spot.lat}`;
    const url = `https://${host}/route/v1/driving/${points}?overview=full&geometries=geojson`;
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("Preview route unavailable");
    const { routes, waypoints } = await response.json();
    const route = routes?.[0];
    if (!route?.geometry || waypoints.some(point => point.distance > 1500)) {
      throw new Error("No nearby road connection");
    }
    return {
      path: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      meters: route.distance, seconds: route.duration, source: "OSRM",
    };
  }

  function draw({ path, origin, spot }) {
    clear();
    const credit = '<a href="https://project-osrm.org/">OSRM</a> · <a href="https://www.openstreetmap.org/fixthemap">Fix the map</a>';
    L.polyline(path, { color: "white", weight: 9, interactive: false }).addTo(layer);
    L.polyline(path, { color: "#1760ea", weight: 5, interactive: false, attribution: credit }).addTo(layer);
    mark(origin, '<div class="route-end">A</div>');
    mark(spot, '<div class="route-end">B</div>');
  }

  function fit({ path, origin, spot }) {
    map.fitBounds([...path, origin, spot], {
      paddingTopLeft: [35, 42], paddingBottomRight: [35, 70], animate: false,
    });
  }

  return { overview, focus, calculate, draw, fit, clear, setLayer, resize: () => map.invalidateSize({ pan: false }) };
}
