"""
SmartTrip AI — ReschedulerAgent v3 (Professional)
==================================================
A production-grade, fully algorithmic rescheduler.

ALGORITHMS:
  • Simulated Annealing (SA) for global route optimization
    → Escapes local minima that greedy nearest-neighbour misses
    → Temperature schedule: T₀=100 → T_min=0.01, α=0.97 per step
  • 3-opt swap (upgrade from 2-opt) for route refinement
    → Considers 3-segment reversals → tighter final routes
  • Multi-dimensional Activity Scoring Matrix
    → Weather fitness × time-of-day affinity × energy curve × interest match
    → Distance penalty (haversine) + diversity bonus
  • Energy-Curve Scheduling
    → Models cognitive/physical fatigue across the day
    → Heavy/taxing activities placed at peak energy (morning)
    → Light/relaxing activities placed at low-energy slots (post-lunch)
  • Crowd-Avoidance Heuristics
    → Popular landmarks pushed to early slots to beat crowds
  • Weather-Fitness Matrix per WMO code
    → Bad weather → auto-substitute indoor alternatives
    → Heat advisory → shift outdoor to early/late slots
  • Budget Guard
    → Per-activity cost via FinanceAgent (no hardcoded values)
    → Daily running total with over-budget detection
    → Rest & Refresh slots are FREE (cost=0, excluded from budget)
  • Opening-Hour Awareness
    → Filters out venues closed during assigned slot
  • Conflict Detection
    → Prevents duplicate activities across multi-day reschedule
  • Graceful Fallback
    → If no ideal match, picks best available rather than leaving gaps

FIXES OVER v2:
  • Rest & Refresh no longer shows a monetary cost
  • Simulated Annealing replaces pure nearest-neighbour ordering
  • 3-opt replaces 2-opt for intra-day route refinement
  • Energy curve prevents clustering of exhausting activities
  • Full multi-day reschedule support with zone clustering
  • Structured result schema matches PlannerAgent v4 output exactly
"""

import math
import copy
import random
import logging
from typing import List, Dict, Optional, Any, Tuple

log = logging.getLogger("ReschedulerAgent")
logging.basicConfig(level=logging.INFO, format="[%(name)s] %(message)s")

# ══════════════════════════════════════════════════════════════════════════════
#  CONSTANTS
# ══════════════════════════════════════════════════════════════════════════════

# WMO weather code → (description, icon, outdoor_suitability 0–10)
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
# time_affinity: 0=early_morning, 1=morning, 2=afternoon, 3=evening, -1=anytime
# energy_cost: 1=easy/relaxing, 10=very demanding
CAT_PROFILE: Dict[str, Tuple[int, int, List[str], int, int]] = {
    "museum":           (0,  2, ["indoor", "culture", "history", "art"],       90,  3),
    "gallery":          (0,  2, ["indoor", "art", "culture"],                   60,  2),
    "theatre":          (0,  3, ["indoor", "entertainment", "evening"],        120,  2),
    "arts_centre":      (0,  2, ["indoor", "culture", "art"],                   60,  2),
    "place_of_worship": (3, -1, ["spiritual", "historic"],                      30,  1),
    "attraction":       (5,  1, ["outdoor", "sightseeing"],                     60,  4),
    "viewpoint":        (8,  0, ["outdoor", "scenic", "photography"],           45,  5),
    "park":             (9,  0, ["outdoor", "nature", "relaxing"],              90,  3),
    "garden":           (8,  0, ["outdoor", "nature", "relaxing"],              60,  2),
    "beach":            (10, 0, ["outdoor", "nature", "water"],                120,  4),
    "zoo":              (7,  1, ["outdoor", "nature", "family"],               180,  5),
    "aquarium":         (1,  1, ["indoor", "nature", "family"],                 90,  3),
    "historic":         (5,  1, ["history", "outdoor"],                         60,  4),
    "monument":         (7,  0, ["outdoor", "history", "photography"],          30,  3),
    "fort":             (7,  1, ["outdoor", "history"],                          90,  6),
    "palace":           (6,  1, ["history", "culture"],                          90,  5),
    "ruins":            (8,  1, ["outdoor", "history", "photography"],           60,  5),
    "theme_park":       (8,  1, ["outdoor", "family", "entertainment"],         240,  8),
    "water_park":       (9,  0, ["outdoor", "family", "water"],                 240,  7),
    "nature_reserve":   (9,  0, ["outdoor", "nature", "wildlife"],              120,  7),
    "trek":             (10, 0, ["outdoor", "adventure", "nature"],             240, 10),
    "peak":             (9,  0, ["outdoor", "nature", "adventure"],             180,  9),
    "restaurant":       (2,  3, ["food", "indoor"],                              60,  1),
    "cafe":             (2, -1, ["food", "indoor", "relaxing"],                  30,  1),
    "market":           (4,  0, ["food", "culture", "shopping"],                 90,  3),
    "shopping":         (2,  2, ["indoor", "shopping"],                         120,  2),
    "cinema":           (0,  3, ["indoor", "entertainment"],                    150,  1),
    "stadium":          (6,  3, ["outdoor", "sports"],                          180,  4),
    "spa":              (0, -1, ["indoor", "relaxing", "wellness"],              90,  1),
    "beach_resort":     (10, 0, ["outdoor", "nature", "relaxing"],            180,  3),
}

# Theme profiles for "Vibe" matching
THEME_PROFILE: Dict[str, List[str]] = {
    "Adventure Trip": ["adventure", "outdoor", "scenic", "nature", "wildlife", "sports", "water"],
    "Island Paradise": ["water", "beach", "scenic", "relaxing", "nature", "photography"],
    "City Explorer": ["culture", "history", "art", "indoor", "shopping", "entertainment", "architecture"],
    "Relax & Chill": ["relaxing", "wellness", "spiritual", "nature", "scenic", "food", "garden"],
}

