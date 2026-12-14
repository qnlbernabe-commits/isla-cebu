// Only curated markers are filtered. A guide always keeps its full list of trips.
const mapControls = (() => {
  const canvas = document.getElementById("map-canvas");
  const filters = document.getElementById("pin-filters");
  const reset = document.getElementById("reset-filters");
  const toggle = document.getElementById("layers-toggle");
  const street = document.getElementById("street-view");
  const labels = document.getElementById("map-labels");
  const disabled = new Set();
  const groups = {
    coast: "Beaches & marine life",
    history: "Heritage",
    hills: "Falls & peaks",
    main: "Main destination",
    sight: "Landmarks & tours",
    nature: "Nature & beaches",
    food: "Food & markets",
  };
  let destination;

  function group(item) {
    if (item.photos) {
      if (item.id === "magellan") return "history";
      return ["bantayan", "moalboal"].includes(item.id) ? "coast" : "hills";
    }
    if (["cup-hot", "basket"].includes(item.icon)) return "food";
    if (["Park", "Waterfront", "Beach", "Cave", "Nature walk", "Hiking", "River walk"].includes(item.category)) {
      return "nature";
    }
    return "sight";
  }

  function apply() {
    for (const node of canvas.querySelectorAll(".guide-pin")) {
      const key = destination && node.dataset.place ? "main" : node.dataset.group;
      node.classList.toggle("filtered", disabled.has(key));
    }
  }

  function update() {
    const inputs = filters.querySelectorAll("input");
    for (const input of inputs) {
      input.checked = !disabled.has(input.value);
      input.disabled = input.checked && inputs.length - disabled.size === 1;
    }
    reset.disabled = !disabled.size;
    toggle.classList.toggle("has-filters", Boolean(disabled.size));
    mapPins.dismiss();
    mapPins.layout();
  }

  function place(item) {
    const target = item || destination;
    street.hidden = !target;
    if (!target) return;
    const params = new URLSearchParams({
      api: "1", map_action: "pano", viewpoint: `${target.lat},${target.lng}`,
    });
    street.href = "https://www.google.com/maps/@?" + params;
    street.title = "Look for Street View near " + target.name;
    // Choosing a filtered place in the guide reveals its marker again.
    if (disabled.delete(item ? group(item) : "main")) update();
  }

  function open(spot) {
    destination = spot;
    window.bootstrap?.Dropdown.getInstance(toggle)?.hide();
    disabled.clear();
    const keys = spot ? ["main", ...new Set(NEARBY[spot.id].map(group))] : ["coast", "history", "hills"];
    filters.innerHTML = keys.map(key => `
      <label class="pin-filter">
        <span class="legend-dot" data-group="${key}"></span>
        ${groups[key]}
        <input class="form-check-input" type="checkbox" value="${key}" checked>
      </label>`).join("");
    place();
    update();
  }

  filters.addEventListener("change", event => {
    const input = event.target;
    if (input.checked) disabled.delete(input.value);
    else disabled.add(input.value);
    update();
  });
  reset.addEventListener("click", () => {
    disabled.clear();
    update();
  });

  function mapType() {
    const type = document.querySelector('input[name="map-type"]:checked').value;
    return type === "satellite" && labels.checked ? "hybrid" : type;
  }

  function changeType() {
    document.getElementById("labels-option").hidden = !document.getElementById("satellite").checked;
    islandMap.setLayer(mapType());
  }
  document.querySelectorAll('input[name="map-type"], #map-labels').forEach(input =>
    input.addEventListener("change", changeType));

  function routing(active) {
    filters.hidden = active;
    reset.parentElement.hidden = active;
  }

  return { open, place, apply, group, mapType, routing };
})();
