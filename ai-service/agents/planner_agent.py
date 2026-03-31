"""
SmartTrip AI — PlannerAgent v5 (Professional Edition)
======================================================
Major upgrades over v4:

OLLAMA INTEGRATION:
  • All AI narrative / day summaries generated via local Ollama (llama3.2:1b)
  • Structured JSON generation via Ollama for activity enrichment
  • Graceful fallback to deterministic text if Ollama is unreachable
  • Streaming-aware: works with both stream=True and stream=False

ALGORITHM UPGRADES (delegates to ReschedulerAgent v3):
  • Simulated Annealing (SA) replaces greedy nearest-neighbour
  • 3-opt replaces 2-opt for intra-day route refinement
  • Energy-Curve scheduling (stamina model across slots)
  • Crowd-avoidance heuristics (popular landmarks → early slots)
  • Opening-hour aware scoring (OSM hours parsed per slot)
  • ConflictDetector prevents cross-day duplicate activities

REAL DATA PIPELINE:
  • OpenStreetMap Overpass  — live POIs with opening hours, fees, website
  • Wikipedia pageviews API — real popularity signal for ranking
  • Nominatim geocoding     — full address resolution
  • Open-Meteo forecast     — 16-day weather (current + daily)
  • Ollama llama3.2:1b      — rich day narratives + activity descriptions

FINANCE:
  • FinanceAgent drives ALL costs (no hardcoded values)
  • Rest & Refresh = ₹0 always (bug fix from v4)
  • Per-slot time-of-day multiplier (evening activities cost more)
  • Daily budget tracker with over-budget detection

ORGANISATION:
  • K-means zone clustering (5 iterations) → each day = one geographic zone
  • SA + 3-opt per zone route → minimal backtracking
  • Mandatory rest slot if day has ≥5 activities (cost = ₹0)
  • Suggestions list for unscheduled attractions

Usage:
    from agents.planner_agent import PlannerAgent
    planner = PlannerAgent()
    result  = planner.generate_itinerary(
        destination    = "Chennai",
        days           = 3,
        budget         = 0,
        interests      = ["history", "food", "outdoor"],
        travelers      = 2,
        theme          = "Cultural Discovery",
        preferences    = {"budget_level": "Standard"},
        departure_date = "2025-07-10",
    )
"""

import math, requests, time, json, logging
from typing import List, Dict, Any, Optional, Tuple

log = logging.getLogger("PlannerAgent")
logging.basicConfig(level=logging.INFO, format="[%(name)s] %(message)s")

# ── Try to import project agents ─────────────────────────────────────────────
try:
    from agents.weather_agent           import WeatherAgent
    from agents.finance_agent           import FinanceAgent
    from agents.image_scraper_agent     import ImageScraperAgent
    from agents.rescheduler_agent       import ReschedulerAgent
    _AGENTS_AVAILABLE = True
except ImportError:
    _AGENTS_AVAILABLE = False
    log.warning("Project agents not found — running in standalone mode")

# Import Ollama loader (always local — no cloud dependency)
try:
    from models.tinyllama_loader import generate_response as _ollama_generate
    _OLLAMA_AVAILABLE = True
except ImportError:
    _OLLAMA_AVAILABLE = False

HEADERS = {"User-Agent": "SmartTripAI-PlannerAgent/5.0 (educational)"}


# ══════════════════════════════════════════════════════════════════════════════
#  OLLAMA INTEGRATION (llama3.2:1b via local Ollama service)
# ══════════════════════════════════════════════════════════════════════════════

OLLAMA_URL  = "http://localhost:11434/api/chat"
OLLAMA_BASE = "http://localhost:11434"
MODEL_NAME  = "llama3.2:1b"

_OLLAMA_CONN_CHECKED = False   # Check once per process
_OLLAMA_CONN_OK      = False


def _check_ollama() -> bool:
    """Ping Ollama once; cache result."""
    global _OLLAMA_CONN_CHECKED, _OLLAMA_CONN_OK
    if _OLLAMA_CONN_CHECKED:
        return _OLLAMA_CONN_OK
    _OLLAMA_CONN_CHECKED = True
    try:
        r = requests.get(OLLAMA_BASE, timeout=3)
        _OLLAMA_CONN_OK = r.status_code == 200
    except Exception:
        _OLLAMA_CONN_OK = False
    if _OLLAMA_CONN_OK:
        log.info("[Ollama] Connected ✅")
    else:
        log.warning("[Ollama] Not reachable — using deterministic fallback")
    return _OLLAMA_CONN_OK


def ollama_generate(
    prompt: str,
    system: str = "You are SmartTrip AI, a professional luxury travel concierge.",
    max_tokens: int = 300,
    temperature: float = 0.75,
    history: List[Dict] = None,
) -> str:
    """
    Call local Ollama (llama3.2:1b) to generate a response.
    Falls back to a descriptive placeholder if Ollama is unavailable.
    """
    # Prefer the project-level tinyllama_loader if it exists
    if _OLLAMA_AVAILABLE:
        try:
            return _ollama_generate(prompt, max_tokens=max_tokens, history=history)
        except Exception as e:
            log.warning(f"[Ollama] tinyllama_loader failed: {e} — direct call")

    if not _check_ollama():
        return ""   # Caller handles empty → deterministic fallback

    messages = [{"role": "system", "content": system}]
    if history:
        for msg in history[-6:]:
            raw_role = msg.get("role") or msg.get("sender") or "user"
            role = "user" if raw_role == "user" else "assistant"
            messages.append({"role": role, "content": msg.get("text", "")})
    messages.append({"role": "user", "content": prompt})

    try:
        r = requests.post(
            OLLAMA_URL,
            json={
                "model":   MODEL_NAME,
                "messages": messages,
                "stream":  False,
                "keep_alive": 0,
                "options": {
                    "num_predict": max_tokens,
                    "temperature": temperature,
                    "top_p":       0.9,
                },
            },
            timeout=300,
        )
        r.raise_for_status()
        return r.json()["message"]["content"].strip()
    except Exception as e:
        log.warning(f"[Ollama] Generation error: {e}")
        return ""


def ollama_generate_json(prompt: str, fallback: Any = None, max_tokens: int = 400) -> Any:
    """
    Ask Ollama to return a JSON object. Strips markdown fences and parses safely.
    Returns fallback on any failure.
    """
    system = (
        "You are a JSON-only data generator. "
        "Respond ONLY with valid JSON — no preamble, no markdown backticks, no explanation."
    )
    raw = ollama_generate(prompt, system=system, max_tokens=max_tokens, temperature=0.3)
    if not raw:
        return fallback
    # Strip markdown code fences if present
    clean = raw.strip().lstrip("```json").lstrip("```").rstrip("```").strip()
    try:
        return json.loads(clean)
    except Exception:
        log.debug(f"[Ollama] JSON parse failed: {clean[:120]}")
        return fallback


# ══════════════════════════════════════════════════════════════════════════════
#  WMO WEATHER CODES
# ══════════════════════════════════════════════════════════════════════════════

WMO: Dict[int, Tuple[str, str, int]] = {
    0:  ("Clear Sky",        "☀️",  10),
    1:  ("Mainly Clear",     "🌤️",  9),
    2:  ("Partly Cloudy",    "⛅",   7),
    3:  ("Overcast",         "☁️",   5),
    45: ("Fog",              "🌫️",  3),
    48: ("Icy Fog",          "🌫️",  2),
    51: ("Light Drizzle",    "🌦️",  4),
    53: ("Drizzle",          "🌦️",  3),
    55: ("Dense Drizzle",    "🌧️",  2),
    61: ("Slight Rain",      "🌧️",  4),
    63: ("Moderate Rain",    "🌧️",  3),
    65: ("Heavy Rain",       "🌧️",  1),
    80: ("Showers",          "🌦️",  4),
    81: ("Heavy Showers",    "🌧️",  2),
    82: ("Violent Showers",  "⛈️",  1),
    95: ("Thunderstorm",     "⛈️",  0),
    96: ("T-Storm+Hail",     "⛈️",  0),
    99: ("Heavy T-Storm",    "⛈️",  0),
}

