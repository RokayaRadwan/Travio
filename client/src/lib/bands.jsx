import { pickFromId } from "./format";

// Band tint + skyline pairs from MyTrips.dc.html: sand + sea waves,
// sky + mountains, peach + domes. A trip always gets the same pair.
export const BANDS = [
  { tint: "var(--sand)", skyline: <path d="M0 20c30-8 50 8 80 0s50-8 80 0 50 8 80 0 40-8 60-4v34H0z" fill="#0F766E" /> },
  { tint: "var(--sky)", skyline: <path d="M0 50V30l60-26 40 20 50-24 60 28 50-12 40 14v20z" fill="#E8A87C" /> },
  {
    tint: "var(--peach)",
    skyline: <path d="M110 50V36a30 30 0 0 1 60 0v14z M96 50V10l3-8 3 8v40z M178 50V14l3-8 3 8v40z M200 50V40a16 16 0 0 1 32 0v10z" fill="#10252B" />,
  },
];

export const bandFor = (tripId) => BANDS[pickFromId(tripId, BANDS.length)];
