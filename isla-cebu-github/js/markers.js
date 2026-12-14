// The two providers anchor these elements at real coordinates. Their labels,
// layout and photo previews use the same HTML and local images on either map.
const mapPins = (() => {
  const canvas = document.getElementById("map-canvas");
  const preview = document.getElementById("pin-preview");
  let previewOwner;
  let highlighted;
  let layoutFrame;

  function dismiss() {
    preview.hidden = true;
    previewOwner = null;
  }

  function showPreview(control, place) {
    if (previewOwner === control) return;
    previewOwner = control;
    const images = place.photos
      ? place.photos.slice(0, 3).map((_, i) => place.id + (i ? "-" + (i + 1) : ""))
      : [place.image];
    preview.querySelector(".preview-photos").innerHTML = images.map(id =>
      `<img src="assets/photos/${id}.webp" alt="">`).join("");
    preview.querySelector("strong").textContent = place.name;
    preview.querySelector("span").textContent = place.photos
      ? `${place.category} · ${place.location}` : place.category;

    // Keep the preview inside the map, away from the pointer and attribution.
    preview.hidden = false;
    const map = canvas.getBoundingClientRect();
    const pin = control.getBoundingClientRect();
    const width = preview.offsetWidth;
    const height = preview.offsetHeight;
    const x = pin.left - map.left + (pin.width - width) / 2;
    const above = pin.top - map.top - height - 10;
    const below = pin.bottom - map.top + 10;
    const belowSpace = map.height - below - height - 36;
    const y = above >= 8 || (belowSpace < 0 && above > belowSpace) ? above : below;
    preview.style.left = clamp(x, 8, map.width - width - 8) + "px";
    preview.style.top = clamp(y, 8, map.height - height - 36) + "px";
  }

  function bind(node, place) {
    const control = node.firstElementChild;
    control.addEventListener("pointerenter", event => {
      if (event.pointerType !== "touch" && !event.buttons) showPreview(control, place);
    });
    control.addEventListener("focus", () => {
      if (control.matches(":focus-visible")) showPreview(control, place);
    });
    for (const type of ["pointerleave", "pointercancel", "blur"]) {
      control.addEventListener(type, () => {
        if (previewOwner === control) dismiss();
      });
    }
    control.addEventListener("click", event => {
      dismiss();
      if (!canvas.classList.contains("zoomed")) return;
      event.preventDefault();
      canvas.dispatchEvent(new CustomEvent("select-place", { detail: place.id }));
    });
    return node;
  }

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") dismiss();
  });

  function marker(spot) {
    const node = document.createElement("div");
    node.className = "guide-pin stop-marker";
    node.dataset.place = spot.id;
    node.dataset.group = mapControls.group(spot);
    node.innerHTML = `
      <a class="pin-face" href="#${spot.id}" aria-label="${spot.name}">
        <img src="assets/photos/${spot.id}-sm.webp" alt="" draggable="false">
        <span>${spot.name}</span>
      </a>`;
    return bind(node, spot);
  }

  function nearby(spot) {
    return NEARBY[spot.id].map(place => {
      const node = document.createElement("div");
      node.className = "guide-pin local-pin";
      node.dataset.pin = place.id;
      node.dataset.group = mapControls.group(place);
      node.innerHTML = `
        <button class="pin-face" type="button" aria-label="${place.name}" aria-pressed="false">
          <i class="bi bi-${place.icon}" aria-hidden="true"></i>
          <span>${place.name}</span>
        </button>`;
      return { place, node: bind(node, place) };
    });
  }

  function highlight(id) {
    highlighted = id;
    for (const node of canvas.querySelectorAll(".local-pin")) {
      const active = node.dataset.pin === id;
      node.classList.toggle("highlight", active);
      node.querySelector("button").setAttribute("aria-pressed", active);
      node.closest(".map-anchor")?.classList.toggle("raised-pin", active);
    }
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(n, max));
  }

  // Try the space just above a pin, then the edges of its neighbors. Measuring
  // the actual labels also accounts for font changes and wrapped place names.
  function position(pin, anchors, occupied, bounds) {
    const { x, y, width, height } = pin;
    const gap = bounds.width < 540 ? 5 : 10;
    const left = x - width / 2;
    const top = y - height - 15;
    // Split the close southern destinations across the two sides of the island.
    const id = bounds.island && pin.node.dataset.place;
    const side = id && id !== "bantayan" ? (["kawasan", "moalboal"].includes(id) ? -1 : 1) : 0;
    const south = id === "kawasan" || id === "osmena";
    const aimX = side * (width / 2 + 15);
    const aimY = south ? height / 2 + 10 : side ? 0 : -height / 2 - 15;
    // On short phones, leave a row for each pair of southern labels.
    const short = bounds.height < 320 && id && anchors.length === SPOTS.length;
    const rowsBelow = south ? 0 : side ? 1 : 2;
    const bottom = bounds.height - bounds.footer - (short ? rowsBelow * 46 : 0);
    const columns = [left + aimX, left, x - width - 14, x + 14];
    const rows = [y + aimY - height / 2, top, y + 15, y - height / 2];
    for (const box of occupied) {
      columns.push(box.left - width - gap, box.right + gap);
      rows.push(box.top - height - gap, box.bottom + gap);
    }

    let best;
    for (const column of columns) {
      for (const row of rows) {
        const l = clamp(column, 7, bounds.width - width - 7);
        const t = clamp(row, 7, bottom - height);
        const r = l + width;
        const b = t + height;
        const dx = l - left;
        const dy = t + height / 2 - y;
        const overlaps = occupied.some(box =>
          l < box.right + gap && r > box.left - gap && t < box.bottom + gap && b > box.top - gap);
        const obscures = anchors.some(p => p.x > l - 8 && p.x < r + 8 && p.y > t - 8 && p.y < b + 8);
        const score = Math.hypot(dx - aimX, dy - aimY) + (overlaps ? 10000 : 0) + (obscures ? 90 : 0);
        if (!best || score < best.score) best = { left: l, top: t, right: r, bottom: b, dx, dy, score };
      }
    }
    return best;
  }

  function layout() {
    cancelAnimationFrame(layoutFrame);
    layoutFrame = requestAnimationFrame(() => {
      mapControls.apply();
      const map = canvas.getBoundingClientRect();
      if (!map.width || !map.height) return;
      const narrow = map.width < 540 || map.height < 340;
      const credits = canvas.querySelector(".leaflet-control-attribution");
      const bounds = {
        width: map.width, height: map.height,
        island: !canvas.classList.contains("zoomed"),
        footer: Math.max(30, (credits?.offsetHeight || 0) + 4),
      };
      const occupied = [
        { left: 0, top: 0, right: map.width > 680 ? 250 : 99, bottom: 55 },
        { left: map.width - (map.width > 680 ? 54 : 82), top: 0, right: map.width, bottom: map.width > 680 ? 90 : 49 },
      ];
      const nodes = [...canvas.querySelectorAll(".guide-pin:not([hidden], .filtered)")];
      for (const node of nodes) node.classList.toggle("compact", narrow && Boolean(node.dataset.pin));
      const pins = nodes.map(node => {
        const anchor = node.getBoundingClientRect();
        const face = node.firstElementChild;
        return {
          node, x: anchor.left - map.left, y: anchor.top - map.top,
          width: face.offsetWidth, height: face.offsetHeight,
        };
      });
      const visible = pins.filter(p => p.x >= 0 && p.x <= map.width && p.y >= 0 && p.y <= map.height);
      for (const pin of pins) {
        const { node } = pin;
        node.classList.toggle("off-map", !visible.includes(pin));
        if (!visible.includes(pin)) continue;
        let box = position(pin, visible, occupied, bounds);
        // Only secondary places can collapse into an icon in crowded areas.
        if (node.dataset.pin && !narrow && box.score > 155) {
          node.classList.add("compact");
          box = position({ ...pin, width: 44, height: 44 }, visible, occupied, bounds);
        }
        occupied.push(box);
        node.classList.add("placed");
        node.style.setProperty("--dx", box.dx + "px");
        node.style.setProperty("--dy", box.dy + "px");
        node.style.setProperty("--angle", Math.atan2(box.dy, box.dx) + "rad");
        node.style.setProperty("--offset", Math.hypot(box.dx, box.dy) + "px");
      }
      highlight(highlighted);
    });
  }

  document.fonts?.ready.then(layout);
  return { marker, nearby, highlight, layout, dismiss };
})();