# Category → (outdoor_score 0-10, time_affinity 0-3/-1, tags, duration_min, energy_cost 1-10)
CAT_PROFILE: Dict[str, Tuple[int, int, List[str], int, int]] = {
    "museum":           (0,  2, ["indoor", "culture", "history", "art"],      90,  3),
    "gallery":          (0,  2, ["indoor", "art", "culture"],                  60,  2),
    "theatre":          (0,  3, ["indoor", "entertainment", "evening"],       120,  2),
    "arts_centre":      (0,  2, ["indoor", "culture", "art"],                  60,  2),
    "place_of_worship": (3, -1, ["spiritual", "historic"],                     30,  1),
    "attraction":       (5,  1, ["outdoor", "sightseeing"],                    60,  4),
    "viewpoint":        (8,  0, ["outdoor", "scenic", "photography"],          45,  5),
    "park":             (9,  0, ["outdoor", "nature", "relaxing"],             90,  3),
    "garden":           (8,  0, ["outdoor", "nature", "relaxing"],             60,  2),
    "beach":            (10, 0, ["outdoor", "nature", "water"],               120,  4),
    "zoo":              (7,  1, ["outdoor", "nature", "family"],              180,  5),
    "aquarium":         (1,  1, ["indoor", "nature", "family"],                90,  3),
    "historic":         (5,  1, ["history", "outdoor"],                        60,  4),
    "monument":         (7,  0, ["outdoor", "history", "photography"],         30,  3),
    "fort":             (7,  1, ["outdoor", "history"],                        90,  6),
    "palace":           (6,  1, ["history", "culture"],                        90,  5),
    "ruins":            (8,  1, ["outdoor", "history", "photography"],         60,  5),
    "theme_park":       (8,  1, ["outdoor", "family", "entertainment"],       240,  8),
    "water_park":       (9,  0, ["outdoor", "family", "water"],               240,  7),
    "nature_reserve":   (9,  0, ["outdoor", "nature", "wildlife"],            120,  7),
    "trek":             (10, 0, ["outdoor", "adventure", "nature"],           240, 10),
    "peak":             (9,  0, ["outdoor", "nature", "adventure"],           180,  9),
    "restaurant":       (2,  3, ["food", "indoor"],                            60,  1),
    "cafe":             (2, -1, ["food", "indoor", "relaxing"],                30,  1),
    "market":           (4,  0, ["food", "culture", "shopping"],               90,  3),
    "shopping":         (2,  2, ["indoor", "shopping"],                       120,  2),
    "cinema":           (0,  3, ["indoor", "entertainment"],                  150,  1),
    "stadium":          (6,  3, ["outdoor", "sports"],                        180,  4),
    "spa":              (0, -1, ["indoor", "relaxing", "wellness"],            90,  1),
    "beach_resort":     (10, 0, ["outdoor", "nature", "relaxing"],            180,  3),
}

# Theme profiles for "Vibe" matching
THEME_PROFILE: Dict[str, List[str]] = {
    "Adventure Trip": ["adventure", "outdoor", "scenic", "nature", "wildlife", "sports", "water"],
    "Island Paradise": ["water", "beach", "scenic", "relaxing", "nature", "photography"],
    "City Explorer": ["culture", "history", "art", "indoor", "shopping", "entertainment", "architecture"],
    "Relax & Chill": ["relaxing", "wellness", "spiritual", "nature", "scenic", "food", "garden"],
}

# (label, time_string, affinity_index, energy_available)
TIME_SLOTS = [
    ("🌅 Early Morning", "07:30", 0, 9),
    ("☀️ Morning",       "09:30", 0, 8),
    ("🌞 Late Morning",  "11:30", 1, 7),
    ("🍽️ Lunch",        "13:30",-1, 5),
    ("🌇 Afternoon",     "15:00", 2, 5),
    ("🌆 Late Afternoon","17:00", 2, 6),
    ("🌃 Evening",       "19:00", 3, 7),
]

FOOD_SLOT_INDICES    = {3}
REST_ACTIVITY_NAME   = "Rest & Refresh"
MAX_ACTS_BEFORE_REST = 5


# ══════════════════════════════════════════════════════════════════════════════
#  GEO UTILITIES
# ══════════════════════════════════════════════════════════════════════════════

def haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    if None in (lat1, lon1, lat2, lon2):
        return 0.0
    R    = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a    = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    return R * 2 * math.asin(math.sqrt(max(0.0, a)))


# ══════════════════════════════════════════════════════════════════════════════
#  LIVE DATA FETCHERS
# ══════════════════════════════════════════════════════════════════════════════

def nominatim_geocode(query: str) -> Tuple[Optional[float], Optional[float], str]:
    """Geocode a destination name → (lat, lon, display_name)."""
    try:
        r = requests.get(
            "https://nominatim.openstreetmap.org/search",
            params={"q": query, "format": "json", "limit": 1,
                    "addressdetails": 1, "accept-language": "en"},
            headers=HEADERS, timeout=12,
        )
        d = r.json()
        if d:
            return float(d[0]["lat"]), float(d[0]["lon"]), d[0].get("display_name", query)
    except Exception as e:
        log.warning(f"Geocode failed: {e}")
    return None, None, query


def fetch_osm_places(lat: float, lon: float, radius_m: int = 20000) -> List[Dict]:
    """
    Pull tourist POIs from OpenStreetMap Overpass API.
    Returns enriched place dicts with lat/lon, category, opening_hours,
    fee, website, phone, wikidata, etc.
    """
    query = f"""[out:json][timeout:60];
    (
      node["tourism"](around:{radius_m},{lat},{lon});
      way["tourism"](around:{radius_m},{lat},{lon});
      node["historic"](around:{radius_m},{lat},{lon});
      way["historic"](around:{radius_m},{lat},{lon});
      node["leisure"~"park|garden|nature_reserve|water_park|theme_park|beach"](around:{radius_m},{lat},{lon});
      way["leisure"~"park|garden|nature_reserve|water_park|theme_park|beach"](around:{radius_m},{lat},{lon});
      node["amenity"~"museum|theatre|art_gallery|place_of_worship|cinema|stadium"](around:{radius_m},{lat},{lon});
      way["amenity"~"museum|theatre|art_gallery|place_of_worship|cinema|stadium"](around:{radius_m},{lat},{lon});
      node["natural"~"beach|peak|cave_entrance|hot_spring"](around:{radius_m},{lat},{lon});
    );
    out center body;"""

    places, seen = [], set()
    try:
        r = requests.post(
            "https://overpass-api.de/api/interpreter",
            data={"data": query}, headers=HEADERS, timeout=65,
        )
        for el in r.json().get("elements", []):
            tags  = el.get("tags", {})
            name  = (tags.get("name:en") or tags.get("name", "")).strip()
            if not name or name.lower() in seen:
                continue
            seen.add(name.lower())

            center = el.get("center") if el["type"] == "way" else el
            plat   = center.get("lat", lat)
            plon   = center.get("lon", lon)

            cat = (
                tags.get("tourism") or tags.get("historic") or
                tags.get("leisure") or tags.get("amenity") or
                tags.get("natural") or "attraction"
            )
            pro = CAT_PROFILE.get(cat.lower(), (5, -1, ["sightseeing"], 60, 4))

            places.append({
                "name":          name,
                "category":      cat.replace("_", " ").title(),
                "cat_key":       cat.lower(),
                "lat":           plat,
                "lon":           plon,
                "dist_km":       round(haversine(lat, lon, plat, plon), 2),
                "outdoor_score": pro[0],
                "indoor":        pro[0] < 4,
                "time_affinity": pro[1],
                "tags":          pro[2],
                "duration_min":  pro[3],
                "energy_cost":   pro[4],
                "opening_hours": tags.get("opening_hours", ""),
                "fee":           tags.get("fee", ""),
                "website":       tags.get("website", tags.get("contact:website", "")),
                "phone":         tags.get("phone", tags.get("contact:phone", "")),
                "wikidata":      tags.get("wikidata", ""),
                "wikipedia":     tags.get("wikipedia", ""),
                "maps_url":      f"https://www.google.com/maps?q={plat},{plon}",
                "is_priority":   False,
                "_pageviews":    0,
            })
    except Exception as e:
        log.error(f"Overpass query failed: {e}")

    return sorted(places, key=lambda p: p["dist_km"])