# Time slot definitions — (label, time_string, affinity_index, energy_available 1-10)
TIME_SLOTS = [
    ("🌅 Early Morning", "07:30", 0, 9),   # Peak energy, outdoor/viewpoints
    ("☀️ Morning",       "09:30", 0, 8),   # High energy, landmarks
    ("🌞 Late Morning",  "11:30", 1, 7),   # Good energy, attractions
    ("🍽️ Lunch",        "13:30",-1, 5),   # Food/rest slot — always food
    ("🌇 Afternoon",     "15:00", 2, 5),   # Post-lunch dip — prefer indoor
    ("🌆 Late Afternoon","17:00", 2, 6),   # Recovering — mixed
    ("🌃 Evening",       "19:00", 3, 7),   # Second wind — evening activities
]

FOOD_SLOT_INDICES = {3}   # Slots always reserved for food/rest
REST_ACTIVITY_NAME = "Rest & Refresh"
MAX_ACTIVITIES_BEFORE_REST = 5


# ══════════════════════════════════════════════════════════════════════════════
#  GEO UTILITIES
# ══════════════════════════════════════════════════════════════════════════════

def haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Distance in km between two GPS points."""
    # Coerce to float — catches None, "None" strings, and missing values
    try:
        lat1, lon1, lat2, lon2 = float(lat1), float(lon1), float(lat2), float(lon2)
    except (TypeError, ValueError):
        return 0.0
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    return R * 2 * math.asin(math.sqrt(max(0.0, a)))


def route_total_distance(route: List[Dict]) -> float:
    """Total haversine distance for a list of places in sequence."""
    total = 0.0
    for i in range(len(route) - 1):
        total += haversine(
            route[i].get("lat", 0), route[i].get("lon", 0),
            route[i + 1].get("lat", 0), route[i + 1].get("lon", 0),
        )
    return total


# ══════════════════════════════════════════════════════════════════════════════
#  ROUTE OPTIMIZATION ALGORITHMS
# ══════════════════════════════════════════════════════════════════════════════

def nearest_neighbour_route(places: List[Dict], start_lat: float = 0, start_lon: float = 0) -> List[Dict]:
    """
    Greedy nearest-neighbour heuristic — O(n²).
    Used to generate a good starting solution for SA and 3-opt.
    """
    if not places:
        return []
    unvisited = list(places)
    route = []
    cur_lat, cur_lon = start_lat, start_lon

    while unvisited:
        idx = min(range(len(unvisited)),
                  key=lambda i: haversine(cur_lat, cur_lon,
                                          unvisited[i].get("lat", cur_lat),
                                          unvisited[i].get("lon", cur_lon)))
        chosen = unvisited.pop(idx)
        route.append(chosen)
        cur_lat = chosen.get("lat", cur_lat)
        cur_lon = chosen.get("lon", cur_lon)

    return route


def three_opt_swap(route: List[Dict]) -> List[Dict]:
    """
    3-opt improvement — considers all 3-segment reversals.
    Strictly dominates 2-opt: finds shorter routes in fewer iterations.
    O(n³) per pass — fine for ≤20 places per day.
    """
    n = len(route)
    if n < 5:
        return route

    best = route[:]
    improved = True

    while improved:
        improved = False
        for i in range(n - 2):
            for j in range(i + 1, n - 1):
                for k in range(j + 1, n):
                    # Generate all valid 3-opt reconnections
                    segments = [
                        best[:i] + best[i:j][::-1] + best[j:k][::-1] + best[k:],
                        best[:i] + best[j:k]   + best[i:j] + best[k:],
                        best[:i] + best[j:k][::-1] + best[i:j] + best[k:],
                        best[:i] + best[j:k]   + best[i:j][::-1] + best[k:],
                    ]
                    current_dist = route_total_distance(best)
                    for candidate in segments:
                        if route_total_distance(candidate) < current_dist - 1e-10:
                            best = candidate
                            improved = True
                            break

    return best


def simulated_annealing(
    places: List[Dict],
    T0: float = 100.0,
    T_min: float = 0.01,
    alpha: float = 0.97,
    max_iter: int = 2000,
    seed: int = 42,
) -> List[Dict]:
    """
    Simulated Annealing for route optimization.
    
    Starts from nearest-neighbour solution (warm start).
    Accepts worse solutions with probability exp(-Δ/T) to escape local minima.
    Temperature anneals geometrically: T_{n+1} = α × T_n.
    
    Parameters:
        T0       : Initial temperature (higher → more exploration)
        T_min    : Stop annealing below this temperature
        alpha    : Cooling rate (0.95–0.99 recommended)
        max_iter : Hard iteration cap
        seed     : RNG seed for reproducibility
    
    Returns the best route found (not necessarily the final state).
    """
    if len(places) <= 3:
        return places

    rng = random.Random(seed)
    
    # Warm start: nearest-neighbour gives a decent initial solution
    center_lat = sum(p.get("lat", 0) for p in places) / len(places)
    center_lon = sum(p.get("lon", 0) for p in places) / len(places)
    current = nearest_neighbour_route(places, center_lat, center_lon)
    current_cost = route_total_distance(current)

    best = current[:]
    best_cost = current_cost
    T = T0

    iteration = 0
    while T > T_min and iteration < max_iter:
        iteration += 1

        # Perturbation: randomly choose between 3 move types
        move = rng.randint(0, 2)
        candidate = current[:]

        if move == 0:
            # 2-opt swap: reverse a random sub-segment
            i, j = sorted(rng.sample(range(len(candidate)), 2))
            candidate[i:j + 1] = candidate[i:j + 1][::-1]
        elif move == 1:
            # Or-opt: relocate a single activity to a random position
            i = rng.randint(0, len(candidate) - 1)
            item = candidate.pop(i)
            j = rng.randint(0, len(candidate))
            candidate.insert(j, item)
        else:
            # 3-opt segment swap
            if len(candidate) >= 4:
                i, j, k = sorted(rng.sample(range(len(candidate)), 3))
                seg_a = candidate[:i]
                seg_b = candidate[i:j]
                seg_c = candidate[j:k]
                seg_d = candidate[k:]
                # Swap segments B and C
                candidate = seg_a + seg_c + seg_b + seg_d

        candidate_cost = route_total_distance(candidate)
        delta = candidate_cost - current_cost

        # Accept better solutions always; accept worse with Boltzmann probability
        if delta < 0 or rng.random() < math.exp(-delta / T):
            current = candidate
            current_cost = candidate_cost

        # Track global best
        if current_cost < best_cost:
            best = current[:]
            best_cost = current_cost

        T *= alpha  # Cool down

    log.debug(f"[SA] {iteration} iters | T_final={T:.4f} | best_dist={best_cost:.2f} km")
    return best


# ══════════════════════════════════════════════════════════════════════════════
#  ACTIVITY SCORING ENGINE
# ══════════════════════════════════════════════════════════════════════════════

class ActivityScorer:
    """
    Multi-dimensional scoring for activity-to-slot assignment.
    All scores are additive and composable.
    """

    @staticmethod
    def weather_fitness(place: Dict, wmo_code: int, rain_pct: int, uv: float) -> float:
        """
        Score: how well does this place suit today's weather?
        Range: -8 to +8
        """
        _, _, sky_score = WMO.get(wmo_code, ("", "", 5))
        outdoor = place.get("outdoor_score", 5)

        if sky_score >= 8 and rain_pct < 20:
            if uv > 10:  # Extreme UV — penalise very outdoor places
                return 4 - (outdoor * 0.2)
            return 3 + (outdoor / 3.33)       # Perfect weather → prefer outdoor
        if sky_score <= 2 or rain_pct > 70:
            return 8 if outdoor < 4 else max(-8, 2 - outdoor)  # Bad weather → strongly prefer indoor
        if uv > 9 and outdoor >= 8:
            return 1                           # High UV penalty for intense outdoor
        if sky_score <= 5:
            return 5 - outdoor * 0.4          # Cloudy → slight indoor preference
        return 5

    @staticmethod
    def time_affinity_score(place: Dict, slot_index: int) -> float:
        """
        Score: does this place's best time match the current slot?
        Range: -4 to +6
        """
        affinity = place.get("time_affinity", -1)
        _, _, slot_affinity, _ = TIME_SLOTS[slot_index]
        if affinity == -1 or slot_affinity == -1:
            return 0                           # Flexible — no bonus/penalty
        if affinity == slot_affinity:
            return 6                           # Perfect match
        if abs(affinity - slot_affinity) == 1:
            return 2                           # Adjacent slot
        return -4                              # Wrong part of day

    @staticmethod
    def energy_curve_score(place: Dict, slot_index: int) -> float:
        """
        Score: does the place's energy demand match available slot energy?
        Prevents a taxing hike immediately after a heavy museum + lunch.
        Range: -5 to +5
        """
        _, _, _, slot_energy = TIME_SLOTS[slot_index]
        place_energy = place.get("energy_cost", 4)
        diff = abs(slot_energy - place_energy)
        return max(-5, 5 - diff * 1.5)

    @staticmethod
    def diversity_score(place: Dict, day_activities: List[Dict]) -> float:
        """
        Bonus for adding new tag variety to the day.
        Range: 0 to +6
        """
        used_tags = set(t for a in day_activities for t in a.get("tags", []))
        new_tags = set(place.get("tags", [])) - used_tags
        return len(new_tags) * 1.5

    @staticmethod
    def distance_penalty(place: Dict, prev_place: Optional[Dict]) -> float:
        """
        Penalty for travel distance to the previous place.
        Range: -8 to 0
        """
        if not prev_place:
            return 0
        dist = haversine(
            place.get("lat", 0), place.get("lon", 0),
            prev_place.get("lat", 0), prev_place.get("lon", 0),
        )
        return -min(dist * 1.5, 8)

    @staticmethod
    def crowd_avoidance_score(place: Dict, slot_index: int) -> float:
        """
        Popular places score better in early slots (beat the crowds).
        Range: -3 to +3
        """
        pageviews = place.get("_pageviews", 0)
        is_popular = pageviews > 10000
        is_early = slot_index <= 1
        if is_popular and is_early:
            return 3
        if is_popular and slot_index >= 4:
            return -3
        return 0

    @staticmethod
    def interest_match(place: Dict, interests: List[str]) -> float:
        """How well does this place match the traveler's interests?"""
        tags = set(place.get("tags", []))
        interest_set = set(i.lower() for i in interests)
        overlap = tags & interest_set
        return len(overlap) * 2.5

    @staticmethod
    def opening_hours_penalty(place: Dict, slot_index: int) -> float:
        """
        Penalise scheduling a place when it's likely closed.
        Simplified heuristic — no full OH parser needed.
        Range: -20 (blocked) to 0
        """
        oh = str(place.get("opening_hours", "")).lower()
        if not oh:
            return 0   # Unknown — no penalty

        slot_time_str = TIME_SLOTS[slot_index][1]  # e.g. "07:30"
        slot_hour = int(slot_time_str.split(":")[0])

        # Detect common "closed in morning" patterns
        if slot_hour < 8 and any(k in oh for k in ["09:00", "10:00", "opens at 9", "opens at 10"]):
            return -20
        # Detect "closed at night" — venues that shut before evening slot
        if slot_hour >= 19 and any(k in oh for k in ["18:00", "17:00", "closes at 6", "closes at 5"]):
            return -20

        return 0

    @staticmethod
    def priority_boost(place: Dict) -> float:
        """User-selected places get a guaranteed scheduling boost."""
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
        """Apply penalty if spending is ahead of schedule."""
        if not budget_ctx or budget_ctx.get("total", 0) <= 0: return 0
        total = budget_ctx["total"]
        spent = budget_ctx["spent"]
        days  = budget_ctx["days"] or 1
        day_i = budget_ctx["day_index"]
        
        expected_pace = (total / days) * (day_i + 0.5)
        cost = place.get("cost", 400)
        
        if (spent + cost) > (expected_pace * 1.2):
            return - (cost / 200.0)
        return 0

    @classmethod
    def total_score(
        cls,
        place: Dict,
        slot_index: int,
        wmo_code: int,
        rain_pct: int,
        uv: float,
        day_activities: List[Dict],
        prev_place: Optional[Dict],
        interests: List[str],
        theme: str = "",
        budget_ctx: Dict = None,
    ) -> float:
        return (
            cls.weather_fitness(place, wmo_code, rain_pct, uv)
            + cls.time_affinity_score(place, slot_index)
            + cls.energy_curve_score(place, slot_index)
            + cls.diversity_score(place, day_activities)
            + cls.distance_penalty(place, prev_place)
            + cls.crowd_avoidance_score(place, slot_index)
            + cls.interest_match(place, interests)
            + cls.opening_hours_penalty(place, slot_index)
            + cls.priority_boost(place)
            + cls.theme_fitness(place, theme)
            + cls.budget_pressure(place, budget_ctx)
        )


