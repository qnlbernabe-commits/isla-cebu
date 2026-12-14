// All HTML templates use local data from spots.js, nearby.js and origins.js.
const byId = (id) => document.getElementById(id);
const number = (index) => String(index + 1).padStart(2, "0");
const photo = (spot, index = 0) => `assets/photos/${spot.id}${index ? "-" + (index + 1) : ""}.webp`;
const thumbnail = (spot) => `assets/photos/${spot.id}-sm.webp`;
const planner = createPlanner();
let currentSpot;
let selectedPlace;

// Bootstrap gallery and menu
function setupGallery() {
  const gallery = byId("gallery");
  const scenes = gallery.querySelector(".carousel-inner");
  for (const [index, spot] of SPOTS.entries()) {
    const image = `<img alt="" src="${thumbnail(spot)}">`;
    byId("destination-menu").insertAdjacentHTML("beforeend", `
      <li><a class="dropdown-item d-flex align-items-center gap-2" href="#${spot.id}">
        ${image} ${spot.name}
      </a></li>`);

    if (index > 0) {
      scenes.insertAdjacentHTML("beforeend", `
        <div class="carousel-item h-100">
          <img class="scene" alt="" src="${photo(spot)}" fetchpriority="low">
        </div>`);
    }
    const preview = index ? thumbnail(spot) : gallery.querySelector(".scene").getAttribute("src");
    byId("thumbnails").insertAdjacentHTML("beforeend", `
      <button class="thumb" data-bs-target="#gallery" data-bs-slide-to="${index}"
              aria-label="Show ${spot.name}" ${index === 0 ? 'aria-current="true"' : ""}>
        <img src="${preview}" alt="">
      </button>`);
  }

  if (window.bootstrap) new bootstrap.Carousel(gallery, { interval: false, touch: true });
  gallery.addEventListener("slide.bs.carousel", ({ to }) => {
    byId("current-number").textContent = number(to);
    byId("slide-progress").style.width = `${(to + 1) * 100 / SPOTS.length}%`;
    byId("scene-title").textContent = SPOTS[to].name;
    byId("scene-link").href = "#" + SPOTS[to].id;
    document.querySelector(".thumb[aria-current]").removeAttribute("aria-current");
    byId("thumbnails").children[to].setAttribute("aria-current", "true");
  });
}

// The guide and both map providers open the same nearby-place detail.
function showSection(section) {
  for (const button of document.querySelectorAll("#spot [aria-controls]")) {
    const panel = byId(button.getAttribute("aria-controls"));
    const active = panel.id === section;
    panel.hidden = !active;
    button.setAttribute("aria-pressed", active);
    button.classList.toggle("active", active);
  }
  if (section !== "planner") planner.refresh();
  const panel = byId("guide-panel");
  // Short screens keep the section tabs visible above the new content.
  panel.scrollTop = section !== "about" && panel.clientHeight < 540
    ? document.querySelector("#spot .nav-underline").offsetTop - 8 : 0;
}

function nearbyMeta(item) {
  const distance = formatDistance(distanceBetween(currentSpot, item));
  return `<i class="bi bi-${item.icon}" aria-hidden="true"></i> ${item.category} · ${distance}`;
}

function setupNearby(spot) {
  const places = NEARBY[spot.id];
  byId("browse-nearby").querySelector("span").textContent = `Explore ${places.length} nearby places`;
  byId("distance-note").textContent = `Straight-line distances from ${spot.arrival}. Choose a place to see photos and directions.`;
  byId("nearby-list").innerHTML = places.map(item => `
    <button type="button" data-nearby="${item.id}" class="checkpoint list-group-item list-group-item-action">
      <img src="assets/photos/${item.image}.webp" loading="lazy" alt="">
      <span><strong>${item.name}</strong><small>${nearbyMeta(item)}</small></span>
      <i class="bi bi-chevron-right" aria-hidden="true"></i>
    </button>`).join("");
  for (const button of byId("nearby-list").children) {
    const id = button.dataset.nearby;
    button.addEventListener("click", () => openNearby(id));
    for (const type of ["pointerenter", "focus"]) {
      button.addEventListener(type, () => islandMap.highlight(id));
    }
    for (const type of ["pointerleave", "blur"]) {
      button.addEventListener(type, () => islandMap.highlight(selectedPlace?.id));
    }
  }
}

