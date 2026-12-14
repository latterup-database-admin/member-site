import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Household map for the Member Directory (OpenStreetMap; no key needed).
// Pins sit on the family's address when they share it in the directory, otherwise on their ZIP area.
// Families close together on screen merge into a numbered circle; clicking it zooms in.
// Clicking a pin opens the family's card.

const US_CENTER = [39.5, -98.35];
const CLUSTER_PX = 44; // families closer than this many screen pixels are grouped

function pinIcon(precision) {
  const exact = precision === "address";
  return L.divIcon({
    className: "",
    iconSize: [26, 34],
    iconAnchor: [13, 33],
    tooltipAnchor: [0, -30],
    html: `<svg width="26" height="34" viewBox="0 0 26 34" aria-hidden="true">
      <path d="M13 33C13 33 2 20.5 2 12.5a11 11 0 0 1 22 0C24 20.5 13 33 13 33z" fill="${exact ? "#001f55" : "#4d6f9a"}" stroke="#fff" stroke-width="2"/>
      <circle cx="13" cy="12.5" r="4.2" fill="#e1a730"/>
    </svg>`,
  });
}

function clusterIcon(n) {
  const size = n < 5 ? 34 : n < 15 ? 40 : 48;
  return L.divIcon({
    className: "",
    iconSize: [size, size],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:#001f55;color:#fff;
      display:flex;align-items:center;justify-content:center;font:800 13px/1 system-ui,sans-serif;cursor:pointer;
      box-shadow:0 0 0 5px rgba(157,196,203,.55),0 2px 6px rgba(0,0,0,.25)">${n}</div>`,
  });
}

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Greedy grouping by on-screen distance at the current zoom.
function groupByScreenDistance(map, households) {
  const zoom = map.getZoom();
  const groups = [];
  households.forEach((h) => {
    const p = map.project([h.map.lat, h.map.lng], zoom);
    const near = groups.find((g) => g.point.distanceTo(p) < CLUSTER_PX);
    if (near) {
      near.items.push(h);
      // keep the group's center at the average of its members
      const k = near.items.length;
      near.point = L.point((near.point.x * (k - 1) + p.x) / k, (near.point.y * (k - 1) + p.y) / k);
    } else {
      groups.push({ point: p, items: [h] });
    }
  });
  return groups.map((g) => ({ ...g, latlng: map.unproject(g.point, zoom) }));
}

export default function DirectoryMap({ households, onOpen }) {
  const hostRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const [ready, setReady] = useState(0);
  const [zoomTick, setZoomTick] = useState(0);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  // Create the map. Each start gets a brand-new inner box, so Leaflet never sees a box it already used
  // (React's development mode and hot reload start effects more than once).
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const el = document.createElement("div");
    el.style.width = "100%";
    el.style.height = "100%";
    host.appendChild(el);

    const map = L.map(el, { center: US_CENTER, zoom: 4, scrollWheelZoom: false, worldCopyJump: true });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noreferrer">Leaflet</a>');
    // Scroll-wheel zoom only after the map is clicked, so the page still scrolls past it.
    map.on("click", () => map.scrollWheelZoom.enable());
    map.on("mouseout", () => map.scrollWheelZoom.disable());
    map.on("zoomend", () => setZoomTick((t) => t + 1));

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    setReady((n) => n + 1);

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => map.invalidateSize()) : null;
    ro?.observe(host);

    return () => {
      ro?.disconnect();
      map.off();
      map.remove();
      el.remove();
      if (mapRef.current === map) {
        mapRef.current = null;
        layerRef.current = null;
      }
    };
  }, []);

  // Fit the map to the families whenever the (filtered) list changes.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const points = households.filter((h) => h.map).map((h) => [h.map.lat, h.map.lng]);
    if (points.length === 1) map.setView(points[0], 10);
    else if (points.length > 1) map.fitBounds(points, { padding: [30, 30], maxZoom: 10 });
    else map.setView(US_CENTER, 4);
    setZoomTick((t) => t + 1);
  }, [households, ready]);

  // Draw pins and numbered circles for the current zoom.
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const located = households.filter((h) => h.map);
    groupByScreenDistance(map, located).forEach((g) => {
      if (g.items.length === 1) {
        const h = g.items[0];
        const where = [h.location?.city, h.location?.state].filter(Boolean).join(", ");
        const marker = L.marker([h.map.lat, h.map.lng], { icon: pinIcon(h.map.precision), title: h.familyName, keyboard: true });
        marker.bindTooltip(
          `<strong>${escapeHtml(h.familyName)}</strong>${where ? `<br>${escapeHtml(where)}` : ""}${
            h.map.precision === "zip" ? '<br><span style="opacity:.7">Approximate (ZIP area)</span>' : ""
          }`,
          { direction: "top" },
        );
        marker.on("click", () => onOpenRef.current?.(h));
        layer.addLayer(marker);
      } else {
        const names = g.items.map((h) => h.familyName);
        const marker = L.marker(g.latlng, { icon: clusterIcon(g.items.length), keyboard: true, title: `${g.items.length} families` });
        marker.bindTooltip(
          `<strong>${g.items.length} families</strong><br>${names.slice(0, 6).map(escapeHtml).join("<br>")}${names.length > 6 ? `<br>and ${names.length - 6} more` : ""}`,
          { direction: "top" },
        );
        marker.on("click", () => {
          const bounds = L.latLngBounds(g.items.map((h) => [h.map.lat, h.map.lng]));
          const samePlace = bounds.getNorthEast().equals(bounds.getSouthWest());
          if (!samePlace && map.getZoom() < 16) {
            map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
            return;
          }
          // Can't be split by zooming (same ZIP area or same building): list the families instead.
          const box = document.createElement("div");
          box.style.cssText = "min-width:180px";
          const title = document.createElement("p");
          title.style.cssText = "margin:0 0 6px;font-weight:800;color:#001f55";
          title.textContent = `${g.items.length} families here`;
          box.appendChild(title);
          g.items.forEach((h) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.textContent = h.familyName;
            btn.style.cssText = "display:block;width:100%;text-align:left;padding:4px 0;font-weight:700;color:#001f55;text-decoration:underline;background:none;border:0;cursor:pointer";
            btn.onclick = () => {
              map.closePopup();
              onOpenRef.current?.(h);
            };
            box.appendChild(btn);
          });
          L.popup({ offset: [0, -10] }).setLatLng(g.latlng).setContent(box).openOn(map);
        });
        layer.addLayer(marker);
      }
    });
  }, [households, ready, zoomTick]);

  return (
    <div
      ref={hostRef}
      role="region"
      aria-label="Map of member families"
      className="relative z-0 h-[65vh] min-h-[420px] w-full overflow-hidden rounded-2xl border border-brand-sand/45 shadow-sm"
    />
  );
}