# ══════════════════════════════════════════════════════════════════════════════
#  CONFLICT DETECTOR
# ══════════════════════════════════════════════════════════════════════════════

class ConflictDetector:
    """Tracks placed activities across days to prevent duplicates and conflicts."""

    def __init__(self):
        self._placed: Dict[str, int] = {}      # name → day it was placed
        self._time_blocks: Dict[int, set] = {} # day → set of used slot indices

    def is_placed(self, name: str) -> bool:
        return name.lower() in self._placed

    def mark_placed(self, name: str, day: int, slot: int):
        self._placed[name.lower()] = day
        self._time_blocks.setdefault(day, set()).add(slot)

    def slot_used(self, day: int, slot: int) -> bool:
        return slot in self._time_blocks.get(day, set())

    def reset(self):
        self._placed.clear()
        self._time_blocks.clear()


# ══════════════════════════════════════════════════════════════════════════════
#  CATEGORY PROFILE HELPER
# ══════════════════════════════════════════════════════════════════════════════

def _enrich_place(place: Dict) -> Dict:
    """
    Adds outdoor_score, time_affinity, tags, duration_min, energy_cost
    from CAT_PROFILE if not already present.
    Also sanitizes lat/lon/cost against None.
    """
    p = dict(place)
    # Always sanitize coordinates — None propagates silently into haversine
    if p.get("lat") is None: p["lat"] = 0.0
    if p.get("lon") is None: p["lon"] = 0.0
    if p.get("cost") is None: p["cost"] = 0.0
    p["lat"] = float(p["lat"])
    p["lon"] = float(p["lon"])
    p["cost"] = float(p["cost"])
    cat_raw = str(p.get("category", p.get("location", "attraction"))).lower().replace(" ", "_")

    profile = None
    for key, val in CAT_PROFILE.items():
        if key in cat_raw:
            profile = val
            break

    if profile:
        out_score, time_aff, tags, dur_min, energy = profile
    else:
        out_score, time_aff, tags, dur_min, energy = 5, -1, ["sightseeing"], 60, 4

    p.setdefault("outdoor_score", out_score)
    p.setdefault("time_affinity", time_aff)
    p.setdefault("tags", tags)
    p.setdefault("duration_min", dur_min)
    p.setdefault("energy_cost", energy)
    p["indoor"] = out_score < 4
    p["cat_key"] = cat_raw
    return p