function openNearby(id) {
  selectedPlace = NEARBY[currentSpot.id].find(item => item.id === id);
  showSection("nearby");
  mapControls.place(selectedPlace);
  islandMap.highlight(selectedPlace?.id);
  byId("nearby-places").hidden = Boolean(selectedPlace);
  byId("nearby-detail").hidden = !selectedPlace;
  if (!selectedPlace) return;

  const item = selectedPlace;
  const image = byId("nearby-photo").querySelector("img");
  image.src = `assets/photos/${item.image}.webp`;
  image.alt = item.caption;
  byId("nearby-photo").dataset.photo = NEARBY[currentSpot.id].indexOf(item);
  byId("nearby-caption").textContent = item.caption;
  byId("nearby-meta").innerHTML = nearbyMeta(item) + " straight line";
  byId("nearby-title").textContent = item.name;
  byId("nearby-description").textContent = item.description;
  byId("nearby-tip").textContent = item.tip;
  byId("nearby-title").focus({ preventScroll: true });
}

function showAbout() {
  selectedPlace = null;
  islandMap.highlight();
  mapControls.place();
  showSection("about");
}

byId("activities").addEventListener("click", event => {
  const button = event.target.closest("[data-activity]");
  if (button) openNearby(button.dataset.activity);
});
byId("about-tab").addEventListener("click", showAbout);
byId("nearby-tab").addEventListener("click", () => openNearby());
byId("browse-nearby").addEventListener("click", () => openNearby());
byId("nearby-back").addEventListener("click", () => {
  const id = selectedPlace.id;
  openNearby();
  byId("nearby-list").querySelector(`[data-nearby="${id}"]`).focus({ preventScroll: true });
});
byId("nearby-route").addEventListener("click", () => {
  planner.toNearby(selectedPlace);
  showSection("planner");
  byId("local-from").focus({ preventScroll: true });
});
byId("directions-tab").addEventListener("click", () => {
  if (!byId("nearby-detail").hidden && !byId("nearby").hidden) planner.toNearby(selectedPlace);
  showSection("planner");
});
byId("plan-trip").addEventListener("click", () => {
  planner.setLocal(false);
  showSection("planner");
  byId("origin").focus({ preventScroll: true });
});

byId("map-canvas").addEventListener("select-place", event => {
  if (!currentSpot) return;
  if (event.detail === currentSpot.id) showAbout();
  else openNearby(event.detail);
});

// Bookmarks still work for the session if the browser blocks local storage.
const savedKey = "isla-cebu.saved";
function readSaved() {
  try {
    const ids = new Set(JSON.parse(localStorage.getItem(savedKey)));
    return new Set(SPOTS.filter((spot) => ids.has(spot.id)).map((spot) => spot.id));
  } catch {
    return new Set();
  }
}
const saved = readSaved();

function renderSaved() {
  const isSaved = saved.has(currentSpot?.id);
  byId("save-spot").setAttribute("aria-pressed", isSaved);
  byId("save-spot").setAttribute("aria-label", isSaved ? "Remove from saved" : "Save destination");
  byId("save-spot").firstElementChild.className = isSaved ? "bi bi-bookmark-fill" : "bi bi-bookmark";
  byId("saved-count").textContent = saved.size ? `(${saved.size})` : "";

  byId("saved-list").innerHTML = saved.size
    ? SPOTS.filter((spot) => saved.has(spot.id)).map((spot) => `
        <div class="saved-item d-flex align-items-center gap-2">
          <a class="d-flex flex-grow-1 align-items-center gap-3" href="#${spot.id}">
            <img src="${thumbnail(spot)}" alt="">${spot.name}
          </a>
          <button class="btn" data-remove="${spot.id}" aria-label="Remove ${spot.name} from saved">
            <i class="bi bi-bookmark-fill"></i>
          </button>
        </div>`).join("")
    : `<div class="text-center p-4 mt-4">
         <i class="bi bi-bookmark-heart fs-1"></i>
         <h3 class="fs-5 fw-bold mt-3">No saved places yet</h3>
         <p>Open a destination and tap its bookmark to keep it here.</p>
         <a class="btn btn-sun rounded-pill fs-6" href="#map">Explore the Map <i class="bi bi-arrow-right"></i></a>
       </div>`;
}

