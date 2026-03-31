import re
import requests

try:
    from duckduckgo_search import DDGS
except ImportError:
    DDGS = None


class FinanceAgent:
    """
    Handles trip budget estimation, currency conversion, and cost analysis.
    Uses real-world heuristics and DuckDuckGo search to extract costs.
    No LLM dependency — pure regex extraction from search snippets.
    """

    def __init__(self):
        self.ratios = {
            "food":       0.25,
            "stay":       0.40,
            "transport":  0.15,
            "activities": 0.20,
        }

        # Fallback tier costs in INR per person per day
        self.tier_costs = {
            "tier_1": 4500,   # Mumbai, Delhi, London, NYC, Dubai, Tokyo…
            "tier_2": 2500,   # Chennai, Hyderabad, Bangkok, Bali…
            "tier_3": 1500,   # Smaller towns, rural areas
        }

        # Known city → tier mapping (avoids a search round-trip)
        self.city_tiers = {
            "tier_1": [
                "london", "paris", "tokyo", "new york", "new york city", "nyc",
                "switzerland", "zurich", "geneva", "dubai", "singapore", "mumbai",
                "delhi", "new delhi", "sydney", "amsterdam", "hong kong", "seoul",
                "los angeles", "san francisco", "chicago", "toronto", "melbourne",
            ],
            "tier_2": [
                "hyderabad", "chennai", "bangalore", "bengaluru", "kolkata", "pune",
                "ahmedabad", "jaipur", "bali", "bangkok", "vietnam", "hanoi",
                "ho chi minh", "kuala lumpur", "istanbul", "cairo", "mexico city",
                "buenos aires", "rio de janeiro", "cape town", "nairobi",
            ],
            "tier_3": [
                "mysore", "mysuru", "madurai", "varanasi", "amritsar", "rishikesh",
                "hampi", "coorg", "ooty", "kodaikanal", "manali", "shimla",
            ],
        }

        # Exchange rates to INR (static fallback — updated via _fetch_rate)
        self._rate_cache: dict = {}

    # ── Public API ────────────────────────────────────────────────────────────

    def estimate_trip_budget(
        self,
        destination: str,
        days: int,
        travelers: int,
        level: str = "Standard",
    ) -> dict:
        """
        Estimate a realistic trip budget.

        Args:
            destination : city or country name
            days        : number of travel days
            travelers   : number of people
            level       : 'Economy' | 'Standard' | 'Luxury'

        Returns:
            dict with total, per_day, breakdown, currency, source
        """
        print(f"[FinanceAgent] Estimating budget → {destination} | {days}d | {travelers}p | {level}")

        base_daily, source = self._get_base_cost(destination)

        level_mult = {"Economy": 0.6, "Standard": 1.0, "Luxury": 2.5}.get(level, 1.0)
        per_person_daily = base_daily * level_mult

        # Group discount: each extra person adds ~75% of solo cost (shared stays etc.)
        scale = 1.0 if travelers == 1 else 1.0 + (travelers - 1) * 0.75
        total = per_person_daily * days * scale

        return {
            "destination": destination,
            "days":        days,
            "travelers":   travelers,
            "level":       level,
            "total":       round(total, 2),
            "per_day":     round(per_person_daily * scale, 2),
            "per_person_per_day": round(per_person_daily, 2),
            "food":        round(total * self.ratios["food"], 2),
            "stay":        round(total * self.ratios["stay"], 2),
            "transport":   round(total * self.ratios["transport"], 2),
            "activities":  round(total * self.ratios["activities"], 2),
            "currency":    "INR",
            "source":      source,
        }

    def convert_currency(self, amount: float, from_currency: str, to_currency: str = "INR") -> dict:
        """
        Convert between currencies using free ExchangeRate-API (no key needed).
        Falls back to static rates if unavailable.
        """
        rate = self._fetch_rate(from_currency.upper(), to_currency.upper())
        converted = round(amount * rate, 2)
        return {
            "amount":        amount,
            "from":          from_currency.upper(),
            "to":            to_currency.upper(),
            "rate":          rate,
            "converted":     converted,
        }

    def get_place_cost(self, place_name: str, category: str) -> float:
        """Heuristic cost estimate (INR) for a specific activity/place type."""
        cat = category.lower()
        if any(k in cat for k in ["museum", "gallery", "fort", "palace"]):  return 500
        if any(k in cat for k in ["temple", "church", "mosque", "park", "beach", "lake"]): return 50
        if any(k in cat for k in ["mall", "shopping", "market"]):           return 1000
        if any(k in cat for k in ["restaurant", "café", "cafe", "food"]):   return 800
        if any(k in cat for k in ["historic", "heritage", "monument"]):     return 300
        if any(k in cat for k in ["adventure", "sport", "trek", "safari"]): return 1500
        if any(k in cat for k in ["spa", "resort", "luxury"]):              return 3000
        return 400  # generic fallback

    def print_budget(self, budget: dict):
        """Pretty-print a budget dict returned by estimate_trip_budget."""
        sep = "─" * 50
        print(f"\n  ┌{sep}")
        print(f"  │  💰 Trip Budget — {budget['destination']}")
        print(f"  ├{sep}")
        print(f"  │  Travelers  : {budget['travelers']}  |  Days: {budget['days']}  |  Level: {budget['level']}")
        print(f"  │  Per person / day : ₹{budget['per_person_per_day']:,.0f}")
        print(f"  │  Per day (group)  : ₹{budget['per_day']:,.0f}")
        print(f"  ├{sep}")
        print(f"  │  🍽  Food        : ₹{budget['food']:>10,.0f}")
        print(f"  │  🏨  Stay        : ₹{budget['stay']:>10,.0f}")
        print(f"  │  🚌  Transport   : ₹{budget['transport']:>10,.0f}")
        print(f"  │  🎭  Activities  : ₹{budget['activities']:>10,.0f}")
        print(f"  ├{sep}")
        print(f"  │  💵  TOTAL       : ₹{budget['total']:>10,.0f}")
        print(f"  │  📡  Source      : {budget['source']}")
        print(f"  └{sep}\n")

    # ── Internal helpers ──────────────────────────────────────────────────────

    def _get_base_cost(self, destination: str) -> tuple[float, str]:
        """
        Returns (daily_cost_INR, source_label).
        Priority: known city map → DuckDuckGo search → tier fallback.
        """
        dest = destination.lower().strip()

        # 1. Known city lookup
        for tier, cities in self.city_tiers.items():
            if any(c in dest for c in cities):
                cost = self.tier_costs[tier]
                print(f"[FinanceAgent] Known city tier ({tier}): ₹{cost}/day")
                return cost, f"known-city ({tier})"

        # 2. DuckDuckGo search → regex extract
        if DDGS:
            cost = self._search_daily_cost(destination)
            if cost:
                return cost, "duckduckgo-search"

        # 3. Safe default
        print(f"[FinanceAgent] Falling back to tier_2 default")
        return self.tier_costs["tier_2"], "default-tier-2"

    def _search_daily_cost(self, destination: str) -> float | None:
        """
        Search DuckDuckGo for average daily travel cost and extract a number
        using regex — no LLM required.
        Returns float (INR) or None if extraction fails.
        """
        queries = [
            f"average daily travel budget {destination} INR per person 2024",
            f"how much does it cost to travel {destination} per day rupees",
            f"{destination} travel cost per day India rupees budget",
        ]

        snippets = []
        try:
            with DDGS() as ddgs:
                for q in queries:
                    results = list(ddgs.text(q, max_results=3))
                    snippets.extend(r.get("body", "") for r in results)
                    if len(snippets) >= 6:
                        break
        except Exception as e:
            print(f"[FinanceAgent] DuckDuckGo search failed: {e}")
            return None

        text = " ".join(snippets)

        # Pattern 1: "₹X,XXX" or "INR X,XXX" or "Rs. X,XXX"
        patterns = [
            r'(?:₹|INR|Rs\.?)\s*([\d,]+)',              # ₹2,500 or INR 2500
            r'([\d,]+)\s*(?:INR|rupees?|Rs\.?)',         # 2500 INR
            r'(\d{3,5})\s*(?:per day|a day|daily)',      # 3000 per day
        ]

        candidates = []
        for pat in patterns:
            for m in re.finditer(pat, text, re.IGNORECASE):
                raw = m.group(1).replace(",", "")
                try:
                    val = float(raw)
                    if 300 <= val <= 30000:   # Sanity range (INR per day)
                        candidates.append(val)
                except ValueError:
                    continue

        if not candidates:
            print(f"[FinanceAgent] No cost found in search results for '{destination}'")
            return None

        # Use median to avoid outliers
        candidates.sort()
        mid = len(candidates) // 2
        median_cost = candidates[mid]
        print(f"[FinanceAgent] Search extracted ₹{median_cost}/day from {len(candidates)} values")
        return median_cost

    def _fetch_rate(self, from_cur: str, to_cur: str) -> float:
        """
        Fetch exchange rate from open.er-api.com (free, no key).
        Falls back to static rates if unavailable.
        """
        cache_key = f"{from_cur}_{to_cur}"
        if cache_key in self._rate_cache:
            return self._rate_cache[cache_key]

        STATIC_TO_INR = {
            "USD": 83.5, "EUR": 90.2, "GBP": 105.8, "JPY": 0.56,
            "AUD": 54.3, "CAD": 61.4, "SGD": 62.1, "AED": 22.7,
            "THB": 2.35, "MYR": 17.8, "IDR": 0.0053, "CNY": 11.5,
        }

        try:
            url = f"https://open.er-api.com/v6/latest/{from_cur}"
            r = requests.get(url, timeout=8)
            data = r.json()
            if data.get("result") == "success":
                rate = data["rates"].get(to_cur)
                if rate:
                    self._rate_cache[cache_key] = rate
                    print(f"[FinanceAgent] Live rate {from_cur}→{to_cur}: {rate}")
                    return rate
        except Exception as e:
            print(f"[FinanceAgent] Rate fetch failed: {e}, using static fallback")

        # Static fallback
        if from_cur == to_cur:
            return 1.0
        if to_cur == "INR":
            return STATIC_TO_INR.get(from_cur, 83.5)
        if from_cur == "INR":
            return round(1.0 / STATIC_TO_INR.get(to_cur, 83.5), 6)
        # Cross rate via INR
        a = STATIC_TO_INR.get(from_cur, 83.5)
        b = STATIC_TO_INR.get(to_cur, 83.5)
        return round(a / b, 6)


# ── Quick demo ────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    agent = FinanceAgent()

    # Budget estimate
    budget = agent.estimate_trip_budget("Chennai", days=5, travelers=2, level="Standard")
    agent.print_budget(budget)

    # Currency conversion
    conv = agent.convert_currency(100, "USD", "INR")
    print(f"  💱 100 USD = ₹{conv['converted']} (rate: {conv['rate']})")

    # Place costs
    for cat in ["museum", "beach", "restaurant", "adventure"]:
        print(f"  🎯 {cat:<14} → ₹{agent.get_place_cost('', cat)}")