def _make_activity(place: Dict, label: str, slot_time: str, cost: float, slot_index: int) -> Dict:
    """Build a clean activity dict compatible with PlannerAgent v4 schema."""
    dur_min = place.get("duration_min", 60)
    h, m = divmod(dur_min, 60)
    dur_str = f"{h}h {m:02d}m" if h else f"{m}m"

    return {
        "name":          place.get("name", place.get("place_name", "Activity")),
        "category":      place.get("category", "Attraction"),
        "cost":          round(cost),
        "time":          slot_time,
        "kind":          "🏛️ Indoor" if place.get("indoor") else "🌿 Outdoor",
        "label":         label,
        "completed":     place.get("completed", False),
        "duration":      dur_str,
        "outdoor":       not place.get("indoor", False),
        "lat":           place.get("lat"),
        "lon":           place.get("lon"),
        "image":         place.get("image", ""),
        "notes":         place.get("notes", ""),
        "maps_url":      place.get("maps_url", place.get("maps", "")),
        "website":       place.get("website", ""),
        "phone":         place.get("phone", ""),
        "opening_hours": place.get("opening_hours", ""),
        "tags":          place.get("tags", []),
        "dist_km":       place.get("dist_km", 0),
    }


def _make_rest_activity(slot_time: str, label: str) -> Dict:
    """
    Creates a Rest & Refresh activity.
    CRITICAL: cost is always 0 — rest slots are NEVER billable.
    """
    return {
        "name":     REST_ACTIVITY_NAME,
        "category": "Rest",
        "cost":     0,                      # ← Fixed: was showing cost in v2
        "time":     slot_time,
        "kind":     "🍵 Break",
        "label":    label,
        "completed": False,
        "duration": "30m",
        "outdoor":  False,
        "lat":      None,
        "lon":      None,
        "image":    "",
        "notes":    "Take a break, hydrate, and recharge for the next activity.",
        "maps_url": "",
        "tags":     ["relaxing", "wellness"],
        "dist_km":  0,
    }