function toggleSaved(id) {
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  try {
    localStorage.setItem(savedKey, JSON.stringify([...saved]));
  } catch { /* Retain the in-memory selection. */ }
  renderSaved();
}

byId("save-spot").addEventListener("click", () => toggleSaved(currentSpot.id));
byId("saved-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove]");
  if (button) toggleSaved(button.dataset.remove);
  if (event.target.closest("a")) bootstrap.Offcanvas.getInstance(byId("saved")).hide();
});

// A single feature image and a filmstrip keep the guide compact.
function selectPhoto(index) {
  const button = byId("feature-photo");
  const image = button.querySelector("img");
  button.dataset.photo = index;
  image.src = photo(currentSpot, index);
  image.alt = currentSpot.photos[index];
  byId("photo-count").textContent = `${index + 1} / ${currentSpot.photos.length}`;
  for (const thumb of byId("photos").children) {
    thumb.setAttribute("aria-pressed", Number(thumb.dataset.index) === index);
  }
}

byId("photos").addEventListener("click", event => {
  const thumb = event.target.closest("[data-index]");
  if (thumb) selectPhoto(Number(thumb.dataset.index));
});

function showVisitInfo(spot) {
  const rows = [
    ["sun", "Best time", spot.visit.when],
    ["ticket-perforated", "Visit fee", spot.visit.fee],
    ["clock", "Suggested stay", spot.visit.stay],
    ["person-walking", "Difficulty", spot.visit.effort],
  ];
  byId("visit-facts").innerHTML = rows.map(([icon, label, value]) => `
    <div class="col">
      <dt><i class="bi bi-${icon}" aria-hidden="true"></i> ${label}</dt>
      <dd>${value}</dd>
    </div>`).join("");
}

// Both galleries share the Bootstrap photo viewer and its keyboard controls.
let photoIndex = 0;
let album = [];

function showPhoto(index) {
  photoIndex = (index + album.length) % album.length;
  const { src, caption } = album[photoIndex];
  byId("large-photo").src = src;
  byId("large-photo").alt = caption;
  byId("photo-caption").textContent = `${photoIndex + 1} / ${album.length}  ·  ${caption}`;
}

byId("photo-viewer").addEventListener("show.bs.modal", event => {
  album = event.relatedTarget.id === "nearby-photo"
    ? NEARBY[currentSpot.id].map(item => ({ src: `assets/photos/${item.image}.webp`, caption: item.caption }))
    : currentSpot.photos.map((caption, i) => ({ src: photo(currentSpot, i), caption }));
  showPhoto(Number(event.relatedTarget.dataset.photo));
});
byId("photo-viewer").addEventListener("keydown", event => {
  if (event.key === "ArrowLeft") showPhoto(photoIndex - 1);
  if (event.key === "ArrowRight") showPhoto(photoIndex + 1);
});
document.querySelector(".prev-photo").addEventListener("click", () => showPhoto(photoIndex - 1));
document.querySelector(".next-photo").addEventListener("click", () => showPhoto(photoIndex + 1));

function setupPreviews() {
  byId("checkpoints").innerHTML = SPOTS.map(spot => `
    <a href="#${spot.id}" class="checkpoint list-group-item list-group-item-action" data-spot="${spot.id}">
      <img src="${thumbnail(spot)}" alt="">
      <div>
        <strong>${spot.name}</strong>
        <small><i class="bi bi-${spot.icon}"></i> ${spot.category}</small>
      </div>
      <i class="bi bi-arrow-up-right"></i>
    </a>`).join("");

  for (const link of byId("checkpoints").children) {
    const highlight = active => {
      const pin = document.querySelector(`.stop-marker[data-place="${link.dataset.spot}"]`);
      pin?.classList.toggle("highlight", active);
    };
    link.addEventListener("pointerenter", () => highlight(true));
    link.addEventListener("pointerleave", () => highlight(false));
    link.addEventListener("focus", () => highlight(true));
    link.addEventListener("blur", () => highlight(false));
  }
}

