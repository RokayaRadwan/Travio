// The day's map (FR-24): a numbered pin for each activity whose place was picked
// from the place search, joined by a line in time order. The numbers match the
// ones in the list. OpenStreetMap tiles through Leaflet, so it needs internet.
// Loaded only when a day has pins (Itinerary.jsx imports it lazily).
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./DayMap.css";

const escape = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export default function DayMap({ pins, label }) {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);

  // One Leaflet map for as long as the component is on the page
  useEffect(() => {
    map.current = L.map(box.current, { scrollWheelZoom: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => { map.current.remove(); map.current = null; };
  }, []);

  // Redraw the pins and the route when the day or its activities change
  useEffect(() => {
    layer.current.clearLayers();
    const points = pins.map((p) => [p.lat, p.lng]);
    if (points.length > 1) {
      L.polyline(points, { color: "#0F766E", weight: 3, opacity: 0.8, dashArray: "6 8" }).addTo(layer.current);
    }
    pins.forEach((p) => {
      L.marker([p.lat, p.lng], {
        title: `${p.n}. ${p.name}, ${p.startTime}`,
        icon: L.divIcon({ className: "day-map__pin", html: `<span>${p.n}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] }),
      })
        .bindPopup(`<b>${p.n}. ${escape(p.name)}</b><br>${escape(p.startTime)} · ${escape(p.place)}`)
        .addTo(layer.current);
    });
    if (points.length === 1) map.current.setView(points[0], 15);
    else map.current.fitBounds(points, { padding: [36, 36], maxZoom: 16 });
  }, [pins]);

  return <div ref={box} className="day-map" role="region" aria-label={label} />;
}