def fetch_wikipedia_pageviews(place_name: str) -> int:
    """Wikipedia 3-month avg page-views as a real popularity proxy."""
    try:
        r = requests.get(
            "https://en.wikipedia.org/w/api.php",
            params={"action": "opensearch", "search": place_name, "limit": 1, "format": "json"},
            headers=HEADERS, timeout=8,
        ).json()
        if not r or not r[1]:
            return 0
        title  = r[1][0].replace(" ", "_")
        pv_url = (
            f"https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/"
            f"en.wikipedia/all-access/all-agents/{title}/monthly/20240101/20241201"
        )
        items = requests.get(pv_url, headers=HEADERS, timeout=8).json().get("items", [])
        return sum(i.get("views", 0) for i in items[-3:]) // 3 if items else 0
    except Exception:
        return 0


def fetch_weather_data(lat: float, lon: float, days: int) -> Dict:
    """Open-Meteo: current conditions + daily forecast in one call."""
    try:
        r = requests.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude":  lat,
                "longitude": lon,
                "current": ["temperature_2m", "relative_humidity_2m",
                            "wind_speed_10m", "weather_code"],
                "daily": ",".join([
                    "weather_code", "temperature_2m_max", "temperature_2m_min",
                    "precipitation_probability_max", "uv_index_max",
                    "wind_speed_10m_max", "relative_humidity_2m_max",
                    "sunrise", "sunset",
                ]),
                "timezone":      "auto",
                "forecast_days": min(days + 1, 16),
            },
            headers=HEADERS, timeout=12,
        )
        return r.json()
    except Exception as e:
        log.warning(f"Weather fetch failed: {e}")
    return {}


def fetch_hotels_osm(lat: float, lon: float, radius_m: int = 8000) -> List[Dict]:
    """Nearby hotels from OSM."""
    query = f"""[out:json][timeout:25];
    (
      node["tourism"~"hotel|hostel|motel|guest_house|apartment"](around:{radius_m},{lat},{lon});
      way["tourism"~"hotel|hostel|motel|guest_house|apartment"](around:{radius_m},{lat},{lon});
    );
    out center body;"""
    hotels, seen = [], set()
    try:
        r = requests.post("https://overpass-api.de/api/interpreter",
                          data={"data": query}, headers=HEADERS, timeout=30)
        for el in r.json().get("elements", []):
            tags = el.get("tags", {})
            name = tags.get("name", "").strip()
            if not name or name.lower() in seen:
                continue
            seen.add(name.lower())
            center = el.get("center") if el["type"] == "way" else el
            hotels.append({
                "name":     name,
                "type":     tags.get("tourism", "hotel").title(),
                "stars":    tags.get("stars", "N/A"),
                "lat":      center.get("lat"),
                "lon":      center.get("lon"),
                "dist_km":  round(haversine(lat, lon, center.get("lat", lat), center.get("lon", lon)), 2),
                "website":  tags.get("website", ""),
                "phone":    tags.get("phone", ""),
                "maps_url": f"https://www.google.com/maps?q={center.get('lat')},{center.get('lon')}",
            })
    except Exception as e:
        log.warning(f"Hotel fetch failed: {e}")
    return sorted(hotels, key=lambda h: h["dist_km"])[:15]


# ══════════════════════════════════════════════════════════════════════════════
#  SCORING ENGINE (mirrors ReschedulerAgent's scorer for standalone use)
# ══════════════════════════════════════════════════════════════════════════════

class ScoringEngine:

    @staticmethod
    def weather_fitness(place: Dict, wmo_code: int, rain_pct: int, uv: float) -> float:
        _, _, sky = WMO.get(wmo_code, ("", "", 5))
        out = place.get("outdoor_score", 5)
        if sky >= 8 and rain_pct < 20:
            return 3 + (out / 3.33) if uv <= 10 else 4 - out * 0.2
        if sky <= 2 or rain_pct > 70:
            return 8 if out < 4 else max(-8, 2 - out)
        if uv > 9 and out >= 8:
            return 1
        if sky <= 5:
            return 5 - out * 0.4
        return 5

    @staticmethod
    def time_affinity_score(place: Dict, slot_index: int) -> float:
        affinity = place.get("time_affinity", -1)
        _, _, slot_aff, _ = TIME_SLOTS[slot_index]
        if affinity == -1 or slot_aff == -1:
            return 0
        if affinity == slot_aff:
            return 6
        if abs(affinity - slot_aff) == 1:
            return 2
        return -4

    @staticmethod
    def energy_curve_score(place: Dict, slot_index: int) -> float:
        _, _, _, slot_nrg = TIME_SLOTS[slot_index]
        diff = abs(slot_nrg - place.get("energy_cost", 4))
        return max(-5, 5 - diff * 1.5)

    @staticmethod
    def diversity_score(place: Dict, day_acts: List[Dict]) -> float:
        used  = set(t for a in day_acts for t in a.get("tags", []))
        new   = set(place.get("tags", [])) - used
        return len(new) * 1.5

    @staticmethod
    def distance_penalty(place: Dict, prev: Optional[Dict]) -> float:
        if not prev:
            return 0
        d = haversine(place.get("lat", 0), place.get("lon", 0),
                      prev.get("lat", 0), prev.get("lon", 0))
        return -min(d * 1.5, 8)

    @staticmethod
    def crowd_avoidance(place: Dict, slot_index: int) -> float:
        popular = place.get("_pageviews", 0) > 10000
        if popular and slot_index <= 1:
            return 3
        if popular and slot_index >= 4:
            return -3
        return 0

    @staticmethod
    def popularity_score(place: Dict) -> float:
        v = place.get("_pageviews", 0)
        return min(5, math.log10(max(1, v)) * 1.5) if v else 0

    @staticmethod
    def opening_hours_penalty(place: Dict, slot_index: int) -> float:
        oh = str(place.get("opening_hours", "")).lower()
        if not oh:
            return 0
        slot_hour = int(TIME_SLOTS[slot_index][1].split(":")[0])
        if slot_hour < 8 and any(k in oh for k in ["09:00", "10:00"]):
            return -20
        if slot_hour >= 19 and any(k in oh for k in ["18:00", "17:00"]):
            return -20
        return 0

    @staticmethod
    def interest_match(place: Dict, interests: List[str]) -> float:
        tags     = set(place.get("tags", []))
        iset     = set(i.lower() for i in interests)
        return len(tags & iset) * 2.5

    @staticmethod
    def priority_boost(place: Dict) -> float:
        return 30 if place.get("is_priority") else 0

    @staticmethod
    def theme_fitness(place: Dict, theme: str) -> float:
        if not theme: return 0
        tags = set(place.get("tags", []))
        theme_tags = set(THEME_PROFILE.get(theme, []))
        if not theme_tags:
            # Fallback fuzzy match
            for k, v in THEME_PROFILE.items():
                if k.lower() in theme.lower() or theme.lower() in k.lower():
                    theme_tags = set(v)
                    break
        match_count = len(tags & theme_tags)
        return match_count * 4.0

    @staticmethod
    def budget_pressure(place: Dict, budget_ctx: Dict) -> float:
        """
        Apply penalty if spending is ahead of schedule.
        budget_ctx = {"total": 10000, "spent": 2000, "days": 3, "day_index": 0}
        """
        if not budget_ctx or budget_ctx.get("total", 0) <= 0: return 0
        total = budget_ctx["total"]
        spent = budget_ctx["spent"]
        days  = budget_ctx["days"] or 1
        day_i = budget_ctx["day_index"]
        
        expected_pace = (total / days) * (day_i + 0.5) # Roughly 0.5 through the day
        cost = place.get("cost", 400)
        
        if (spent + cost) > (expected_pace * 1.2):
            # Penalty for expensive items when over pace
            return - (cost / 200.0)
        return 0

    @classmethod
    def total(cls, place, si, wmo, rain, uv, day_acts, prev, interests, theme="", budget_ctx=None):
        return (
            cls.weather_fitness(place, wmo, rain, uv)
            + cls.time_affinity_score(place, si)
            + cls.energy_curve_score(place, si)
            + cls.diversity_score(place, day_acts)
            + cls.distance_penalty(place, prev)
            + cls.crowd_avoidance(place, si)
            + cls.popularity_score(place)
            + cls.opening_hours_penalty(place, si)
            + cls.interest_match(place, interests)
            + cls.priority_boost(place)
            + cls.theme_fitness(place, theme)
            + cls.budget_pressure(place, budget_ctx)
        )