// Destination view and hash navigation keep the browser's Back button useful.
function renderSpot(spot) {
  const index = SPOTS.indexOf(spot);
  const previous = SPOTS.at(index - 1);
  const next = SPOTS[(index + 1) % SPOTS.length];
  byId("photos").innerHTML = spot.photos.map((alt, i) => `
    <button type="button" data-index="${i}" aria-label="Show ${alt}">
      <img src="${photo(spot, i)}" alt="">
    </button>`).join("");
  selectPhoto(0);
  showVisitInfo(spot);
  byId("spot-category").textContent = spot.category;
  byId("arrival").innerHTML = `<i class="bi bi-geo-alt-fill"></i> ${spot.arrival}`;
  byId("spot-title").textContent = spot.name;
  byId("spot-location").textContent = spot.location + ", Cebu";
  byId("spot-description").textContent = spot.description;
  byId("activities").innerHTML = spot.activities.map(([name, text, nearby], i) => `
    <li class="d-flex gap-3">
      <span>${number(i)}</span>
      <div>
        <h3>${nearby ? `<button type="button" class="activity-link" data-activity="${nearby}">
          ${name} <i class="bi bi-arrow-up-right" aria-hidden="true"></i>
        </button>` : name}</h3>
        <p>${text}</p>
      </div>
    </li>`).join("");
  byId("visit-tip").textContent = spot.tip;
  byId("tourism-link").href = spot.guide;
  byId("prev-spot").href = "#" + previous.id;
  byId("prev-spot").innerHTML = `<i class="bi bi-arrow-left"></i> ${previous.name}`;
  byId("next-spot").href = "#" + next.id;
  byId("next-spot").innerHTML = `${next.name} <i class="bi bi-arrow-right"></i>`;
  setupNearby(spot);
  planner.open(spot);
  showAbout();
  renderSaved();
}

function showView() {
  const id = location.hash.slice(1);
  if (id === "main") return;
  planner.clear();
  selectedPlace = null;
  window.bootstrap?.Modal.getInstance(byId("photo-viewer"))?.hide();
  currentSpot = SPOTS.find(spot => spot.id === id);
  const view = currentSpot ? "spot" : id === "map" ? "map" : "home";
  document.body.dataset.view = view;
  byId("home").hidden = view !== "home";
  byId("explorer").hidden = view === "home";
  byId("overview").hidden = view !== "map";
  byId("spot").hidden = !currentSpot;
  byId("guide-panel").scrollTop = 0;

  for (const name of ["home", "map", "spot"]) {
    const link = byId(name + "-link");
    if (view === name) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  mapControls.open(currentSpot);
  if (currentSpot) renderSpot(currentSpot);
  if (view === "home") islandMap.cancel();
  else islandMap.show(currentSpot);
  const heading = currentSpot?.name ?? (view === "map" ? "Island Map" : "Discover Cebu");
  document.title = heading + " · Isla Cebu";
  window.scrollTo({ top: 0, behavior: "instant" });
  if (id) byId(currentSpot ? "spot-title" : "main").focus({ preventScroll: true });
}

document.querySelector(".navbar").addEventListener("click", (event) => {
  if (event.target.closest("a, [data-bs-toggle='modal'], [data-bs-toggle='offcanvas']")) {
    window.bootstrap?.Collapse.getInstance(byId("menu"))?.hide();
  }
});

byId("map-canvas").addEventListener("island-overview", () => {
  if (!currentSpot) return;
  // Replace the current guide so Back doesn't immediately reopen it.
  history.replaceState(null, "", "#map");
  showView();
});

setupGallery();
setupPreviews();
renderSaved();
showView();
window.addEventListener("hashchange", showView);
