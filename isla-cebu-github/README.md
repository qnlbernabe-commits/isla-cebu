# Isla Cebu

A static travel guide built with JavaScript and [Bootstrap](https://getbootstrap.com/docs/5.3/getting-started/introduction/) from a CDN. It needs an internet connection. Local previews need no build step.

## Deploy with GitHub Pages

1. Create a repository with `main` as the default branch. Choose public visibility for GitHub Free. The site includes the student name and course details in About.
2. In **Settings → Secrets and variables → Actions → New repository secret**, name the secret `GOOGLE_MAPS_KEY`. Paste only the browser key as its value, without quotes or JavaScript. Click **Add secret**.
3. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**. This project already has a workflow.
4. Extract `isla-cebu-github.zip` into a fresh folder. Upload its contents to the root of `main`. Check that `index.html`, `.gitignore` and `.github/workflows/pages.yml` appear in the repository. If the web uploader skips a dotfile, use **Add file → Create new file** with the same path and paste its contents. Keep your local `js/config.js` out of GitHub.
5. Open **Actions → Deploy Isla Cebu**. A successful run shows the website URL in the deploy job. If you added or changed the secret after uploading, choose **Run workflow** on `main`. Check **Island Map** and try **Show route** on the published site.

The workflow runs on pushes to `main` and manual runs on that branch. It creates `js/config.js` in the published site using the repository secret. If the secret is empty, it stops before publishing. The repository does not contain the key, but anyone visiting the site can read it in their browser. Use only a Maps browser key. Never put a private server credential here.

[GitHub Actions secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets) · [GitHub Pages publishing settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Preview

From the project folder, run `python -m http.server 8000 --bind 127.0.0.1` and open [Isla Cebu](http://127.0.0.1:8000/). VS Code Live Server works too. You can also open `index.html` for the keyless preview. Use an HTTP server when testing a website-restricted Google key.

Choose **Explore the Map**. Gold photo labels mark the five main destinations. Hover over one or use Tab to preview the gallery, then click or tap to open the guide. Escape dismisses the preview. Each destination opens a guide alongside the zoomed map with five photos, a visitor summary and three activities. Pick a thumbnail to change the main photo or select the large photo to enlarge it. Zoom out until another main destination comes into view to restore the five island stops.

## Map layers and legend

Open **Layers** on the map. Choose **Standard**, **Satellite** or **Terrain**. Switch street names on for a labeled satellite view. On the island map, filter the gold markers by destination type. Within a guide, use the color legend to show or hide nearby pins. **Show all** restores the full set. Changing layers keeps the current map and drawn route.

The [demo key](https://developers.google.com/maps/documentation/javascript/demo-key) supports the [base map views](https://developers.google.com/maps/documentation/javascript/maptypes). For Street View, open a destination or nearby place and choose **Street View in Google Maps** inside Layers. This [external link](https://developers.google.com/maps/documentation/urls/get-started#street-view-action) opens a panorama near the selected coordinates when Google has coverage. Maps can show a different point or a map if the place has no panorama.

## Nearby places and directions

- Choose a marker or open **Nearby** to see one of 22 local guides with photos and tips. Teal marks sights and tours, blue marks nature, and orange marks food and markets. Distances in this list are measured in a straight line from the main arrival point.
- Try **Magellan’s Cross → Nearby → Basilica Minore del Santo Niño → Get directions**. The planner fills both stops. Tap the swap button for the reverse trip or select Plaza Independencia as the other endpoint.
- **Directions → Nearby trip** connects any two stops in the current guide. Walking is the default for pairs less than 1.5 km apart. Driving is available except on trips to or from the first Kawasan falls viewpoint or the Osmeña summit.
- **Directions → From Cebu** accepts a starting point from the Cebu list and routes to the main arrival point.
- **Show route** requests one route and displays its length and estimated time. Changing stops, reversing a trip and browsing guides do not request a route. **Recenter** reuses the displayed route. **Open in Google Maps** hands the trip off for navigation. The site does not track location in the background.

## School demo

Use [Google’s Maps Demo Key](https://developers.google.com/maps/documentation/javascript/demo-key) for classroom testing. It supports satellite maps and Compute Routes without a billing account. Google currently allows 100 requests per supported API each day. If a quota runs out, that API pauses until the next day.

The local copy reads its browser key from `js/config.js`. The separate preview ZIP `isla-cebu.zip` has a blank copy of that file so the class can try the keyless preview without using your quota. To run the Google version from an extracted ZIP, enter your own demo key in the empty quotes and reload the page. After cloning the source, copy `js/config.example.js` to `js/config.js` first.

For a presentation, open **Island Map → Kawasan Falls → Directions**, choose **Cebu City**, then press **Show route**. A Google result will be labeled **Google Maps**. Recenter reuses the same route. Google limits its demo key to [evaluation and testing](https://cloud.google.com/terms/maps-platform/demo-project-terms).

## Google Maps for production

1. In the [Google Cloud console](https://console.cloud.google.com/), select a project with billing enabled. Enable **Maps JavaScript API** and **Routes API** as described in the [Routes library setup](https://developers.google.com/maps/documentation/javascript/routes/start).
2. Create a dedicated [browser API key](https://developers.google.com/maps/documentation/javascript/get-api-key) for this site. Under application restrictions, select **Websites**. Allow your actual host, for example `https://your-username.github.io/*` for GitHub Pages. Avoid a wildcard that allows every GitHub Pages domain. For local testing, allow `http://127.0.0.1:8000/*` on your development key. Use the actual host and port.
3. Under API restrictions, allow only **Maps JavaScript API** and **Routes API**. The browser can read the key. Follow [Google’s key security guidance](https://developers.google.com/maps/api-security-best-practices). Never use a private server credential in this file.
4. Update the `GOOGLE_MAPS_KEY` repository secret and run **Deploy Isla Cebu** on `main` again.
5. Check for the Google Maps logo and satellite imagery with labels. Try Cebu City to Kawasan Falls. The result should say **Google Maps**. Review usage and set appropriate quotas in your own Cloud project. Map loads and route requests can incur charges.

The site loads a single [hybrid map](https://developers.google.com/maps/documentation/javascript/maptypes) when a map or guide opens. Each press of **Show route** uses [Route.computeRoutes](https://developers.google.com/maps/documentation/javascript/routes/get-a-route). Changing the starting point clears the route. It does not send another request until the visitor asks.

## Keyless preview

If the key is blank or Google Maps fails to initialize, the site uses [Leaflet](https://leafletjs.com/), [EOxCloudless 2016](https://cloudless.eox.at/license-non-commercial) satellite imagery and [EOX Maps](https://maps.eox.at/) road labels. Preview imagery is older and has less detail at close zoom. The public [OSRM demo](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server) is for light non-commercial testing. Use the configured Google services for production. If the active routing service cannot find a route, the guide keeps the written overview and Google Maps link available.

Origins use approximate town centers or transport hubs. Directions to Osmeña Peak end at the visitor center. Directions to Kawasan Falls end at the trail entrance. Confirm boat schedules and trail conditions locally.

## Publish and maintain

For a keyless preview on a different static host, extract `isla-cebu.zip` and keep `index.html` at the site root. Hash links such as `#map` and `#kawasan` work in subdirectories without rewrite rules. Open **About → Terms & privacy** in the site to review the notice. Check [Google Maps display policies](https://developers.google.com/maps/documentation/javascript/policies) before publishing.

| Files | Purpose |
| --- | --- |
| `index.html`, `css/main.css` | Landing page, Bootstrap navigation, saved places and the About dialog with sources |
| `css/map.css` | Map, pins, guide panel, photo viewer and directions |
| `js/spots.js` | Destinations, zoom levels, captions, activities and arrival points |
| `js/nearby.js` | Local places, photos, visitor tips and coordinates grouped by destination |
| `js/origins.js`, `js/routes.js` | 53 cities and towns, four hubs, ferry stops, route notes and [Maps links](https://developers.google.com/maps/documentation/urls/get-started) |
| `js/map-controls.js` | Base map selection, filter legend and Street View links |
| `js/markers.js` | Named map markers, label placement and hover previews |
| `js/map.js` | Shared map state, initialization and recentering |
| `js/google-map.js`, `js/preview-map.js` | Google and keyless map providers |
| `js/planner.js` | Cebu and nearby route forms, swap button and route results |
| `js/app.js` | Navigation, nearby guides, photos and bookmarks |
| `assets/photos/` | Each guide uses `id.webp`, `id-2.webp` through `id-5.webp` plus an `id-sm.webp` thumbnail |

See the [photo credits](docs/photos.md), [opening photograph](docs/hero.md), [travel references](docs/travel.md), [nearby references](docs/nearby.md) and [route sources](docs/origins.md).