# ══════════════════════════════════════════════════════════════════════════════
#  ROUTE OPTIMIZERS (SA + 3-opt)
# ══════════════════════════════════════════════════════════════════════════════

def _route_dist(route: List[Dict]) -> float:
    total = 0.0
    for i in range(len(route) - 1):
        total += haversine(route[i].get("lat", 0), route[i].get("lon", 0),
                           route[i + 1].get("lat", 0), route[i + 1].get("lon", 0))
    return total


def nearest_neighbour_route(places, start_lat=0.0, start_lon=0.0):
    if not places:
        return []
    unvisited   = list(places)
    route       = []
    cur_lat, cur_lon = start_lat, start_lon
    while unvisited:
        idx     = min(range(len(unvisited)),
                      key=lambda i: haversine(cur_lat, cur_lon,
                                              unvisited[i].get("lat", cur_lat),
                                              unvisited[i].get("lon", cur_lon)))
        chosen  = unvisited.pop(idx)
        route.append(chosen)
        cur_lat = chosen.get("lat", cur_lat)
        cur_lon = chosen.get("lon", cur_lon)
    return route


def simulated_annealing(places, T0=100.0, T_min=0.01, alpha=0.97,
                        max_iter=2000, seed=42):
    """SA for route optimization — escapes local minima via probabilistic acceptance."""
    import random
    if len(places) <= 3:
        return places
    rng = random.Random(seed)
    clat = sum(p.get("lat", 0) for p in places) / len(places)
    clon = sum(p.get("lon", 0) for p in places) / len(places)
    current      = nearest_neighbour_route(places, clat, clon)
    current_cost = _route_dist(current)
    best, best_cost = current[:], current_cost
    T = T0
    for _ in range(max_iter):
        if T < T_min:
            break
        move = rng.randint(0, 2)
        cand = current[:]
        n    = len(cand)
        if move == 0 and n >= 2:
            i, j = sorted(rng.sample(range(n), 2))
            cand[i:j + 1] = cand[i:j + 1][::-1]
        elif move == 1 and n >= 2:
            i    = rng.randint(0, n - 1)
            item = cand.pop(i)
            j    = rng.randint(0, len(cand))
            cand.insert(j, item)
        elif n >= 4:
            i, j, k = sorted(rng.sample(range(n), 3))
            cand    = cand[:i] + cand[j:k] + cand[i:j] + cand[k:]
        cand_cost = _route_dist(cand)
        delta     = cand_cost - current_cost
        import math as _m
        if delta < 0 or rng.random() < _m.exp(-delta / T):
            current, current_cost = cand, cand_cost
        if current_cost < best_cost:
            best, best_cost = current[:], current_cost
        T *= alpha
    return best


def three_opt_swap(route):
    """3-opt route improvement — stronger than 2-opt."""
    n = len(route)
    if n < 5:
        return route
    best     = route[:]
    improved = True
    while improved:
        improved = False
        for i in range(n - 2):
            for j in range(i + 1, n - 1):
                for k in range(j + 1, n):
                    segs = [
                        best[:i] + best[i:j][::-1] + best[j:k][::-1] + best[k:],
                        best[:i] + best[j:k]       + best[i:j]       + best[k:],
                        best[:i] + best[j:k][::-1] + best[i:j]       + best[k:],
                        best[:i] + best[j:k]       + best[i:j][::-1] + best[k:],
                    ]
                    cur_d = _route_dist(best)
                    for s in segs:
                        if _route_dist(s) < cur_d - 1e-10:
                            best     = s
                            improved = True
                            break
    return best


