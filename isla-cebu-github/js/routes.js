// Route overviews use familiar road junctions. Google Maps handles individual turns.
function planRoute(origin, spot) {
  const steps = [];
  const ports = [];
  const toBantayan = spot.id === "bantayan";
  let from = origin.name;

  // Start the mainland directions at the first road connection after a crossing.
  if (origin.island === "bantayan" && !toBantayan) {
    steps.push("Take the ferry from Santa Fe Port to Hagnaya Port in San Remigio.");
    ports.push("Santa Fe Port, Bantayan Island, Cebu", "Hagnaya Port, San Remigio, Cebu");
    from = "San Remigio";
  } else if (origin.island === "camotes" || origin.island === "ponson") {
    steps.push(origin.island === "ponson"
      ? "Take a local boat to San Francisco, then the ferry from Consuelo Port to Danao City."
      : "Go to Consuelo Port and take the ferry to Danao City.");
    ports.push("Consuelo Port, San Francisco, Cebu", "Danao City Port, Cebu");
    from = "Danao City";
  } else if (origin.island === "mactan") {
    steps.push(toBantayan ? "Cross the bridge to Mandaue." : "Cross from Mactan toward Cebu City.");
    from = toBantayan ? "Mandaue City" : "Cebu City";
  }

  const farNorth = ["Medellin", "Daanbantayan"].includes(from);
  const northwest = ["San Remigio", "Tabuelan", "Tuburan", "Asturias", "Balamban"].includes(from);
  const westCentral = ["Toledo City", "Pinamungajan", "Aloguinsan"].includes(from);
  const southwest = ["Barili", "Dumanjug", "Ronda", "Alcantara", "Moalboal", "Badian"].includes(from);
  const belowBadian = ["Alegria", "Malabuyoc", "Ginatilan", "Samboan"].includes(from);
  const west = northwest || westCentral || southwest || belowBadian;
  const viaSanRemigio = farNorth || from === "Bogo City";
  const northeast = ["Tabogon", "Borbon", "Sogod", "Catmon", "Carmen", "Danao City",
    "Compostela", "Liloan", "Consolacion"].includes(from);
  const belowDalaguete = ["Alcoy", "Boljoon", "Oslob", "Santander"].includes(from);
  const south = belowDalaguete || ["Dalaguete", "Argao", "Sibonga", "Carcar City", "San Fernando",
    "Naga City", "Minglanilla", "Talisay City"].includes(from);

  if (!toBantayan && spot.id !== "magellan") {
    if (northeast) steps.push("Take Cebu North Road south through Mandaue to Cebu City.");
    if (viaSanRemigio) steps.push("Head to San Remigio on the west coast.");
  }

  if (toBantayan) {
    if (origin.island !== "bantayan") {
      if (from === "San Remigio" || viaSanRemigio) {
        steps.push("Head to Hagnaya Port in San Remigio.");
      } else if (west) {
        steps.push("Follow the west coast north to San Remigio and turn toward Hagnaya Port.");
      } else {
        if (south) steps.push("Take Cebu South Road north to Cebu City.");
        steps.push("Follow Cebu North Road toward Bogo, then head west to Hagnaya Port.");
      }
      steps.push("Take the ferry to Santa Fe Port on Bantayan Island.");
      ports.push("Hagnaya Port, San Remigio, Cebu");
    }
    steps.push(from === "Santa Fe"
      ? "Walk southeast from the town center to Kota Beach."
      : "Head to Santa Fe town center and follow the signs to Kota Beach.");
  } else if (spot.id === "magellan") {
    if (from === "San Remigio" || farNorth) {
      steps.push("Travel via Bogo and follow Cebu North Road south to Cebu City.");
    } else if (northwest) {
      steps.push(from === "Tabuelan"
        ? "Cross to Sogod and follow Cebu North Road south to Cebu City."
        : "Take the Transcentral Highway from Balamban to Cebu City.");
    } else if (westCentral) {
      steps.push("Cross from Toledo to Naga via Uling, then follow Cebu South Road north.");
    } else if (southwest || belowBadian) {
      steps.push("Take the Barili–Carcar road across the island, then head north to Cebu City.");
    } else if (south) {
      steps.push("Follow Cebu South Road north to downtown Cebu City.");
    } else if (from === "Bogo City" || northeast || from === "Mandaue City") {
      steps.push("Follow the main road south toward downtown Cebu City.");
    }
    steps.push(from === "Cebu Pier 1"
      ? "Walk past Plaza Independencia toward the Basilica del Santo Niño."
      : "Head to Plaza Sugbo beside Cebu City Hall.");
    steps.push("Walk to the small pavilion next to the basilica.");
  } else if (spot.id === "osmena") {
    if (west || viaSanRemigio) {
      if (from !== "Alegria") steps.push("Follow the west coast to the highland turnoff in Alegria.");
      steps.push("Arrange a local ride uphill toward the Osmeña Peak visitor center.");
    } else {
      if (from !== "Dalaguete") {
        steps.push(belowDalaguete
          ? "Head north along the east coast to Dalaguete."
          : "Take Cebu South Road along the east coast to Dalaguete.");
      }
      steps.push("Turn inland toward Mantalongon and continue to the Osmeña Peak visitor center.");
    }
    steps.push("Register at the visitor center before starting the summit trail.");
  } else {
    // Moalboal and Matutinao share the southwest coastal road.
    const toBeach = spot.id === "moalboal";
    const stop = toBeach ? "Moalboal town center" : "Matutinao, Badian";
    if (from === "Oslob" || from === "Boljoon" || from === "Santander") {
      steps.push(`Follow the coastal road around Cebu’s southern tip, then head north to ${stop}.`);
    } else if (["Argao", "Dalaguete", "Alcoy"].includes(from)) {
      steps.push("Check local road conditions before crossing from Dalaguete to Badian via Mantalongon.");
      steps.push(`Follow the coast ${toBeach ? "north" : "south"} to ${stop}.`);
    } else if (west || viaSanRemigio) {
      const direction = belowBadian || (from === "Badian" && toBeach) ? "north" : "south";
      if (from !== "Moalboal" || !toBeach) {
        steps.push(`Follow the west coast ${direction} to ${stop}.`);
      }
    } else {
      if (from !== "Carcar City") {
        steps.push(from === "Sibonga"
          ? "Head north to Carcar City."
          : "Take Cebu South Road toward Carcar City.");
      }
      steps.push(`Turn west to Barili, then follow the coast south to ${stop}.`);
    }
    steps.push(toBeach
      ? "From the town center, take Panagsama Road to the beach."
      : "Start the riverside walk at the Kawasan Falls entrance in Matutinao.");
  }

  const walking = (toBantayan && from === "Santa Fe") || (spot.id === "magellan" && from === "Cebu Pier 1");
  return {
    steps, ports, walking, ferry: ports.length > 0,
    mapsUrl: directionsLink(origin, spot, walking ? "walking" : "", ports),
  };
}

function directionsLink(origin, destination, mode, ports = []) {
  const params = new URLSearchParams({
    api: "1",
    origin: `${origin.lat},${origin.lng}`,
    destination: `${destination.lat},${destination.lng}`,
  });
  if (ports.length) params.set("waypoints", ports.join("|"));
  if (mode) params.set("travelmode", mode);
  return `https://www.google.com/maps/dir/?${params}`;
}

// A local trip can run in either direction between any two pins in the same guide.
function planLocalRoute(origin, destination, mode) {
  return {
    ports: [], walking: mode === "walking", ferry: false,
    mapsUrl: directionsLink(origin, destination, mode),
  };
}

// Haversine distance is for browsing. Submitted routes show the provider’s actual distance.
function distanceBetween(a, b) {
  const rad = Math.PI / 180;
  const lat = Math.sin((a.lat - b.lat) * rad / 2);
  const lng = Math.sin((a.lng - b.lng) * rad / 2);
  const h = lat * lat + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * lng * lng;
  return 12742000 * Math.asin(Math.sqrt(h));
}

function formatDistance(meters) {
  return meters < 1000 ? Math.round(meters) + " m" : (meters / 1000).toFixed(1) + " km";
}
