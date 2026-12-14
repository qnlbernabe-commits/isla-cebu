// The form only calls a routing service on submit. Editing a trip invalidates
// any older response and keeps the external navigation link up to date.
function createPlanner() {
  const form = document.getElementById("route-form");
  const origin = document.getElementById("origin");
  const local = document.getElementById("local-mode");
  const from = document.getElementById("local-from");
  const to = document.getElementById("local-to");
  const mode = document.getElementById("travel-mode");
  const button = document.getElementById("show-route");
  const status = document.getElementById("route-status");
  const directions = document.getElementById("directions");
  const link = document.getElementById("maps-link");
  let spot;
  let places;
  let requestNumber = 0;

  for (const hubs of [true, false]) {
    const group = document.createElement("optgroup");
    group.label = hubs ? "Transport hubs" : "Cities and towns";
    for (const item of CEBU_ORIGINS) {
      if (Boolean(item.hub) === hubs) group.append(new Option(item.name, item.name));
    }
    origin.append(group);
  }

  function place(select) {
    return places.find(item => item.id === select.value);
  }

  function trip() {
    if (local.checked) {
      const start = place(from);
      const end = place(to);
      if (!start || !end || start === end) return;
      return { start, end, plan: planLocalRoute(start, end, mode.value) };
    }
    const start = CEBU_ORIGINS.find(item => item.name === origin.value);
    if (start) return { start, end: spot, plan: planRoute(start, spot) };
  }

  function clear() {
    requestNumber++;
    const hadRoute = status.hasChildNodes();
    status.replaceChildren();
    directions.replaceChildren();
    button.hidden = false;
    return hadRoute;
  }

  function refresh(restoreMap = true) {
    if (clear() && restoreMap) islandMap.show(spot);
    const current = trip();
    button.disabled = !current;
    link.hidden = !current;
    if (current) link.href = current.plan.mapsUrl;
    else link.removeAttribute("href");
  }

  function setLocal(enabled, restoreMap = true) {
    document.getElementById(enabled ? "local-mode" : "cebu-mode").checked = true;
    for (const fields of form.querySelectorAll("fieldset")) {
      fields.hidden = fields.disabled = (fields.id === "local-fields") !== enabled;
    }
    refresh(restoreMap);
  }

  function updateStops() {
    const start = place(from);
    const end = place(to);
    const walkOnly = Boolean(start.footOnly || end.footOnly);
    mode.disabled = walkOnly;
    document.getElementById("foot-note").hidden = !walkOnly;
    mode.value = walkOnly || distanceBetween(start, end) < 1500 ? "walking" : "driving";
    // Keep the same place from being chosen at both ends.
    for (const option of to.options) option.disabled = option.value === start.id;
    for (const option of from.options) option.disabled = option.value === end.id;
  }

  function open(destination) {
    spot = destination;
    places = [spot, ...NEARBY[spot.id]];
    for (const select of [from, to]) {
      select.replaceChildren(...places.map(item => new Option(item.arrival || item.name, item.id)));
    }
    from.value = spot.id;
    to.value = places[1].id;
    updateStops();
    setLocal(false, false);
  }

  function toNearby(item) {
    from.value = spot.id;
    to.value = item.id;
    updateStops();
    setLocal(true);
  }

  origin.addEventListener("change", () => refresh());
  mode.addEventListener("change", () => refresh());
  for (const input of form.querySelectorAll('[name="route-type"]')) {
    input.addEventListener("change", () => setLocal(local.checked));
  }
  for (const select of [from, to]) {
    select.addEventListener("change", () => {
      updateStops();
      refresh();
    });
  }
  document.getElementById("swap-stops").addEventListener("click", () => {
    const previousMode = mode.value;
    [from.value, to.value] = [to.value, from.value];
    updateStops();
    mode.value = previousMode;
    refresh();
  });

  function travelTime(seconds) {
    const minutes = Math.max(1, Math.round(seconds / 60));
    const hours = Math.floor(minutes / 60);
    return [hours && hours + " hr", minutes % 60 && minutes % 60 + " min"].filter(Boolean).join(" ");
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const current = trip();
    if (!current || button.disabled || button.hidden) return;
    const { start, end, plan } = current;
    const ticket = ++requestNumber;
    button.disabled = true;
    status.textContent = "Finding a route…";
    let route;
    try {
      route = await islandMap.route(start, end, plan);
    } catch {
      // Some trails and ferry crossings have no route in the provider's network.
    }
    if (ticket !== requestNumber) return;

    if (route) {
      const travel = plan.walking ? "Walking" : "Driving";
      status.innerHTML = `
        <div class="route-result">
          <strong>${travelTime(route.seconds)} · ${formatDistance(route.meters)}</strong>
          <span>${travel}${plan.ferry ? " + ferry" : ""} estimate · ${route.source}</span>
        </div>`;
      for (const warning of route.warnings ?? []) {
        const message = document.createElement("p");
        message.className = "small mt-2";
        message.textContent = warning;
        status.append(message);
      }
      button.hidden = true;
    } else {
      status.textContent = "No route could be drawn. Try again or open Google Maps.";
      button.disabled = false;
    }

    if (local.checked) {
      directions.innerHTML = `
        <h2 class="mb-2">At ${end.arrival || end.name}</h2>
        <div class="tip d-flex gap-2"><i class="bi bi-lightbulb"></i> ${end.tip}</div>`;
    } else {
      directions.innerHTML = `
        <p class="small">${start.hub ? "Starting at the selected hub." : "Starting near the town or city center."}
          ${plan.ferry ? "Confirm ferry times locally. Some boat transfers may be missing from maps." : ""}</p>
        <h2>Travel notes</h2>
        <ol class="route-steps">${plan.steps.map(step => `<li>${step}</li>`).join("")}</ol>`;
    }
  });

  return { open, toNearby, clear, refresh, setLocal };
}
