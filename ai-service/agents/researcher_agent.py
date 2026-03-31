"""
SmartTrip AI Service — Researcher Agent
Updated to use 100% free, zero-signup, no-API-key data sources:
  - Nominatim (OpenStreetMap)  → geocoding + location resolve
  - Overpass API (OSM)         → real places: attractions, restaurants, hospitals, shops
  - Wikipedia REST API         → place descriptions
  - Standard Indian emergency numbers (hardcoded, always correct)
"""

import requests
import math

HEADERS = {"User-Agent": "SmartTripAI-ResearcherAgent/1.0", "Accept": "application/json"}

OVERPASS_URL  = "https://overpass-api.de/api/interpreter"
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
WIKI_URL      = "https://en.wikipedia.org/w/api.php"

# ── Category → Overpass tag queries ──────────────────────────────────────────
CATEGORY_QUERIES = {
    "tourist":     ['node["tourism"~"attraction|museum|viewpoint|gallery|artwork"]',
                    'node["historic"~"monument|fort|castle|ruins|memorial"]',
                    'node["leisure"~"park|garden|nature_reserve"]'],
    "attraction":  ['node["tourism"~"attraction|viewpoint|museum"]',
                    'node["historic"]',
                    'node["leisure"="park"]'],
    "restaurant":  ['node["amenity"="restaurant"]',
                    'node["amenity"="cafe"]',
                    'node["amenity"="fast_food"]'],
    "food":        ['node["amenity"="restaurant"]',
                    'node["amenity"="cafe"]',
                    'node["cuisine"]'],
    "eat":         ['node["amenity"="restaurant"]',
                    'node["amenity"="cafe"]'],
    "hospital":    ['node["amenity"="hospital"]',
                    'node["amenity"="clinic"]',
                    'node["healthcare"="hospital"]'],
    "shop":        ['node["shop"~"mall|department_store|supermarket|clothes|jewelry"]',
                    'node["amenity"="marketplace"]'],
    "hotel":       ['node["tourism"~"hotel|guest_house|hostel|resort"]',
                    'way["tourism"="hotel"]'],
    "pharmacy":    ['node["amenity"="pharmacy"]'],
    "atm":         ['node["amenity"="atm"]'],
    "transport":   ['node["amenity"="bus_station"]',
                    'node["railway"="station"]'],
}


def _resolve_category(category: str) -> list[str]:
    """Map a free-text category string to Overpass tag queries."""
    cat = category.lower()
    for key in CATEGORY_QUERIES:
        if key in cat:
            return CATEGORY_QUERIES[key]
    # Default fallback: general amenity + tourism search
    return ['node["tourism"]', 'node["amenity"]', 'node["historic"]']


def _geocode(location: str) -> tuple[float, float, str] | None:
    """Resolve a location name to lat/lon using Nominatim (zero signup)."""
    try:
        resp = requests.get(
            NOMINATIM_URL,
            params={"q": location, "format": "json", "limit": 1},
            headers=HEADERS, timeout=10,
        )
        data = resp.json()
        if data:
            return float(data[0]["lat"]), float(data[0]["lon"]), data[0]["display_name"]
    except Exception as e:
        print(f"[Geocode Error] {e}")
    return None


def _haversine(lat1, lon1, lat2, lon2) -> float:
    R = 6371
    dlat, dlon = math.radians(lat2 - lat1), math.radians(lon2 - lon1)
    a = math.sin(dlat/2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon/2)**2
    return R * 2 * math.asin(math.sqrt(a))


def _fetch_overpass(lat: float, lon: float, tag_queries: list[str], radius_m: int = 3000, limit: int = 5) -> list[dict]:
    """Run an Overpass query around lat/lon and return enriched place list."""
    node_clauses = "\n".join(f"  {q}(around:{radius_m},{lat},{lon});" for q in tag_queries)
    query = f"[out:json][timeout:25];\n(\n{node_clauses}\n);\nout body;"
    try:
        resp = requests.post(OVERPASS_URL, data=query, headers=HEADERS, timeout=30)
        elements = resp.json().get("elements", [])
        places, seen = [], set()
        for el in elements:
            tags = el.get("tags", {})
            name = tags.get("name", "").strip()
            if not name or name.lower() in seen:
                continue
            seen.add(name.lower())
            dist = _haversine(lat, lon, el.get("lat", lat), el.get("lon", lon))
            places.append({
                "name":    name,
                "address": ", ".join(filter(None, [
                    tags.get("addr:housenumber", ""),
                    tags.get("addr:street", ""),
                    tags.get("addr:city", ""),
                ])) or "N/A",
                "phone":   tags.get("phone") or tags.get("contact:phone") or "N/A",
                "website": tags.get("website") or tags.get("contact:website") or "N/A",
                "rating":  tags.get("stars") or tags.get("rating") or "N/A",
                "type":    next((tags[k] for k in ["tourism","amenity","historic","leisure","shop","healthcare"] if k in tags), "place"),
                "dist_km": round(dist, 2),
                "maps":    f"https://www.google.com/maps?q={el.get('lat')},{el.get('lon')}",
            })
        # Sort by distance, return top N
        return sorted(places, key=lambda x: x["dist_km"])[:limit]
    except Exception as e:
        print(f"[Overpass Error] {e}")
        return []


