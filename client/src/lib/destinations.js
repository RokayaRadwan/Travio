// Destination search (UC-08): places suggested while typing a trip's destination.
// A built-in list, so it works offline and with no maps API key; any other place
// can still be typed in full.
const PLACES = {
  Egypt: [
    "Cairo", "Giza", "Alexandria", "Luxor", "Aswan", "Sharm El Sheikh", "Hurghada", "Dahab", "Marsa Alam",
    "El Gouna", "Siwa", "Fayoum", "Port Said", "Ismailia", "Suez", "Ain Sokhna", "Sahl Hasheesh", "Nuweiba",
    "Taba", "Saint Catherine", "Marsa Matruh", "El Alamein", "Sidi Abdel Rahman", "Ras Sudr", "Safaga",
    "El Quseir", "Abu Simbel", "Kom Ombo", "Edfu", "Bahariya Oasis", "Farafra Oasis", "Dakhla Oasis",
    "Kharga Oasis", "Rosetta", "Tanta", "Mansoura", "Damietta", "Minya", "Asyut", "Sohag", "Qena",
  ],
  "Saudi Arabia": ["Riyadh", "Jeddah", "Mecca", "Medina", "AlUla", "Dammam", "Abha"],
  "United Arab Emirates": ["Dubai", "Abu Dhabi", "Sharjah", "Ras Al Khaimah", "Fujairah"],
  Jordan: ["Amman", "Petra", "Aqaba", "Wadi Rum", "Dead Sea"],
  Lebanon: ["Beirut", "Byblos"],
  Morocco: ["Marrakech", "Casablanca", "Fes", "Chefchaouen", "Tangier", "Agadir", "Rabat", "Essaouira"],
  Tunisia: ["Tunis", "Djerba", "Sousse", "Hammamet"],
  Oman: ["Muscat", "Salalah"],
  Qatar: ["Doha"],
  Bahrain: ["Manama"],
  Kuwait: ["Kuwait City"],
  Türkiye: ["Istanbul", "Antalya", "Cappadocia", "Bodrum", "Izmir", "Ankara", "Trabzon", "Fethiye"],
  Greece: ["Athens", "Santorini", "Mykonos", "Crete", "Rhodes", "Thessaloniki", "Corfu"],
  Cyprus: ["Larnaca", "Paphos", "Limassol"],
  Italy: ["Rome", "Milan", "Venice", "Florence", "Naples", "Amalfi Coast", "Sicily", "Lake Como", "Turin", "Bologna"],
  Spain: ["Barcelona", "Madrid", "Seville", "Valencia", "Malaga", "Granada", "Ibiza", "Mallorca", "Tenerife"],
  Portugal: ["Lisbon", "Porto", "Madeira", "Algarve"],
  France: ["Paris", "Nice", "Lyon", "Marseille", "Bordeaux", "Chamonix", "Strasbourg"],
  "United Kingdom": ["London", "Edinburgh", "Manchester", "Liverpool", "Oxford", "Bath"],
  Ireland: ["Dublin"],
  Netherlands: ["Amsterdam", "Rotterdam"],
  Belgium: ["Brussels", "Bruges"],
  Germany: ["Berlin", "Munich", "Hamburg", "Frankfurt", "Cologne"],
  Switzerland: ["Zurich", "Geneva", "Interlaken", "Lucerne", "Zermatt"],
  Austria: ["Vienna", "Salzburg", "Innsbruck"],
  "Czech Republic": ["Prague"],
  Hungary: ["Budapest"],
  Poland: ["Krakow", "Warsaw"],
  Croatia: ["Dubrovnik", "Split"],
  Montenegro: ["Kotor"],
  Denmark: ["Copenhagen"],
  Sweden: ["Stockholm"],
  Norway: ["Oslo", "Bergen", "Tromsø"],
  Finland: ["Helsinki", "Rovaniemi"],
  Iceland: ["Reykjavik"],
  Russia: ["Moscow", "Saint Petersburg"],
  Georgia: ["Tbilisi", "Batumi"],
  Azerbaijan: ["Baku"],
  Armenia: ["Yerevan"],
  "United States": ["New York", "Los Angeles", "San Francisco", "Las Vegas", "Miami", "Orlando", "Chicago",
    "Washington, D.C.", "Boston", "Honolulu", "Seattle"],
  Canada: ["Toronto", "Vancouver", "Montreal", "Banff"],
  Mexico: ["Mexico City", "Cancún", "Tulum"],
  Cuba: ["Havana"],
  Brazil: ["Rio de Janeiro", "São Paulo"],
  Argentina: ["Buenos Aires"],
  Peru: ["Cusco", "Lima"],
  Chile: ["Santiago"],
  Japan: ["Tokyo", "Kyoto", "Osaka", "Hokkaido"],
  "South Korea": ["Seoul", "Busan", "Jeju"],
  China: ["Beijing", "Shanghai", "Hong Kong"],
  Thailand: ["Bangkok", "Phuket", "Chiang Mai", "Krabi", "Koh Samui"],
  Vietnam: ["Hanoi", "Ho Chi Minh City", "Ha Long Bay", "Da Nang"],
  Indonesia: ["Bali", "Jakarta"],
  Malaysia: ["Kuala Lumpur", "Langkawi", "Penang"],
  Singapore: ["Singapore"],
  Philippines: ["Manila", "Palawan"],
  India: ["New Delhi", "Mumbai", "Goa", "Jaipur", "Agra", "Kerala"],
  "Sri Lanka": ["Colombo", "Kandy"],
  Maldives: ["Malé"],
  Nepal: ["Kathmandu"],
  Kenya: ["Nairobi", "Mombasa", "Maasai Mara"],
  Tanzania: ["Zanzibar", "Kilimanjaro", "Serengeti"],
  "South Africa": ["Cape Town", "Johannesburg"],
  Mauritius: ["Mauritius"],
  Seychelles: ["Mahé"],
  Ethiopia: ["Addis Ababa"],
  Australia: ["Sydney", "Melbourne", "Brisbane", "Gold Coast", "Perth"],
  "New Zealand": ["Auckland", "Queenstown"],
};

// "Alexandria, Egypt"; a city that is also its country is listed once ("Singapore").
export const DESTINATIONS = Object.entries(PLACES).flatMap(([country, cities]) =>
  cities.map((city) => (city === country ? city : `${city}, ${country}`)),
);

// Lower-case without accents, so "cancun" finds "Cancún" and "tromso" finds "Tromsø".
const fold = (text) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ø/g, "o").replace(/ı/g, "i").toLowerCase();
const INDEX = DESTINATIONS.map((place) => ({ place, folded: fold(place) }));

// Up to `limit` places for what was typed: a place starting with it first, then one
// with a word starting with it (a city or the country), then one containing it.
export function searchDestinations(query, limit = 8) {
  const q = fold(query.trim());
  if (q.length < 2) return [];
  const rank = ({ folded }) => {
    if (folded.startsWith(q)) return 0;
    if (folded.split(/[\s,.-]+/).some((word, i, words) => words.slice(i).join(" ").startsWith(q))) return 1;
    if (folded.includes(q)) return 2;
    return -1;
  };
  return INDEX.map((entry) => ({ ...entry, rank: rank(entry) }))
    .filter((entry) => entry.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((entry) => entry.place);
}