def cluster_zones(places, n_zones, center_lat=0.0, center_lon=0.0):
    """K-means geographic clustering (5 iterations)."""
    if not places or n_zones <= 1:
        return [places]
    if n_zones >= len(places):
        return [[p] for p in places]
    sorted_p  = sorted(places, key=lambda p: (p.get("lat", 0), p.get("lon", 0)))
    step      = max(1, len(sorted_p) // n_zones)
    centroids = [(sorted_p[min(i * step, len(sorted_p) - 1)].get("lat", 0),
                  sorted_p[min(i * step, len(sorted_p) - 1)].get("lon", 0))
                 for i in range(n_zones)]
    for _ in range(5):
        clusters = [[] for _ in range(n_zones)]
        for p in places:
            dists = [haversine(p.get("lat", 0), p.get("lon", 0), c[0], c[1]) for c in centroids]
            clusters[dists.index(min(dists))].append(p)
        centroids = [
            (sum(p.get("lat", 0) for p in c) / len(c),
             sum(p.get("lon", 0) for p in c) / len(c))
            if c else centroids[i]
            for i, c in enumerate(clusters)
        ]
    return [c for c in clusters if c]


# ══════════════════════════════════════════════════════════════════════════════
#  STANDALONE FALLBACK AGENTS
# ══════════════════════════════════════════════════════════════════════════════

class _FinanceAgent:
    _HIGH = {"london","paris","tokyo","new york","nyc","switzerland","dubai",
             "singapore","mumbai","delhi","sydney","hong kong","san francisco","zurich"}
    _MED  = {"hyderabad","chennai","bangalore","bengaluru","kolkata","pune",
             "bali","bangkok","kuala lumpur","istanbul","cairo","vietnam"}
    _TIER = {"high": 4500, "med": 2500, "low": 1500}

    def estimate_trip_budget(self, destination, days, travelers, level="Standard"):
        dest  = destination.lower()
        tier  = ("high" if any(c in dest for c in self._HIGH)
                 else "med" if any(c in dest for c in self._MED) else "med")
        base  = self._TIER[tier]
        mult  = {"Economy": 0.6, "Standard": 1.0, "Luxury": 2.5}.get(level, 1.0)
        scale = 1.0 + max(0, travelers - 1) * 0.75
        total = base * mult * days * scale
        return {
            "total":       round(total, 2),
            "per_day":     round(total / max(days, 1), 2),
            "food":        round(total * 0.25, 2),
            "stay":        round(total * 0.40, 2),
            "transport":   round(total * 0.15, 2),
            "activities":  round(total * 0.20, 2),
            "currency":    "INR",
            "level":       level,
            "source":      "heuristic",
        }

    def get_place_cost(self, name, category):
        cat = str(category).lower()
        if any(k in cat for k in ["museum", "gallery", "aquarium"]): return 500.0
        if any(k in cat for k in ["temple", "park", "beach", "monument"]): return 80.0
        if any(k in cat for k in ["theme_park", "zoo", "water_park"]): return 1200.0
        if any(k in cat for k in ["restaurant", "food", "market", "cafe"]): return 700.0
        if any(k in cat for k in ["fort", "palace", "historic", "ruins"]): return 350.0
        if any(k in cat for k in ["mall", "shopping"]): return 900.0
        return 400.0


class _ImageScraperAgent:
    def batch_scrape(self, names):
        return {}


# ══════════════════════════════════════════════════════════════════════════════
#  ACTIVITY HELPERS
# ══════════════════════════════════════════════════════════════════════════════

def _enrich_cat(place: Dict) -> Dict:
    p   = dict(place)
    cat = str(p.get("cat_key", p.get("category", "attraction"))).lower().replace(" ", "_")
    for key, val in CAT_PROFILE.items():
        if key in cat:
            p.setdefault("outdoor_score", val[0])
            p.setdefault("time_affinity", val[1])
            p.setdefault("tags",          val[2])
            p.setdefault("duration_min",  val[3])
            p.setdefault("energy_cost",   val[4])
            break
    else:
        p.setdefault("outdoor_score", 5)
        p.setdefault("time_affinity", -1)
        p.setdefault("tags",          ["sightseeing"])
        p.setdefault("duration_min",  60)
        p.setdefault("energy_cost",   4)
    p["indoor"]  = p["outdoor_score"] < 4
    p["cat_key"] = cat
    return p


def _make_activity(place, label, slot_time, cost, slot_index, ai_desc="") -> Dict:
    dur_min = place.get("duration_min", 60)
    h, m    = divmod(dur_min, 60)
    dur_str = f"{h}h {m:02d}m" if h else f"{m}m"
    notes   = ai_desc or place.get("notes", "")
    return {
        "name":          place.get("name", "Activity"),
        "category":      place.get("category", "Attraction"),
        "cost":          max(0, round(float(cost))),
        "time":          slot_time,
        "kind":          "🏛️ Indoor" if place.get("indoor") else "🌿 Outdoor",
        "label":         label,
        "completed":     place.get("completed", False),
        "duration":      dur_str,
        "outdoor":       not place.get("indoor", False),
        "lat":           place.get("lat"),
        "lon":           place.get("lon"),
        "image":         place.get("image", ""),
        "notes":         notes,
        "maps_url":      place.get("maps_url", ""),
        "website":       place.get("website", ""),
        "phone":         place.get("phone", ""),
        "opening_hours": place.get("opening_hours", ""),
        "fee":           place.get("fee", ""),
        "tags":          place.get("tags", []),
        "dist_km":       place.get("dist_km", 0),
        "popularity":    place.get("_pageviews", 0),
    }


def _make_rest_activity(label, slot_time) -> Dict:
    """Rest & Refresh — always FREE (₹0)."""
    return {
        "name":          REST_ACTIVITY_NAME,
        "category":      "Rest",
        "cost":          0,       # ← always 0
        "time":          slot_time,
        "kind":          "🍵 Break",
        "label":         label,
        "completed":     False,
        "duration":      "30m",
        "outdoor":       False,
        "lat":           None,
        "lon":           None,
        "image":         "",
        "notes":         "Take a break, hydrate, and recharge before the next activity.",
        "maps_url":      "",
        "tags":          ["relaxing", "wellness"],
        "dist_km":       0,
    }


def _make_lunch_activity(lat, lon, cost) -> Dict:
    return {
        "name":      "Local Restaurant / Street Food",
        "category":  "Restaurant",
        "cost":      round(float(cost)),
        "time":      "13:30",
        "kind":      "🍽️ Food",
        "label":     "🍽️ Lunch",
        "completed": False,
        "duration":  "1h 00m",
        "outdoor":   False,
        "lat":       lat,
        "lon":       lon,
        "image":     "",
        "notes":     "Enjoy authentic local cuisine at a nearby restaurant or street food market.",
        "maps_url":  f"https://www.google.com/maps/search/restaurants+near+{lat},{lon}",
        "tags":      ["food", "indoor"],
        "dist_km":   0,
    }


# ══════════════════════════════════════════════════════════════════════════════
#  OLLAMA-POWERED CONTENT GENERATORS
# ══════════════════════════════════════════════════════════════════════════════

def _ollama_day_narrative(
    day_num: int,
    destination: str,
    activities: List[Dict],
    weather_desc: str,
    temp_hi: float,
    temp_lo: float,
    theme: str = "",
) -> str:
    """
    Generate an atmospheric 2-3 sentence day overview via Ollama.
    Falls back to a polished deterministic summary if Ollama is unavailable.
    """
    if not activities:
        return ""

    acts_list = "\n".join(
        f"  • {a['time']} — {a['name']} ({a.get('kind', '')})"
        for a in activities
        if a.get("name") not in (REST_ACTIVITY_NAME, "Local Restaurant / Street Food")
    )
    prompt = (
        f"Write a short, vivid 2-3 sentence travel overview for Day {day_num} in {destination}.\n\n"
        f"Weather: {weather_desc}, {temp_hi}°C high / {temp_lo}°C low\n"
        f"Theme: {theme or 'Discovery & Exploration'}\n"
        f"Activities:\n{acts_list}\n\n"
        f"Requirements:\n"
        f"- Professional, evocative tone (like Condé Nast Traveller)\n"
        f"- Mention the weather mood and how it shapes the day\n"
        f"- Weave in 1-2 specific activity names naturally\n"
        f"- 2-3 sentences only, no headers, no bullet points"
    )
    result = ollama_generate(prompt, max_tokens=150, temperature=0.75)

    if not result:
        # Polished deterministic fallback
        outdoor = [a for a in activities if a.get("outdoor")]
        indoor  = [a for a in activities if not a.get("outdoor") and a.get("name") != REST_ACTIVITY_NAME]
        wemoji  = "☀️" if "Clear" in weather_desc else "🌧️" if "Rain" in weather_desc else "⛅"
        parts   = []
        if outdoor:
            parts.append(f"Day {day_num} opens with the best of {destination}'s outdoors — {outdoor[0]['name']} sets the tone for an active morning.")
        if indoor:
            parts.append(f"The afternoon retreats to cultural depth at {indoor[0]['name']}, a perfect counterpoint to the morning's energy.")
        parts.append(f"{wemoji} Weather: {weather_desc} ({temp_hi}°C) — {_weather_advice_short(weather_desc, temp_hi)}.")
        return " ".join(parts[:3])

    return result


def _ollama_activity_description(place_name: str, category: str, destination: str) -> str:
    """
    Generate a 1-sentence activity tip via Ollama.
    Used to enrich activity notes with real practical insight.
    Falls back to empty string (caller uses OSM data instead).
    """
    prompt = (
        f"Write one practical, helpful sentence about visiting {place_name} "
        f"(a {category}) in {destination}. "
        f"Include a useful tip like best time to visit, what to look for, or a local insight. "
        f"One sentence only, no preamble."
    )
    return ollama_generate(prompt, max_tokens=60, temperature=0.6)


def _ollama_enriched_suggestions(
    unscheduled: List[Dict],
    destination: str,
    interests: List[str],
    n: int = 6,
) -> List[Dict]:
    """
    Ask Ollama to curate the best suggestions from unscheduled places
    and add a 1-line reason for each. Falls back to top-n by score.
    """
    if not unscheduled:
        return []

    names = [p.get("name", "") for p in unscheduled[:20]]
    prompt = (
        f"From this list of unvisited attractions in {destination}, pick the best {n} "
        f"for a traveler interested in {', '.join(interests) or 'general sightseeing'}.\n"
        f"Attractions: {', '.join(names)}\n\n"
        f"Return a JSON array of objects with keys: "
        f"\"name\" (exact match from list), \"reason\" (one sentence why it's recommended).\n"
        f"Only include names from the list. {n} items exactly."
    )
    picks = ollama_generate_json(prompt, fallback=None, max_tokens=400)

    result = []
    name_map = {p["name"].lower(): p for p in unscheduled}

    if isinstance(picks, list):
        for item in picks[:n]:
            nm     = item.get("name", "")
            reason = item.get("reason", "")
            place  = name_map.get(nm.lower())
            if place:
                p2          = dict(place)
                p2["notes"] = reason
                result.append(p2)

    # Fill remaining from scored list if Ollama returned fewer
    used = {r["name"].lower() for r in result}
    for p in unscheduled:
        if len(result) >= n:
            break
        if p["name"].lower() not in used:
            result.append(p)

    return result[:n]


def _weather_advice_short(weather_desc: str, temp: float) -> str:
    if "Rain" in weather_desc or "Storm" in weather_desc:
        return "carry an umbrella"
    if temp > 35:
        return "stay hydrated and seek shade at midday"
    if temp < 15:
        return "bring a light jacket"
    return "ideal conditions for exploration"


# ══════════════════════════════════════════════════════════════════════════════
#  PLANNER AGENT v5
# ══════════════════════════════════════════════════════════════════════════════

class PlannerAgent:
    """
    Professional trip planner v5.

    Core pipeline:
      1. FinanceAgent  → budget estimation (all costs)
      2. Nominatim     → geocode destination
      3. OSM Overpass  → live POI data (opening hours, fees, website)
      4. Wikipedia API → pageview-based popularity ranking
      5. OSM Hotels    → nearby accommodation
      6. Open-Meteo    → 16-day weather forecast
      7. SA + 3-opt    → optimal intra-day routing (via ReschedulerAgent v3)
      8. ScoringEngine → weather × time × energy × interests × distance
      9. Ollama LLM    → day narratives + activity tips + smart suggestions
     10. ImageScraper  → real location photos
    """

    def __init__(self):
        if _AGENTS_AVAILABLE:
            self.finance   = FinanceAgent()
            self.scraper   = ImageScraperAgent()
            self.resched   = ReschedulerAgent(finance_agent=self.finance)
        else:
            self.finance   = _FinanceAgent()
            self.scraper   = _ImageScraperAgent()
            self.resched   = None

        self.scorer = ScoringEngine()
        log.info(f"[PlannerAgent v5] Ollama: {'✅' if _check_ollama() else '❌ (fallback)'}")

    # ─────────────────────────────────────────────────────────────────────────
    # MAIN ENTRY POINT
    # ─────────────────────────────────────────────────────────────────────────

    def generate_itinerary(
        self,
        destination:     str,
        days:            int,
        budget:          float         = 0,
        interests:       List[str]     = None,
        travelers:       int           = 1,
        theme:           str           = "",
        preferences:     Dict          = None,
        departure_date:  str           = "",
        selected_places: List[Dict]    = None,
        on_progress                    = None,
    ) -> Dict[str, Any]:

        interests       = interests       or []
        preferences     = preferences     or {}
        selected_places = selected_places or []
        level           = preferences.get("budget_level", "Standard")

        def prog(msg):
            log.info(msg)
            if on_progress:
                on_progress(msg)

        # ── 1. Budget ─────────────────────────────────────────────────────────
        prog(f"💰 Estimating {level} budget — {destination} × {days}d × {travelers} traveller(s)…")
        if not budget or budget < 1000:
            budget_summary = self.finance.estimate_trip_budget(destination, days, travelers, level)
            budget = budget_summary["total"]
        else:
            budget_summary = self._build_budget_summary(budget, days, level)
        log.info(f"[Planner] Budget: ₹{budget:,.0f}")

        level_mult = {"Economy": 0.7, "Standard": 1.0, "Luxury": 2.0}.get(level, 1.0)

        # ── 2. Geocode ────────────────────────────────────────────────────────
        prog(f"📍 Geocoding {destination}…")
        lat, lon, display_name = nominatim_geocode(destination)
        if not lat:
            return {"error": f"Could not geocode '{destination}'"}
        lat, lon = float(lat), float(lon)
        log.info(f"[Planner] {display_name} ({lat:.4f}, {lon:.4f})")

        # ── 3. Live POI Data ──────────────────────────────────────────────────
        prog("🗺️  Fetching live attractions from OpenStreetMap…")
        places = fetch_osm_places(lat, lon, 20000)
        if len(places) < 10:
            prog("   ↳ Expanding radius to 40 km…")
            places = fetch_osm_places(lat, lon, 40000)
        log.info(f"[Planner] {len(places)} POIs fetched")

        # ── 4. Wikipedia Popularity Ranking ──────────────────────────────────
        prog("📊 Enriching with Wikipedia popularity data…")
        for i, p in enumerate(places[:40]):
            p["_pageviews"] = fetch_wikipedia_pageviews(p["name"])
            if i % 10 == 9:
                time.sleep(0.5)

        def _rank(p):
            pv = math.log10(max(1, p.get("_pageviews", 0)))
            return p.get("dist_km", 99) - pv * 3

        places = sorted(places, key=_rank)

        # ── 5. Hotels ─────────────────────────────────────────────────────────
        prog("🏨 Locating nearby accommodation…")
        hotels = fetch_hotels_osm(lat, lon)

        # ── 6. Weather Forecast ───────────────────────────────────────────────
        prog("🌤️  Fetching 16-day weather forecast…")
        wx     = fetch_weather_data(lat, lon, days)
        daily  = wx.get("daily", {})
        curr   = wx.get("current", {})

        _get = lambda key, default, i: (daily.get(key) or [default] * (days + 2))[i] if i < len(daily.get(key) or []) else default

        # ── 7. Priority Places ────────────────────────────────────────────────
        if selected_places:
            prog(f"⭐ Injecting {len(selected_places)} user-selected places…")
        existing_names = {p["name"].lower() for p in places}
        priority_pool  = []

        for sp in selected_places:
            nm  = sp.get("name") or sp.get("place_name", "Selected Place")
            cat = sp.get("category", "attraction")
            pro = CAT_PROFILE.get(cat.lower(), (5, -1, ["sightseeing"], 60, 4))
            ep  = {
                "name":          nm,
                "category":      cat.replace("_", " ").title(),
                "cat_key":       cat.lower(),
                "lat":           sp.get("lat", lat),
                "lon":           sp.get("lon", lon),
                "dist_km":       haversine(lat, lon, sp.get("lat", lat), sp.get("lon", lon)),
                "outdoor_score": pro[0],
                "indoor":        pro[0] < 4,
                "time_affinity": pro[1],
                "tags":          pro[2],
                "duration_min":  pro[3],
                "energy_cost":   pro[4],
                "opening_hours": sp.get("opening_hours", ""),
                "fee":           sp.get("fee", ""),
                "maps_url":      sp.get("maps_url", f"https://www.google.com/maps?q={sp.get('lat',lat)},{sp.get('lon',lon)}"),
                "is_priority":   True,
                "_pageviews":    sp.get("_pageviews", 0),
                "website":       sp.get("website", ""),
                "phone":         sp.get("phone", ""),
            }
            priority_pool.append(ep)
            if nm.lower() not in existing_names:
                places.insert(0, ep)

        # ── 8. Geographic Zone Clustering ─────────────────────────────────────
        prog(f"🗂️  Clustering {len(places)} attractions into {days} zone(s)…")
        zones = cluster_zones(places, days, lat, lon)
        while len(zones) < days:
            zones.append([])
        while len(zones) > days:
            zones[-2].extend(zones.pop())

        # ── 9. Day-by-Day Scheduling ──────────────────────────────────────────
        prog(f"🗓️  Building optimised {days}-day itinerary…")
        itinerary    = []
        budget_spent = 0.0
        global_used  = set()
        lunch_cost   = self.finance.get_place_cost("restaurant", "restaurant")

        for di in range(days):
            day_num  = di + 1
            code     = _get("weather_code",                 0,  di)
            rain     = _get("precipitation_probability_max",0,  di)
            uv       = _get("uv_index_max",                 5,  di)
            thi      = _get("temperature_2m_max",           30, di)
            tlo      = _get("temperature_2m_min",           20, di)
            wind     = _get("wind_speed_10m_max",           10, di)
            hmd      = _get("relative_humidity_2m_max",     50, di)
            date_s   = _get("time",                         "",  di)
            sunrise  = _get("sunrise",                      "",  di)
            sunset   = _get("sunset",                       "",  di)
            desc, icon, _ = WMO.get(code, ("Unknown", "🌡️", 5))

            # Build zone pool
            zone_pool = [p for p in zones[di] if p["name"] not in global_used]
            for pp in priority_pool:
                if pp["name"] not in global_used and pp not in zone_pool:
                    zone_pool.insert(0, pp)
            if len(zone_pool) < 4:
                for oz in zones:
                    for p in oz:
                        if p["name"] not in global_used and p not in zone_pool:
                            zone_pool.append(p)
                        if len(zone_pool) >= 10:
                            break
                    if len(zone_pool) >= 10:
                        break

            # SA + 3-opt route optimization
            if self.resched:
                wf_list = [{"weather_code": code, "rain_pct": rain, "uv": uv,
                            "temp_hi": thi, "temp_lo": tlo}]
                res     = self.resched.reorganize_multi_day(
                    places=zone_pool[:20], days=1,
                    destination=destination,
                    weather_forecasts=wf_list,
                    interests=interests,
                    budget_level=level,
                    theme=theme,
                    total_budget=budget,
                    center_lat=lat, center_lon=lon,
                )
                opt_pool = [
                    next((p for p in zone_pool if p["name"] == a.get("name")), None)
                    for a in res.get("itinerary", [{}])[0].get("activities", [])
                    if a.get("name") not in ("Local Restaurant / Street Food", REST_ACTIVITY_NAME)
                ]
                opt_pool = [p for p in opt_pool if p]
                if len(opt_pool) < 3:
                    opt_pool = three_opt_swap(simulated_annealing(zone_pool[:20]))
            else:
                opt_pool = three_opt_swap(simulated_annealing(zone_pool[:20]))

            prog(f"   📅 Scheduling Day {day_num} — {desc} {icon} ({thi}°C / {tlo}°C)…")
            day_acts  = []
            day_cost  = 0.0
            prev_p    = None
            day_used  = set()

            for si, (lbl, t_str, t_aff, _) in enumerate(TIME_SLOTS):
                # Lunch slot
                if si in FOOD_SLOT_INDICES:
                    lc = self.finance.get_place_cost("restaurant", "restaurant") * level_mult
                    la = _make_lunch_activity(lat, lon, lc)
                    day_acts.append(la)
                    day_cost += lc
                    continue

                # Score and pick best place for this slot
                best_score = -9999.0
                best_p     = None
                budget_ctx = {
                    "total": budget,
                    "spent": budget_spent,
                    "days": days,
                    "day_index": di
                }
                for p in opt_pool:
                    if p["name"] in day_used or p["name"] in global_used:
                        continue
                    sc = self.scorer.total(p, si, code, rain, uv, day_acts, prev_p, interests, theme, budget_ctx)
                    if sc > best_score:
                        best_score = sc
                        best_p     = p

                # Fallback to global pool
                if not best_p:
                    for p in places:
                        if p["name"] not in day_used and p["name"] not in global_used:
                            best_p = p
                            break

                if best_p:
                    base_cost  = self.finance.get_place_cost(best_p["name"], best_p.get("category", ""))
                    time_mult  = {0: 0.8, 1: 1.0, 2: 1.2, 3: 1.5}.get(si, 1.0)
                    final_cost = round(base_cost * level_mult * time_mult)

                    # Ollama activity description (only if Ollama available, non-blocking)
                    ai_desc = ""
                    if _check_ollama() and not best_p.get("notes"):
                        ai_desc = _ollama_activity_description(
                            best_p["name"], best_p.get("category", "Attraction"), destination
                        )

                    act = _make_activity(best_p, lbl, t_str, final_cost, si, ai_desc)
                    day_acts.append(act)
                    day_cost     += final_cost
                    budget_spent += final_cost
                    day_used.add(best_p["name"])
                    global_used.add(best_p["name"])
                    prev_p = best_p

            # Insert rest slot if heavy day
            real_count = sum(1 for a in day_acts if a["name"] not in
                             (REST_ACTIVITY_NAME, "Local Restaurant / Street Food"))
            if real_count >= MAX_ACTS_BEFORE_REST:
                ri   = len(day_acts) // 2
                info = TIME_SLOTS[min(ri, len(TIME_SLOTS) - 1)]
                day_acts.insert(ri, _make_rest_activity(info[0], info[1]))

            # Ollama day narrative
            prog(f"   ✍️  Generating Day {day_num} narrative…")
            narrative = _ollama_day_narrative(day_num, destination, day_acts, desc, thi, tlo, theme)

            itinerary.append({
                "day":         day_num,
                "date":        date_s or (departure_date if di == 0 else ""),
                "zone":        f"Zone {day_num}",
                "icon":        icon,
                "description": desc,
                "weather":     desc,
                "temp_hi":     thi,
                "temp_lo":     tlo,
                "rain_prob":   rain,
                "uv_index":    uv,
                "wind":        wind,
                "humidity":    hmd,
                "sunrise":     sunrise,
                "sunset":      sunset,
                "advice":      self._weather_advice(code, rain, uv),
                "activities":  day_acts,
                "day_cost":    round(day_cost, 2),
                "budget_note": "⚠️ Over budget today" if budget_spent > budget else "✅ Within budget",
                "narrative":   narrative,
            })

        # ── 10. Fetch Images ──────────────────────────────────────────────────
        prog("📸 Fetching location photographs…")
        names_to_fetch = [a["name"] for d in itinerary for a in d["activities"]
                          if a["name"] not in (REST_ACTIVITY_NAME, "Local Restaurant / Street Food")]
        try:
            image_map = self.scraper.batch_scrape(names_to_fetch)
            for day in itinerary:
                for act in day["activities"]:
                    det = image_map.get(act["name"], {})
                    if det.get("image_url"):
                        act["image"] = det["image_url"]
                    if not act.get("notes") and det.get("summary"):
                        act["notes"] = det["summary"][:150]
        except Exception as e:
            log.warning(f"Image scrape failed: {e}")

        # ── 11. Suggestions (Ollama-enriched) ─────────────────────────────────
        prog("💡 Generating Ollama-powered suggestions…")
        unscheduled = [p for p in places if p["name"] not in global_used]
        suggestions = _ollama_enriched_suggestions(unscheduled, destination, interests, n=8)

        # ── 12. Final Budget ──────────────────────────────────────────────────
        budget_summary["spent_estimated"]    = round(budget_spent, 2)
        budget_summary["remaining"]          = round(budget - budget_spent, 2)
        budget_summary["on_track"]           = budget_spent <= budget
        budget_summary["est_hotel_per_night"]= round(budget_summary.get("stay", 0) / max(days, 1), 2)
        budget_summary["total_stay"]         = round(budget_summary.get("stay", 0), 2)

        prog("✅ Itinerary ready!")

        # Current weather from live API
        cc = curr.get("weather_code", _get("weather_code", 0, 0))
        cd, ci, _ = WMO.get(cc, ("Clear Sky", "☀️", 5))

        return {
            "itinerary":         itinerary,
            "budget_summary":    budget_summary,
            "budget_suggestion": budget_summary,
            "places":            places,
            "hotels":            hotels,
            "suggestions":       suggestions,
            "current_weather":   {
                "description": cd,
                "condition":   cd,
                "icon":        ci,
                "temp":        curr.get("temperature_2m", _get("temperature_2m_max", 30, 0)),
                "temperature": curr.get("temperature_2m", _get("temperature_2m_max", 30, 0)),
                "humidity":    curr.get("relative_humidity_2m", _get("relative_humidity_2m_max", 50, 0)),
                "wind":        curr.get("wind_speed_10m", _get("wind_speed_10m_max", 10, 0)),
                "wind_speed":  curr.get("wind_speed_10m", _get("wind_speed_10m_max", 10, 0)),
            },
            "destination":       display_name,
            "lat":               lat,
            "lon":               lon,
            "meta": {
                "total_places_fetched": len(places),
                "total_hotels_found":   len(hotels),
                "zones_used":           days,
                "budget_level":         level,
                "travelers":            travelers,
                "ollama_enabled":       _check_ollama(),
                "model":                MODEL_NAME,
            },
        }

    # ─────────────────────────────────────────────────────────────────────────
    # REORGANIZE (delegates to ReschedulerAgent v3)
    # ─────────────────────────────────────────────────────────────────────────

    def reorganize_itinerary(
        self,
        destination:        str,
        places_to_schedule: List[Dict],
        days:               int   = 1,
        budget:             float = 0,
        interests:          List[str] = None,
        budget_level:       str   = "Standard",
        theme:              str   = "",
    ) -> Dict[str, Any]:
        """
        Re-plan an existing set of places.
        Delegates heavy lifting to ReschedulerAgent v3 (SA + 3-opt + scoring).
        """
        interests = interests or []
        log.info(f"[Planner] Reorganising {len(places_to_schedule)} places / {days} days / {destination}")

        lat, lon, _ = nominatim_geocode(destination)
        lat = float(lat or 0)
        lon = float(lon or 0)

        # Normalise pool — use `or` fallback everywhere so explicit None values from
        # the frontend (common when lat/lon/cost aren't saved) never reach arithmetic.
        pool = []
        for p in places_to_schedule:
            nm     = p.get("name") or p.get("place_name") or "Activity"
            cat    = p.get("category") or "attraction"
            pro    = CAT_PROFILE.get(cat.lower(), (5, -1, ["sightseeing"], 60, 4))
            # `p.get("lat", lat)` silently returns None when the key exists with
            # value=None; `p.get("lat") or lat` correctly falls back to lat.
            p_lat  = float(p.get("lat") or lat)
            p_lon  = float(p.get("lon") or lon)
            p_cost = float(p.get("cost") or 0)
            pool.append({
                "name":          nm,
                "category":      cat,
                "cat_key":       cat.lower(),
                "lat":           p_lat,
                "lon":           p_lon,
                "dist_km":       round(haversine(lat, lon, p_lat, p_lon), 2),
                "outdoor_score": pro[0],
                "indoor":        pro[0] < 4,
                "time_affinity": pro[1],
                "tags":          pro[2],
                "duration_min":  pro[3],
                "energy_cost":   pro[4],
                "image":         p.get("image") or "",
                "cost":          p_cost,
                "completed":     bool(p.get("completed") or False),
                "notes":         p.get("notes") or "",
                "maps_url":      p.get("maps_url") or f"https://www.google.com/maps?q={p_lat},{p_lon}",
                "website":       p.get("website") or "",
                "phone":         p.get("phone") or "",
                "opening_hours": p.get("opening_hours") or "",
                "is_priority":   True,
                "_pageviews":    int(p.get("_pageviews") or 0),
            })

        # Fresh weather
        wx      = fetch_weather_data(lat, lon, days)
        daily   = wx.get("daily", {})
        # Build forecasts with a factory to avoid the Python closure-capture-by-
        # reference bug: `def dg` inside a for-loop captures `i` by reference,
        # so all closures see the final value of i after the loop ends.
        def _make_forecast(daily_data: dict, idx: int) -> dict:
            def _dg(key, default):
                arr = daily_data.get(key) or []
                val = arr[idx] if idx < len(arr) else default
                # Guard individual weather values against None (API can return null)
                return val if val is not None else default
            return {
                "weather_code": int(_dg("weather_code", 0)),
                "rain_pct":     float(_dg("precipitation_probability_max", 0)),
                "uv":           float(_dg("uv_index_max", 5.0)),
                "temp_hi":      float(_dg("temperature_2m_max", 30)),
                "temp_lo":      float(_dg("temperature_2m_min", 20)),
                "date":         str(_dg("time", "") or ""),
            }

        forecasts = [_make_forecast(daily, i) for i in range(days)]

        # Delegate to ReschedulerAgent v3
        if self.resched:
            res = self.resched.reorganize_multi_day(
                places=pool, days=days, destination=destination,
                weather_forecasts=forecasts, interests=interests,
                budget_level=budget_level, theme=theme,
                total_budget=budget, center_lat=lat, center_lon=lon,
            )
            itin_raw = res.get("itinerary", [])
        else:
            # Simple standalone fallback
            itin_raw = self._simple_schedule(pool, days, forecasts, lat, lon, interests, budget_level)

        # Enrich with narratives + weather
        enriched = []
        for di, day_raw in enumerate(itin_raw):
            wf       = forecasts[di] if di < len(forecasts) else {}
            code     = wf.get("weather_code", 0)
            rain     = wf.get("rain_pct", 0)
            uv       = wf.get("uv", 5.0)
            desc, icon, _ = WMO.get(code, ("Clear Sky", "☀️", 5))
            acts     = day_raw.get("activities", [])
            narrative= _ollama_day_narrative(di + 1, destination, acts, desc,
                                              wf.get("temp_hi", 30), wf.get("temp_lo", 20))
            enriched.append({
                **day_raw,
                "day":         di + 1,
                "date":        wf.get("date", ""),
                "icon":        icon,
                "description": desc,
                "weather":     desc,
                "temp_hi":     wf.get("temp_hi", 30),
                "temp_lo":     wf.get("temp_lo", 20),
                "rain_prob":   rain,
                "advice":      self._weather_advice(code, rain, uv),
                "narrative":   narrative,
            })

        total_cost     = sum(float(p.get("cost") or 0) for p in pool)
        budget_summary = self._build_budget_summary(budget or total_cost * 1.2, days, budget_level)

        return {
            "itinerary":         enriched,
            "suggestions":       [],
            "budget_summary":    budget_summary,
            "budget_suggestion": budget_summary,
            "status":            "reorganized",
        }

    def _simple_schedule(self, pool, days, forecasts, lat, lon, interests, level):
        """Standalone fallback scheduler (no ReschedulerAgent)."""
        zones   = cluster_zones(pool, days, lat, lon)
        used    = set()
        itin    = []
        for di in range(days):
            wf   = forecasts[di] if di < len(forecasts) else {}
            zp   = [p for p in (zones[di] if di < len(zones) else []) if p["name"] not in used]
            opt  = three_opt_swap(simulated_annealing(zp))
            acts = []
            day_cost = 0.0
            for si, (lbl, t_str, _, _) in enumerate(TIME_SLOTS):
                if si in FOOD_SLOT_INDICES:
                    lc = self.finance.get_place_cost("restaurant", "restaurant")
                    acts.append(_make_lunch_activity(lat, lon, lc))
                    day_cost += lc
                    continue
                if opt:
                    p = opt.pop(0)
                    used.add(p["name"])
                    raw_cost = p.get("cost")
                    cost = float(raw_cost) if raw_cost not in (None, 0, 0.0) else float(self.finance.get_place_cost(p.get("name",""), p.get("category","")))
                    acts.append(_make_activity(p, lbl, t_str, cost, si))
                    day_cost += cost
            itin.append({"day": di + 1, "activities": acts, "day_cost": round(day_cost, 2)})
        return itin

    # ─────────────────────────────────────────────────────────────────────────
    # HELPERS
    # ─────────────────────────────────────────────────────────────────────────

    def _weather_advice(self, code, rain, uv) -> str:
        if code in (0, 1, 2) and rain < 30:
            return "☀️ Sunny but high UV — wear sunscreen" if uv > 8 else "☀️ Perfect day — ideal for outdoor exploration"
        if code in (65, 82, 95, 96, 99):
            return "⛈️ Severe weather — stick to indoor attractions"
        if rain > 60:
            return "🌧️ High rain — carry an umbrella; mix indoor & covered sights"
        if rain > 30:
            return "🌦️ Possible showers — have a light jacket ready"
        if code in (45, 48):
            return "🌫️ Foggy morning — visibility limited at scenic spots"
        return "⛅ Comfortable weather — enjoy a balanced mix of activities"

    def _build_budget_summary(self, total, days, level) -> Dict:
        total = float(total or 5000)
        daily = total / max(days, 1)
        return {
            "total":       round(total, 2),
            "per_day":     round(daily, 2),
            "food":        round(total * 0.25, 2),
            "stay":        round(total * 0.40, 2),
            "transport":   round(total * 0.15, 2),
            "activities":  round(total * 0.20, 2),
            "currency":    "INR",
            "level":       level,
            "source":      "calculated",
        }

    def generate_packing_list(self, destination, days, activities) -> Dict:
        base = ["Passport/ID", "Comfortable Footwear", "Toiletries",
                "Phone Charger", "Power Bank", "Medications", "Sunscreen"]
        tags = " ".join(activities).lower()
        if any(w in tags for w in ["beach", "water", "swim"]):
            base += ["Swimwear", "Beach Towel", "Waterproof Bag"]
        if any(w in tags for w in ["trek", "mountain", "peak", "hike"]):
            base += ["Trekking Shoes", "Raincoat", "Energy Snacks", "First Aid Kit"]
        if any(w in tags for w in ["museum", "theatre", "formal"]):
            base += ["Smart-casual Outfit"]
        if days > 5:
            base += ["Laundry Bag", "Extra Clothes (×3)"]
        if days <= 3:
            base += ["Hand Luggage Only — light pack"]

        # Ollama enhancement
        prompt = (
            f"Add 2-3 unique packing items for a {days}-day trip to {destination} "
            f"with activities: {', '.join(activities[:5])}. "
            f"Return only a JSON array of short strings like [\"Item 1\", \"Item 2\"]."
        )
        extras = ollama_generate_json(prompt, fallback=[], max_tokens=80)
        if isinstance(extras, list):
            base += [str(e) for e in extras if isinstance(e, str)]

        return {"packing_list": list(dict.fromkeys(base))[:16]}

    # Backward-compat aliases
    def _nominatim(self, q):
        lat, lon, _ = nominatim_geocode(q)
        return lat, lon

    def _get_places(self, lat, lon, radius_m=20000):
        return fetch_osm_places(lat, lon, radius_m)

    def _get_hotels(self, lat, lon, radius_m=5000):
        return fetch_hotels_osm(lat, lon, radius_m)

    def _suggest_budget_breakdown(self, total, days):
        s = self._build_budget_summary(total, days, "Standard")
        s["daily_allowance"] = s.get("per_day", 0)
        s["emergency"]       = round(float(total) * 0.1, 2)
        return s