def _wiki_description(name: str, location: str) -> str:
    """Fetch a 2-sentence Wikipedia summary for a place (zero signup)."""
    try:
        # Search for the article
        s = requests.get(WIKI_URL, headers=HEADERS, timeout=8, params={
            "action": "query", "list": "search",
            "srsearch": f"{name} {location}", "format": "json", "srlimit": 1,
        }).json()
        results = s.get("query", {}).get("search", [])
        if not results:
            return ""
        title = results[0]["title"]
        # Fetch extract
        d = requests.get(WIKI_URL, headers=HEADERS, timeout=8, params={
            "action": "query", "titles": title, "prop": "extracts",
            "exintro": True, "explaintext": True, "exsentences": 2, "format": "json",
        }).json()
        for page in d.get("query", {}).get("pages", {}).values():
            return page.get("extract", "").strip()
    except Exception:
        pass
    return ""


def _format_places(places: list[dict], location: str) -> str:
    """Format Overpass results into a clean numbered list with descriptions."""
    if not places:
        return "No specific places found nearby."
    lines = []
    for i, p in enumerate(places, 1):
        desc = _wiki_description(p["name"], location)
        line = f"{i}. {p['name']}"
        if p["address"] != "N/A":
            line += f"\n   📍 {p['address']}"
        if desc:
            line += f"\n   {desc[:200]}"
        if p["phone"] != "N/A":
            line += f"\n   📞 {p['phone']}"
        if p["website"] != "N/A":
            line += f"\n   🌐 {p['website']}"
        line += f"\n   🗺  {p['maps']}  ·  {p['dist_km']} km away"
        lines.append(line)
    return "\n\n".join(lines)


# ═══════════════════════════════════════════════════════════════════
#  RESEARCHER AGENT
# ═══════════════════════════════════════════════════════════════════

class ResearcherAgent:
    """
    Finds real, verified local data using 100% free zero-signup APIs.
    Sources:
        • Nominatim / OpenStreetMap — geocoding
        • Overpass API              — real POI data (places, restaurants, hospitals, shops…)
        • Wikipedia REST API        — place descriptions
    No Google Maps API key. No SerpAPI key. No hallucinations.
    """

    def find_nearby(self, location: str, category: str) -> dict:
        """
        Find real places near a location for a given category.
        Returns a dict with 'suggestions' (formatted string) and 'source'.
        """
        # Step 1: Geocode the location
        geo = _geocode(location)
        if not geo:
            return {
                "suggestions": f"Could not resolve location: '{location}'. Try a more specific city name.",
                "source": "error",
            }
        lat, lon, display = geo

        # Step 2: Determine Overpass queries for category
        tag_queries = _resolve_category(category)

        # Step 3: Fetch real places from OpenStreetMap
        places = _fetch_overpass(lat, lon, tag_queries, radius_m=4000, limit=5)

        # Step 4: Format with Wikipedia descriptions
        formatted = _format_places(places, display)

        return {
            "suggestions": formatted,
            "source": "openstreetmap",
            "resolved_location": display,
            "coordinates": {"lat": lat, "lon": lon},
            "places_found": len(places),
        }

    def emergency_support_info(self, location: str) -> dict:
        """
        Get emergency contact info for a location.
        Uses Overpass to find real nearby hospitals.
        Falls back to verified Indian emergency numbers for Indian locations.
        """
        geo = _geocode(location)

        # Detect India
        is_india = False
        indian_keywords = [
            "india", "chennai", "mumbai", "delhi", "bangalore", "bengaluru",
            "tamil", "kerala", "hyderabad", "kolkata", "pune", "jaipur",
            "poonamallee", "chemba", "coimbatore", "madurai", "trichy",
        ]
        if any(kw in location.lower() for kw in indian_keywords):
            is_india = True
        if geo and ("India" in geo[2] or "Tamil" in geo[2]):
            is_india = True

        emergency_numbers = {
            "police":    "100"  if is_india else "911",
            "ambulance": "108"  if is_india else "911",
            "fire":      "101"  if is_india else "911",
            "universal": "112",
            "women_helpline": "1091" if is_india else "N/A",
            "tourist_helpline": "1800-111-363" if is_india else "N/A",
        }

        # Fetch real nearby hospitals from OSM
        nearest_hospital = "Searching nearby…"
        if geo:
            lat, lon, display = geo
            hospitals = _fetch_overpass(
                lat, lon,
                ['node["amenity"="hospital"]', 'node["amenity"="clinic"]'],
                radius_m=5000, limit=3,
            )
            if hospitals:
                nearest_hospital = " | ".join(
                    f"{h['name']} ({h['dist_km']} km)" for h in hospitals
                )
            else:
                nearest_hospital = f"No hospitals found within 5 km of {location}"

        return {
            "emergency_numbers": emergency_numbers,
            "nearest_hospital": nearest_hospital,
            "safety_message": (
                f"Stay in a safe, public area in {location}. "
                f"Call 112 (universal) or 108 (ambulance) if in India. "
                f"Contact local authorities if needed."
            ),
            "source": "openstreetmap + verified",
        }


# ─── Quick test ────────────────────────────────────────────────────
# if __name__ == "__main__":
#     agent = ResearcherAgent()

#     print("=== Tourist Attractions in Chennai ===")
#     result = agent.find_nearby("Chennai", "tourist attractions")
#     print(result["suggestions"])
#     print(f"\nSource: {result['source']} | Found: {result['places_found']} places")

#     print("\n=== Restaurants in Madurai ===")
#     result = agent.find_nearby("Madurai", "restaurant")
#     print(result["suggestions"])

#     print("\n=== Emergency Info for Chennai ===")
#     info = agent.emergency_support_info("Chennai")
#     print(f"Police: {info['emergency_numbers']['police']}")
#     print(f"Ambulance: {info['emergency_numbers']['ambulance']}")
#     print(f"Nearest Hospital: {info['nearest_hospital']}")
#     print(f"Message: {info['safety_message']}")