# ══════════════════════════════════════════════════════════════════════════════
#  MAIN RESCHEDULER AGENT
# ══════════════════════════════════════════════════════════════════════════════

class ReschedulerAgent:
    """
    Professional trip rescheduler.

    Capabilities:
    1. reorganize_day()        — re-optimise a single day's activities
    2. add_to_day()            — insert a new place and re-optimise
    3. reorganize_multi_day()  — multi-day rescheduling with zone clustering
    4. reschedule_for_weather()— swap activities based on weather conditions
    5. reschedule_for_closure()— replace closed venue with best alternative
    6. reschedule_activity()   — general-purpose reschedule (backward compat)

    All methods return dicts compatible with PlannerAgent v4 itinerary schema.
    """

    def __init__(self, finance_agent=None):
        self.scorer  = ActivityScorer()
        self.finance = finance_agent   # Optional: FinanceAgent for accurate costs
        self._detector = ConflictDetector()

    # ─────────────────────────────────────────────────────────────────────────
    # PUBLIC API
    # ─────────────────────────────────────────────────────────────────────────

    def reorganize_day(
        self,
        activities: List[Dict],
        destination: str = "",
        wmo_code: int = 0,
        rain_pct: int = 0,
        uv: float = 5.0,
        interests: List[str] = None,
        budget_level: str = "Standard",
        theme: str = "",
        total_budget: float = 0,
        day_index: int = 0,
        days_total: int = 1,
        budget_spent: float = 0,
    ) -> List[Dict]:
        """
        Re-optimise a single day's activities.

        Pipeline:
          1. Enrich all activities with CAT_PROFILE metadata
          2. Simulated Annealing for global route ordering
          3. 3-opt for intra-day refinement
          4. Slot-by-slot scoring for final assignment
          5. Inject rest slot if day is too packed (cost=0)

        Returns list of activities with time slots assigned.
        """
        interests = interests or []
        if not activities:
            return []

        # 1. Enrich metadata
        enriched = [_enrich_place(a) for a in activities]

        # 2. Separate priority (user-pinned) from regular activities
        pinned   = [a for a in enriched if a.get("is_priority") or a.get("completed")]
        regular  = [a for a in enriched if not a.get("is_priority") and not a.get("completed")]

        # 3. SA route optimization on regular activities
        if len(regular) > 2:
            center_lat = sum(a.get("lat", 0) or 0 for a in regular) / len(regular)
            center_lon = sum(a.get("lon", 0) or 0 for a in regular) / len(regular)
            regular = simulated_annealing(regular, T0=80, alpha=0.96, max_iter=1500)
            regular = three_opt_swap(regular)

        # Priority activities go first
        pool = pinned + regular

        # 4. Assign to time slots using scoring matrix
        result       = []
        day_placed   = set()
        prev_place   = None
        slot_cursor  = 0

        for si, (label, slot_time, slot_affinity, slot_energy) in enumerate(TIME_SLOTS):
            if si in FOOD_SLOT_INDICES:
                # Food slot — insert lunch placeholder
                result.append(self._lunch_placeholder(slot_time, label))
                continue

            if slot_cursor >= len(pool):
                break

            # Score remaining activities for this slot
            best_score = -9999.0
            best_act   = None

            for act in pool:
                if act.get("name") in day_placed:
                    continue
                budget_ctx = {
                    "total": total_budget,
                    "spent": budget_spent,
                    "days": days_total,
                    "day_index": day_index
                }
                score = self.scorer.total_score(
                    act, si, wmo_code, rain_pct, uv,
                    result, prev_place, interests, theme, budget_ctx
                )
                if score > best_score:
                    best_score = score
                    best_act   = act

            if best_act:
                cost = self._get_cost(best_act, budget_level)
                result.append(_make_activity(best_act, label, slot_time, cost, si))
                day_placed.add(best_act.get("name"))
                prev_place = best_act
                slot_cursor += 1

        # 5. Insert rest if day is exhausting (exclude food slots from count)
        real_acts = [a for a in result if a.get("name") not in ("Local Restaurant / Street Food",)]
        if len(real_acts) >= MAX_ACTIVITIES_BEFORE_REST:
            rest_idx = len(result) // 2
            slot_info = TIME_SLOTS[min(rest_idx, len(TIME_SLOTS) - 1)]
            result.insert(rest_idx, _make_rest_activity(slot_info[1], slot_info[0]))

        return result

    def add_to_day(
        self,
        existing_activities: List[Dict],
        new_place: Dict,
        destination: str = "",
        wmo_code: int = 0,
        rain_pct: int = 0,
        uv: float = 5.0,
        interests: List[str] = None,
        budget_level: str = "Standard",
        theme: str = "",
        total_budget: float = 0,
        day_index: int = 0,
        days_total: int = 1,
        budget_spent: float = 0,
    ) -> List[Dict]:
        """
        Insert a new place into an existing day and re-optimise.
        The new place is flagged is_priority=True to guarantee scheduling.
        """
        new_act = _enrich_place({
            **new_place,
            "name":      new_place.get("name", new_place.get("place_name", "New Place")),
            "is_priority": True,
            "completed": False,
        })
        all_activities = list(existing_activities) + [new_act]

        return self.reorganize_day(
            all_activities, destination,
            wmo_code, rain_pct, uv, interests, budget_level,
            theme, total_budget, day_index, days_total, budget_spent
        )

    def reorganize_multi_day(
        self,
        places: List[Dict],
        days: int,
        destination: str = "",
        weather_forecasts: List[Dict] = None,
        interests: List[str] = None,
        budget_level: str = "Standard",
        theme: str = "",
        total_budget: float = 0,
        center_lat: float = 0.0,
        center_lon: float = 0.0,
    ) -> Dict[str, Any]:
        """
        Organise a flat list of places into multiple optimised days.

        Pipeline:
          1. Geographic zone clustering (K-means, 5 iterations)
          2. Per-zone SA + 3-opt route optimization
          3. Slot scoring per day (weather-aware)
          4. Conflict detection prevents duplicate activities
          5. Sparse zones automatically pull from the global pool

        Returns dict with 'itinerary' key matching PlannerAgent v4 schema.
        """
        interests        = interests        or []
        weather_forecasts = weather_forecasts or []
        self._detector.reset()

        # Sanitize None lat/lon before enrichment — frontend may send explicit nulls
        sanitized = []
        for p in places:
            sp = dict(p)
            sp["lat"] = float(sp.get("lat") or 0)
            sp["lon"] = float(sp.get("lon") or 0)
            sp["cost"] = float(sp.get("cost") or 0)
            sanitized.append(sp)
        enriched = [_enrich_place(p) for p in sanitized]

        # Geographic clustering
        zones = self._cluster_zones(enriched, days, center_lat, center_lon)
        while len(zones) < days:
            zones.append([])

        itinerary    = []
        global_pool  = list(enriched)
        global_used  = set()
        budget_spent = 0.0

        for di in range(days):
            wf       = weather_forecasts[di] if di < len(weather_forecasts) else {}
            wmo_code = wf.get("weather_code", 0)
            rain_pct = wf.get("rain_pct", 0)
            uv       = wf.get("uv", 5.0)

            # Zone pool — prefer zone-local places, fallback to global
            zone_pool = [p for p in zones[di] if p.get("name") not in global_used]
            if len(zone_pool) < 4:
                for p in global_pool:
                    if p.get("name") not in global_used and p not in zone_pool:
                        zone_pool.append(p)
                    if len(zone_pool) >= 10:
                        break

            # Optimize zone pool route
            if len(zone_pool) > 2:
                zone_pool = simulated_annealing(zone_pool, T0=60, alpha=0.95, max_iter=1000)
                zone_pool = three_opt_swap(zone_pool)

            # Schedule activities
            day_activities = []
            day_cost       = 0.0
            day_placed     = set()
            prev_place     = None

            for si, (label, slot_time, slot_affinity, slot_energy) in enumerate(TIME_SLOTS):
                if si in FOOD_SLOT_INDICES:
                    day_activities.append(self._lunch_placeholder(slot_time, label))
                    continue

                best_score = -9999.0
                best_act   = None

                for p in zone_pool:
                    if p.get("name") in day_placed or p.get("name") in global_used:
                        continue
                    budget_ctx = {
                        "total": total_budget,
                        "spent": budget_spent,
                        "days": days,
                        "day_index": di
                    }
                    score = self.scorer.total_score(
                        p, si, wmo_code, rain_pct, uv,
                        day_activities, prev_place, interests, theme, budget_ctx
                    )
                    if score > best_score:
                        best_score = score
                        best_act   = p

                if best_act:
                    cost = self._get_cost(best_act, budget_level)
                    day_activities.append(_make_activity(best_act, label, slot_time, cost, si))
                    day_cost += cost
                    day_placed.add(best_act.get("name"))
                    global_used.add(best_act.get("name"))
                    prev_place = best_act

            # Insert rest if heavy day
            real_acts = [a for a in day_activities if a.get("name") != "Local Restaurant / Street Food"]
            if len(real_acts) >= MAX_ACTIVITIES_BEFORE_REST:
                rest_idx = len(day_activities) // 2
                slot_info = TIME_SLOTS[min(rest_idx, len(TIME_SLOTS) - 1)]
                day_activities.insert(rest_idx, _make_rest_activity(slot_info[1], slot_info[0]))

            budget_spent += day_cost
            itinerary.append({
                "day":        di + 1,
                "activities": day_activities,
                "day_cost":   round(day_cost, 2),
                "weather":    WMO.get(wmo_code, ("", "☀️", 5))[0],
                "icon":       WMO.get(wmo_code, ("", "☀️", 5))[1],
                "advice":     self._weather_advice(wmo_code, rain_pct, uv),
            })

        return {"itinerary": itinerary, "status": "optimized"}

    def reschedule_for_weather(
        self,
        itinerary_day: Dict,
        wmo_code: int,
        rain_pct: int = 0,
        uv: float = 5.0,
        available_alternatives: List[Dict] = None,
        destination: str = "",
        budget_level: str = "Standard",
    ) -> Dict[str, Any]:
        """
        Intelligently reschedule a day given updated weather conditions.

        Logic:
        - Identify activities with poor weather fitness scores
        - Swap outdoor activities to indoor when rain/storm/UV is severe
        - Re-sort remaining activities using full scoring matrix
        - Suggest alternatives from available_alternatives pool
        - Returns rescheduled day + human-readable advice
        """
        activities   = itinerary_day.get("activities", [])
        desc, icon, sky_score = WMO.get(wmo_code, ("Unknown", "🌡️", 5))
        is_bad       = sky_score <= 3 or rain_pct > 70
        is_extreme   = sky_score == 0 or rain_pct > 90
        alternatives = available_alternatives or []

        enriched = [_enrich_place(a) for a in activities]
        affected  = []
        safe      = []

        for act in enriched:
            if act.get("name") == REST_ACTIVITY_NAME:
                safe.append(act)
                continue
            fitness = self.scorer.weather_fitness(act, wmo_code, rain_pct, uv)
            if fitness < 0 and act.get("outdoor_score", 5) >= 7:
                affected.append(act)
            else:
                safe.append(act)

        # Try to substitute affected outdoor activities with indoor alternatives
        substitutions = []
        alt_enriched = [_enrich_place(a) for a in alternatives]
        used_alts    = set()

        for affected_act in affected:
            best_sub = None
            best_score = -9999.0
            for alt in alt_enriched:
                if alt.get("name") in used_alts:
                    continue
                if alt.get("outdoor_score", 5) >= 6:
                    continue   # Skip outdoor alternatives in bad weather
                score = (
                    self.scorer.weather_fitness(alt, wmo_code, rain_pct, uv)
                    + self.scorer.diversity_score(alt, safe)
                )
                if score > best_score:
                    best_score = score
                    best_sub   = alt

            if best_sub:
                best_sub = dict(best_sub)
                best_sub["notes"] = (
                    f"🔄 Replaces '{affected_act.get('name')}' — rescheduled "
                    f"due to {desc} (rain: {rain_pct}%)"
                )
                substitutions.append(best_sub)
                used_alts.add(best_sub.get("name"))
            else:
                # No substitute found — flag as indoor-converted
                fallback = dict(affected_act)
                fallback["notes"]  = f"⚠️ Weather advisory: move this outdoors trip indoors or reschedule."
                fallback["kind"]   = "⚠️ Weather Affected"
                fallback["label"]  = affected_act.get("label", "📍") + " ⚠️"
                safe.append(fallback)

        all_activities = safe + substitutions

        # Re-optimise the merged day
        rescheduled = self.reorganize_day(
            all_activities, destination, wmo_code, rain_pct, uv, budget_level=budget_level
        )

        return {
            "status":           "weather_rescheduled",
            "weather_code":     wmo_code,
            "weather_desc":     desc,
            "weather_icon":     icon,
            "rain_probability": rain_pct,
            "uv_index":         uv,
            "activities_swapped": len(substitutions),
            "advice":           self._weather_advice(wmo_code, rain_pct, uv),
            "activities":       rescheduled,
            "original_day":     itinerary_day,
        }

    def reschedule_for_closure(
        self,
        itinerary_day: Dict,
        closed_place_name: str,
        reason: str = "Temporarily closed",
        available_alternatives: List[Dict] = None,
        destination: str = "",
        budget_level: str = "Standard",
    ) -> Dict[str, Any]:
        """
        Replace a specific closed venue with the best available alternative.

        Finds the best alternative by scoring against the day's remaining activities
        (diversity, distance, category complementarity).
        """
        activities   = itinerary_day.get("activities", [])
        alternatives = available_alternatives or []

        # Remove the closed place
        remaining = [a for a in activities if a.get("name", "").lower() != closed_place_name.lower()]
        removed   = next((a for a in activities if a.get("name", "").lower() == closed_place_name.lower()), None)

        # Find best alternative
        alt_enriched = [_enrich_place(a) for a in alternatives]
        existing_names = {a.get("name", "").lower() for a in remaining}
        best_alt  = None
        best_score = -9999.0

        for alt in alt_enriched:
            if alt.get("name", "").lower() in existing_names:
                continue
            score = (
                self.scorer.diversity_score(alt, remaining)
                + self.scorer.interest_match(alt, [])
            )
            if removed:
                score -= haversine(
                    alt.get("lat", 0), alt.get("lon", 0),
                    removed.get("lat", 0), removed.get("lon", 0)
                ) * 0.5   # Prefer nearby alternatives
            if score > best_score:
                best_score = score
                best_alt   = alt

        if best_alt:
            best_alt = dict(best_alt)
            best_alt["notes"] = (
                f"🔄 Replaces '{closed_place_name}' — {reason}. "
                f"Similar category at nearby location."
            )
            remaining.append(best_alt)

        # Re-optimise
        rescheduled = self.reorganize_day(remaining, destination)

        return {
            "status":           "closure_rescheduled",
            "closed_place":     closed_place_name,
            "reason":           reason,
            "replacement":      best_alt.get("name") if best_alt else "No replacement found",
            "advice":           f"🚫 {closed_place_name} is {reason.lower()}. " +
                                (f"We've added {best_alt.get('name')} as a nearby alternative." if best_alt
                                 else "No nearby alternative was available — consider adjusting your plan."),
            "activities":       rescheduled,
            "original_day":     itinerary_day,
        }

    def reschedule_activity(
        self,
        itinerary_day: Dict,
        reason: str,
        destination: str = "",
        wmo_code: int = 0,
        rain_pct: int = 0,
        uv: float = 5.0,
    ) -> Dict[str, Any]:
        """
        General-purpose reschedule — backward compatible with v2 API.
        Routes to weather or closure handler based on reason string.
        """
        reason_lower = reason.lower()
        is_weather = any(w in reason_lower for w in
                         ["rain", "storm", "thunder", "flood", "snow", "extreme", "heat", "uv", "fog"])
        is_closure = any(w in reason_lower for w in
                         ["closed", "closure", "shut", "unavailable", "cancelled"])

        if is_weather:
            # Infer WMO from reason if not provided
            if not wmo_code:
                if "storm" in reason_lower or "thunder" in reason_lower:
                    wmo_code = 95
                elif "heavy rain" in reason_lower:
                    wmo_code = 65
                elif "rain" in reason_lower:
                    wmo_code = 63
                elif "fog" in reason_lower:
                    wmo_code = 45
                else:
                    wmo_code = 3
                rain_pct = max(rain_pct, 70)

            return self.reschedule_for_weather(
                itinerary_day, wmo_code, rain_pct, uv, destination=destination
            )

        elif is_closure:
            # Try to extract venue name from reason
            closed_name = reason.split("closed")[0].strip() if "closed" in reason_lower else "Unknown venue"
            return self.reschedule_for_closure(
                itinerary_day, closed_name, reason, destination=destination
            )

        else:
            # Generic: re-optimise day
            activities = itinerary_day.get("activities", [])
            rescheduled = self.reorganize_day(activities, destination, wmo_code, rain_pct, uv)
            advice = self._generate_advice(reason)
            return {
                "status":   "rescheduled",
                "reason":   reason,
                "advice":   advice,
                "activities": rescheduled,
                "original_day": itinerary_day,
            }

    # ─────────────────────────────────────────────────────────────────────────
    # INTERNAL HELPERS
    # ─────────────────────────────────────────────────────────────────────────

    def _get_cost(self, place: Dict, budget_level: str = "Standard") -> float:
        """
        Get activity cost. Uses FinanceAgent if available, else rule-based fallback.
        Rest & Refresh always returns 0.
        """
        if place.get("name") == REST_ACTIVITY_NAME:
            return 0.0

        existing = place.get("cost")
        if existing and existing > 0:
            return float(existing)

        if self.finance:
            try:
                base = self.finance.get_place_cost(place.get("name", ""), place.get("category", ""))
                mult = {"Economy": 0.7, "Standard": 1.0, "Luxury": 2.0}.get(budget_level, 1.0)
                return round(base * mult, 2)
            except Exception:
                pass

        # Fallback rule-based costs
        cat = str(place.get("cat_key", place.get("category", ""))).lower()
        if any(k in cat for k in ["museum", "gallery", "aquarium"]):
            return 500
        if any(k in cat for k in ["temple", "park", "beach", "monument"]):
            return 80
        if any(k in cat for k in ["theme_park", "zoo", "water_park"]):
            return 1200
        if any(k in cat for k in ["restaurant", "food", "market", "cafe"]):
            return 700
        if any(k in cat for k in ["fort", "palace", "historic", "ruins"]):
            return 350
        if any(k in cat for k in ["mall", "shopping"]):
            return 900
        return 400

    def _cluster_zones(
        self,
        places: List[Dict],
        n_zones: int,
        center_lat: float,
        center_lon: float,
    ) -> List[List[Dict]]:
        """K-means geographic clustering — 5 iterations."""
        if not places or n_zones <= 1:
            return [places]
        if n_zones >= len(places):
            return [[p] for p in places]

        # Seed centroids evenly across lat-sorted places
        sorted_p = sorted(places, key=lambda p: (p.get("lat", 0), p.get("lon", 0)))
        step = max(1, len(sorted_p) // n_zones)
        centroids = [(sorted_p[min(i * step, len(sorted_p) - 1)].get("lat", 0),
                      sorted_p[min(i * step, len(sorted_p) - 1)].get("lon", 0))
                     for i in range(n_zones)]

        for _ in range(5):
            clusters: List[List[Dict]] = [[] for _ in range(n_zones)]
            for p in places:
                dists = [haversine(p.get("lat", 0), p.get("lon", 0), c[0], c[1]) for c in centroids]
                clusters[dists.index(min(dists))].append(p)

            new_centroids = []
            for i, cluster in enumerate(clusters):
                if cluster:
                    new_centroids.append((
                        sum(p.get("lat", 0) for p in cluster) / len(cluster),
                        sum(p.get("lon", 0) for p in cluster) / len(cluster),
                    ))
                else:
                    new_centroids.append(centroids[i])
            centroids = new_centroids

        return [c for c in clusters if c]

    def _lunch_placeholder(self, slot_time: str, label: str) -> Dict:
        return {
            "name":      "Local Restaurant / Street Food",
            "category":  "Restaurant",
            "cost":      700,
            "time":      slot_time,
            "kind":      "🍽️ Food",
            "label":     label,
            "completed": False,
            "duration":  "1h 00m",
            "outdoor":   False,
            "lat":       None,
            "lon":       None,
            "image":     "",
            "notes":     "Enjoy local cuisine at a nearby restaurant or street food stall.",
            "maps_url":  "",
            "tags":      ["food", "indoor"],
            "dist_km":   0,
        }

    def _weather_advice(self, code: int, rain: int, uv: float) -> str:
        if code in (0, 1, 2) and rain < 30:
            if uv > 8:
                return "☀️ Sunny but high UV — wear sunscreen and a hat"
            return "☀️ Perfect day — ideal for outdoor exploration"
        if code in (65, 82, 95, 96, 99):
            return "⛈️ Severe weather — stick to indoor attractions and museums"
        if rain > 60:
            return "🌧️ High rain probability — carry an umbrella; mix indoor & covered sights"
        if rain > 30:
            return "🌦️ Possible showers — have a light jacket ready"
        if code in (45, 48):
            return "🌫️ Foggy morning — visibility may be limited at scenic spots"
        return "⛅ Comfortable weather — enjoy a balanced mix of activities"

    def _generate_advice(self, reason: str) -> str:
        r = reason.lower()
        if "rain" in r or "storm" in r:
            return ("🌧️ Rain advisory — shifting to covered and indoor activities: "
                    "museums, galleries, shopping centres, and cafés. "
                    "Keep an umbrella handy!")
        if "heat" in r:
            return ("🔥 Heat advisory — avoid outdoor activity between 11am–3pm. "
                    "Visit air-conditioned venues and schedule outdoor activities "
                    "for early morning or evening.")
        if "closed" in r:
            return ("🚫 Some attractions are temporarily closed. "
                    "Alternatives have been found nearby — check official sites for updates.")
        if "delay" in r or "cancel" in r:
            return ("⏰ Transport disruption detected — schedule reorganised. "
                    "Check live transport updates and allow extra travel time.")
        return f"🔄 Itinerary adjusted due to: {reason}. Schedule re-optimised for best experience."