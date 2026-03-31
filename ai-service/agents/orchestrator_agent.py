"""
SmartTrip AI — Orchestrator Agent (Advanced Multi-Agent Trip Planner)
=====================================================================
Master pipeline that auto-processes through all sub-agents sequentially.
Collects weather, flights, hotels, restaurants, transport, and generates
a comprehensive trip plan.
"""

import sys
import os
import traceback
import random
from typing import Dict, Any, List, Optional
from datetime import datetime, timedelta
from models.tinyllama_loader import generate_response

# Ensure search-agents is importable
_SEARCH_AGENTS_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "search-agents")
if _SEARCH_AGENTS_DIR not in sys.path:
    sys.path.insert(0, _SEARCH_AGENTS_DIR)


class OrchestratorAgent:
    """
    Advanced multi-agent trip planner that sequentially processes through
    all available agents to build a comprehensive trip plan.
    """

    def __init__(self):
        # Core flags
        self._agents_loaded = False
        self._flight_agent = None
        self._hotel_agent = None
        self._weather_agent = None
        self._scraper_agent = None
        self._predictive_agent = None
        
        # Initialize getters as Nones to avoid AttributeErrors
        self._get_bus = lambda: None
        self._get_rail = lambda: None
        self._get_restaurant = lambda: None
        self._get_hospital = lambda: None
        self._get_predictive = lambda: None
        self._modern_shopping_agent = None  # Playwright-powered
        self._modern_bus_agent = None       # Playwright-powered

    def _lazy_load_agents(self):
        """Load search agents on first use to avoid slow startup."""
        if self._agents_loaded:
            return

        try:
            from search_agents import (
                SearchFlightAgent, SearchWeatherAgent,
                get_bus_agent, get_rail_agent, get_restaurant_agent,
                get_hospital_agent, get_shopping_agent
            )
            from agents.hotel_agent import HotelAgent as PremiumHotelAgent
            from agents.scraper_agent import ScraperAgent as SearchScraperAgent
            from agents.predictive_agent import PredictiveAgent
            
            current_dir = os.path.dirname(__file__)
            base_dir = os.path.dirname(current_dir)
            airports_path = os.path.join(base_dir, "search-agents", "airports.json")
            if not os.path.exists(airports_path):
                airports_path = os.path.join(base_dir, "search_agents", "airports.json")

            self._flight_agent = SearchFlightAgent(airports_path) if os.path.exists(airports_path) else SearchFlightAgent()
            self._hotel_agent = PremiumHotelAgent()
            self._weather_agent = SearchWeatherAgent()
            self._scraper_agent = SearchScraperAgent()
            self._predictive_agent = PredictiveAgent()
            
            # Successful assignment of real getters
            self._get_bus = get_bus_agent
            self._get_rail = get_rail_agent
            self._get_restaurant = get_restaurant_agent
            self._get_hospital = get_hospital_agent
            self._get_shopping = get_shopping_agent
            self._get_scraper = lambda: self._scraper_agent
            self._get_predictive = lambda: self._predictive_agent
            
            # Initialize Modern Shopping Agent (Lazy but holds state)
            try:
                from modern_shopping_agent import ModernShoppingAgent
                self._modern_shopping_agent = ModernShoppingAgent()
            except Exception as e:
                print(f"[Orchestrator] ⚠️ ModernShoppingAgent load error: {e}")
                
            try:
                from modern_bus_agent import ModernBusAgent
                self._modern_bus_agent = ModernBusAgent()
            except Exception as e:
                print(f"[Orchestrator] ⚠️ ModernBusAgent load error: {e}")
            
            self._agents_loaded = True
            print("[Orchestrator] ✅ Advanced Agents Loaded Successfully")
        except Exception as e:
            print(f"[Orchestrator] ⚠️  Agent loading error: {e}")
            if not hasattr(self, "_get_restaurant"): self._get_restaurant = lambda: None
            if not hasattr(self, "_get_predictive"): self._get_predictive = lambda: None
    def plan_trip(self, request: Dict[str, Any]) -> Dict[str, Any]:
        """
        Master endpoint — runs all agents in sequence and returns comprehensive results.
        
        Input:
            source:       Source city (e.g., "Chennai")
            destination:  Destination city (e.g., "Delhi")
            from_date:    Start date (YYYY-MM-DD)
            to_date:      End date (YYYY-MM-DD)
            days:         Number of days
            vibe:         Trip vibe ("adventure", "relaxation", "culture", etc.)
            budget:       Total budget
            travelers:    Number of travelers
            interests:    List of interests
        
        Returns: Comprehensive trip data from all agents.
        """
        self._lazy_load_agents()
        
        source = request.get("source", "")
        destination = request.get("destination", "")
        from_date = request.get("from_date", datetime.now().strftime("%Y-%m-%d"))
        to_date = request.get("to_date", "")
        days = request.get("days", 3)
        vibe = request.get("vibe", "general")
        budget = request.get("budget", 10000)
        travelers = request.get("travelers", 1)
        interests = request.get("interests", [])
        
        if not to_date:
            start = datetime.strptime(from_date, "%Y-%m-%d")
            to_date = (start + timedelta(days=days)).strftime("%Y-%m-%d")
        
        print(f"\n{'='*60}")
        print(f"  🚀 ORCHESTRATOR: Planning {days}-day trip")
        print(f"  📍 {source} → {destination}")
        print(f"  📅 {from_date} to {to_date}")
        print(f"  🎯 Vibe: {vibe} | Budget: ₹{budget}")
        print(f"{'='*60}\n")
        
        result = {
            "source": source,
            "destination": destination,
            "from_date": from_date,
            "to_date": to_date,
            "days": days,
            "vibe": vibe,
            "budget": budget,
            "travelers": travelers,
            "pipeline_status": {},
        }
        
        # ── Step 1: Weather ────────────────────────────────────────────
        print("  [1/9] 🌦️ Fetching weather forecast...")
        try:
            if self._weather_agent:
                weather = self._weather_agent.current_weather(destination)
                forecast = self._weather_agent.forecast_15day(destination)
                result["weather"] = {
                    "current": weather,
                    "forecast": forecast,
                }
                result["pipeline_status"]["weather"] = "✅"
            else:
                result["weather"] = {"error": "Weather agent not available"}
                result["pipeline_status"]["weather"] = "⚠️"
        except Exception as e:
            print(f"    Weather error: {e}")
            result["weather"] = {"error": str(e)}
            result["pipeline_status"]["weather"] = "❌"
        
        # ── Step 2: Flights ────────────────────────────────────────────
        print("  [2/9] ✈️ Searching flights...")
        try:
            if self._flight_agent and source:
                flights = self._flight_agent.search_flights(source, destination, from_date)
                route = self._flight_agent.route_info(source, destination)
                result["flights"] = {
                    "search_results": flights,
                    "route_info": route,
                    "booking_links": flights.get("booking_links", {}),
                }
                result["pipeline_status"]["flights"] = "✅"
            else:
                result["flights"] = {"note": "No source city provided or flight agent unavailable"}
                result["pipeline_status"]["flights"] = "⚠️"
        except Exception as e:
            print(f"    Flights error: {e}")
            result["flights"] = {"error": str(e)}
            result["pipeline_status"]["flights"] = "❌"
        
        # ── Step 3: Hotels ─────────────────────────────────────────────
        print("  [3/9] 🏨 Finding hotels...")
        try:
            if self._hotel_agent:
                hotels = self._hotel_agent.search_hotels(
                    destination=destination,
                    check_in=from_date,
                    check_out=to_date,
                    guests=travelers
                )
                result["hotels"] = hotels
                result["pipeline_status"]["hotels"] = "✅"
        except Exception as e:
            print(f"    Hotels error: {e}")
            result["hotels"] = {"error": str(e)}
            result["pipeline_status"]["hotels"] = "❌"
        
        # ── Step 3.5: Sightseeing ──────────────────────────────────────
        print("  [4/9] 🏛️ Exploring city highlights & places...")
        try:
            scraper = self._get_scraper()
            if scraper:
                places = scraper.explore_city_places(destination)
                result["sightseeing"] = places
                result["pipeline_status"]["sightseeing"] = "✅"
            else:
                result["pipeline_status"]["sightseeing"] = "⚠️"
        except Exception as e:
            print(f"    Sightseeing error: {e}")
            result["sightseeing"] = {"error": str(e)}
            result["pipeline_status"]["sightseeing"] = "❌"

        # ── Step 4: Restaurants ────────────────────────────────────────
        print("  [5/9] 🍽️ Finding restaurants & food...")
        try:
            restaurant_agent = self._get_restaurant()
            if restaurant_agent:
                food_data = restaurant_agent.find_nearby(destination)
                famous = restaurant_agent.famous_foods(destination)
                result["restaurants"] = {
                    "nearby": food_data,
                    "famous_foods": famous,
                }
                result["pipeline_status"]["restaurants"] = "✅"
        except Exception as e:
            print(f"    Restaurants error: {e}")
            result["restaurants"] = {"error": str(e)}
            result["pipeline_status"]["restaurants"] = "❌"
        
        # ── Step 5: Transport (Bus + Rail) ─────────────────────────────
        print("  [6/9] 🚌🚂 Checking transport options...")
        try:
            transport = {}
            
            try:
                bus_agent = self._get_bus()
                if bus_agent and source:
                    buses = bus_agent.search_buses(source, destination, from_date)
                    transport["buses"] = buses
            except Exception as e:
                transport["buses"] = {"error": str(e)}
            
            try:
                rail_agent = self._get_rail()
                if rail_agent and source:
                    trains = rail_agent.trains_between(source, destination)
                    transport["trains"] = trains
            except Exception as e:
                transport["trains"] = {"error": str(e)}
            
            result["transport"] = transport
            result["pipeline_status"]["transport"] = "✅"
        except Exception as e:
            print(f"    Transport error: {e}")
            result["transport"] = {"error": str(e)}
            result["pipeline_status"]["transport"] = "❌"
        
        # ── Step 7: Predictive Insights ────────────────────────────────
        print("  [7/9] 🔮 Predicting crowd levels & price trends...")
        try:
            predictive = self._get_predictive()
            if predictive:
                crowds = predictive.predict_crowd_levels(destination, from_date)
                prices = predictive.predict_price_trends(destination, {"departure": from_date})
                result["predictive"] = {
                    "crowds": crowds,
                    "prices": prices
                }
                result["pipeline_status"]["predictive"] = "✅"
            else:
                result["pipeline_status"]["predictive"] = "⚠️"
        except Exception as e:
            print(f"    Predictive error: {e}")
            result["predictive"] = {"error": str(e)}
            result["pipeline_status"]["predictive"] = "❌"

        # ── Step 8: Hospitals (Safety) ─────────────────────────────────
        print("  [8/9] 🏥 Finding nearby hospitals...")
        try:
            hospital_agent = self._get_hospital()
            if hospital_agent:
                hospitals = hospital_agent.find_nearby(destination)
                result["hospitals"] = hospitals
                result["pipeline_status"]["hospitals"] = "✅"
        except Exception as e:
            print(f"    Hospitals error: {e}")
            result["hospitals"] = {"error": str(e)}
            result["pipeline_status"]["hospitals"] = "❌"
        
        # ── Step 9: Shopping ───────────────────────────────────────────
        print("  [9/9] 🛍️ Finding shopping options...")
        try:
            shopping_agent = self._get_shopping()
            if shopping_agent:
                shopping = shopping_agent.search_products(f"best {vibe} essentials for {destination}")
                result["shopping"] = shopping
                result["pipeline_status"]["shopping"] = "✅"
        except Exception as e:
            print(f"    Shopping error: {e}")
            result["shopping"] = {"error": str(e)}
            result["pipeline_status"]["shopping"] = "❌"
        
        print(f"\n{'='*60}")
        print(f"  ✅ ORCHESTRATOR: Pipeline complete!")
        status = result["pipeline_status"]
        success = sum(1 for v in status.values() if v == "✅")
        print(f"  {success}/{len(status)} agents succeeded")
        print(f"{'='*60}\n")
        
        return result

    # ── Individual agent queries (for on-demand sub-feature access) ────────

    def flight_search(self, origin: str, destination: str, date: str) -> Dict:
        """Full flight search with ADS-B + booking links."""
        self._lazy_load_agents()
        if not self._flight_agent:
            return {"error": "Flight agent not available"}
        return self._flight_agent.search_flights(origin, destination, date)

    def flight_live_near(self, airport: str, radius: int = 60) -> Dict:
        """Live aircraft near an airport."""
        self._lazy_load_agents()
        if not self._flight_agent:
            return {"error": "Flight agent not available"}
        return self._flight_agent.live_near_airport(airport, radius)

    def flight_find_airport(self, query: str) -> List[Dict]:
        """Find airports by any query."""
        self._lazy_load_agents()
        if not self._flight_agent:
            return []
        return self._flight_agent.find_airport(query)

    def flight_airports_by_country(self, country: str) -> List[Dict]:
        """All airports in a country."""
        self._lazy_load_agents()
        if not self._flight_agent:
            return []
        return self._flight_agent.airports_by_country(country)

    def flight_airports_by_city(self, city: str) -> List[Dict]:
        """Airports in a city."""
        self._lazy_load_agents()
        if not self._flight_agent:
            return []
        return self._flight_agent.airports_by_city(city)

    def flight_route_info(self, origin: str, destination: str) -> Dict:
        """Route info between two airports."""
        self._lazy_load_agents()
        if not self._flight_agent:
            return {"error": "Flight agent not available"}
        return self._flight_agent.route_info(origin, destination)

    def flight_nearest(self, lat: float, lon: float, n: int = 5) -> List[Dict]:
        """Nearest airports to coordinates."""
        self._lazy_load_agents()
        if not self._flight_agent:
            return []
        return self._flight_agent.nearest_airports(lat, lon, n)

    def flight_booking_links(self, origin: str, destination: str, date: str) -> Dict:
        """Booking links only."""
        self._lazy_load_agents()
        if not self._flight_agent:
            return {"error": "Flight agent not available"}
        return self._flight_agent.get_booking_links(origin, destination, date)

    def flight_db_stats(self) -> Dict:
        """Airport database statistics."""
        self._lazy_load_agents()
        if not self._flight_agent:
            return {"error": "Flight agent not available"}
        return self._flight_agent.db.stats

    # ══════════════════════════════════════════════════════════════════════════
    #  TRAIN EXPLORER WRAPPERS
    # ══════════════════════════════════════════════════════════════════════════

    def train_search(self, origin: str, destination: str, date: str = ""):
        """[1] Search trains between stations."""
        self._lazy_load_agents()
        agent_getter = self._get_rail
        agent = agent_getter() if callable(agent_getter) else agent_getter
        if not agent: return {"error": "Rail agent not loaded"}
        raw_trains = agent.trains_between(origin, destination)
        
        # Resolve distance for fare estimation
        dist_km = 500 # fallback
        try:
            route = agent.db.trains_between(origin, destination) # This often has distance if indexed
            if route and isinstance(route, list) and len(route) > 0:
                dist_km = route[0].get("distance_km", 500)
        except: pass
        
        normalized = []
        for t in raw_trains:
            # Estimate fare based on distance
            est_p = int(dist_km * 1.5 + 100)
            normalized.append({
                "name":          t.get("name", "Unknown Train"),
                "number":        t.get("number", ""),
                "operator":      "Indian Railways",
                "provider":      "IRCTC",
                "departure_time": t.get("departure", "N/A"),
                "arrival_time":   t.get("arrival", "N/A"),
                "source":        t.get("from_name", "") or t.get("from_code", ""),
                "destination":   t.get("to_name", "") or t.get("to_code", ""),
                "from":          t.get("from_code", ""),
                "to":            t.get("to_code", ""),
                "price":         "Check fare",
                "fare_estimate": { "min_fare": 0, "display": "Check fare" },
                "type":          "train",
                "is_live":       False,
                "is_booking":    True,
                "booking_url":   f"https://www.confirmtkt.com/train-running-status/{t.get('number','')}"
            })
            
        return {"trains": normalized}

    def train_find(self, query: str):
        """[2] Search train by name or number."""
        self._lazy_load_agents()
        agent_getter = self._get_rail
        agent = agent_getter() if callable(agent_getter) else agent_getter
        if not agent: return {"error": "Rail agent not loaded"}
        return {"trains": agent.search_train(query)}

    def train_live_status(self, train_number: str):
        """[3] Live running status of a train."""
        self._lazy_load_agents()
        agent_getter = self._get_rail
        agent = agent_getter() if callable(agent_getter) else agent_getter
        if not agent: return {"error": "Rail agent not loaded"}
        return agent.live_status(train_number)

    def train_pnr_status(self, pnr: str):
        """[4] PNR status check."""
        self._lazy_load_agents()
        agent_getter = self._get_rail
        agent = agent_getter() if callable(agent_getter) else agent_getter
        if not agent: return {"error": "Rail agent not loaded"}
        return agent.pnr_status(pnr)

    def train_route(self, train_number: str):
        """[5] Full route schedule for a train."""
        self._lazy_load_agents()
        agent_getter = self._get_rail
        agent = agent_getter() if callable(agent_getter) else agent_getter
        if not agent: return {"error": "Rail agent not loaded"}
        return agent.get_route(train_number)

    def train_service(self, train_number: str):
        """[6] Service info for a train."""
        self._lazy_load_agents()
        agent_getter = self._get_rail
        agent = agent_getter() if callable(agent_getter) else agent_getter
        if not agent: return {"error": "Rail agent not loaded"}
        return agent.get_service_info(train_number)

    async def bus_search(self, origin: str, destination: str, date: str):
        """Search for buses between cities with live data support."""
        self._lazy_load_agents()
        agent_getter = self._get_bus
        agent = agent_getter() if callable(agent_getter) else agent_getter
        if not agent: return {"error": "Bus agent not loaded"}
        
        # 1. Get legacy data (distance, road info, estimated operators)
        result = agent.search_buses(origin, destination, date)
        
        # 2. Get live data if ModernBusAgent is available
        if self._modern_bus_agent and "error" not in result:
            try:
                # Convert date from YYYY-MM-DD (BusAgent) to DD-MM-YYYY (AbhiBus)
                # If date is already DD-MM-YYYY, use it as is
                api_date = date
                if "-" in date and len(date.split("-")[0]) == 4:
                    y, m, d = date.split("-")
                    api_date = f"{d}-{m}-{y}"
                
                print(f"[Orchestrator] Fetching live buses for {origin} -> {destination} on {api_date}")
                live_buses = await self._modern_bus_agent.search_buses_live(origin, destination, api_date)
                
                if live_buses:
                    # Clean up price strings for the frontend
                    for b in live_buses:
                        b['type'] = 'bus'
                        b['is_live'] = True
                        b['is_booking'] = True
                        b['provider'] = 'AbhiBus'
                        
                    # Prepend live buses to the fallback services so they show up first
                    legacy_services = result.get('services', [])
                    result['services'] = live_buses + legacy_services
                    result['live_count'] = len(live_buses)
                    result['note'] = f"Showing {len(live_buses)} live services from AbhiBus. Estimates provided as fallback."
                else:
                    result['live_count'] = 0
            except Exception as e:
                print(f"[Orchestrator] ⚠️ Live bus search error: {e}")
                result['live_count'] = 0
                
        return result

    def train_stations(self, query: str):
        """[7] Station suggestions."""
        self._lazy_load_agents()
        agent_getter = self._get_rail
        agent = agent_getter() if callable(agent_getter) else agent_getter
        if not agent: return []
        return agent.find_stations(query)

    # ══════════════════════════════════════════════════════════════════════════
    #  HOTEL EXPLORER WRAPPERS
    # ══════════════════════════════════════════════════════════════════════════

    def hotel_search(self, destination: str, check_in: str = "", check_out: str = "", guests: int = 2, scrape: bool = True):
        """[1] Search for hotels in a city."""
        self._lazy_load_agents()
        if not self._hotel_agent: return {"error": "Hotel agent not available"}
        return self._hotel_agent.search_hotels(destination, check_in, check_out, guests, scrape=scrape)

    def hotel_get_details(self, hotel_name: str, city: str, check_in: str = "", check_out: str = "", guests: int = 2):
        """[2] Get full details for a specific hotel."""
        self._lazy_load_agents()
        if not self._hotel_agent: return {"error": "Hotel agent not available"}
        return self._hotel_agent.get_hotel_details(hotel_name, city, check_in, check_out, guests)

    # ══════════════════════════════════════════════════════════════════════════
    #  SHOPPING EXPLORER WRAPPERS
    # ══════════════════════════════════════════════════════════════════════════

    async def shopping_search(self, query: str, budget: int = None, category: str = "", platform: str = "all"):
        """[1] Search for products across platforms."""
        self._lazy_load_agents()
        if self._modern_shopping_agent:
            return await self._modern_shopping_agent.search_products(query, budget=budget, category=category, platform=platform)
        
        agent_getter = self._get_shopping
        agent = agent_getter() if callable(agent_getter) else agent_getter
        if not agent: return {"error": "Shopping agent not loaded"}
        return agent.search_products(query, budget=budget, category=category, platform=platform)

    async def shopping_get_recommendations(self, product_name: str):
        """[2] Get AI-powered product recommendations."""
        self._lazy_load_agents()
        
        # 1. Fetch some real context from the shopping agent
        context_data = {}
        if self._modern_shopping_agent:
            try:
                raw_data = await self._modern_shopping_agent.get_recommendations(product_name)
                # Extract some prices/names for the LLM to be grounded
                budget_items = [p['title'] for p in raw_data.get('budget_options', [])[:2]]
                premium_items = [p['title'] for p in raw_data.get('premium_options', [])[:2]]
                context_data = {"budget": budget_items, "premium": premium_items}
            except:
                pass

        # 2. Ask LLM for intelligent advice
        print(f"[Shopping] Requesting recommendations for: {product_name}")
        prompt = f"""You are a smart shopping assistant. The user is interested in: "{product_name}".
Based on this, suggest 4 distinct recommendation tiers:
1. "Best Value" (Great features for the price)
2. "Budget Alternative" (Cheaper but reliable)
3. "Premium Choice" (High-end, best features)
4. "Smart Alternative" (A different but related product)

For each, provide a specific product name and a 1-sentence "reason" why it's a good pick.
Contextual Market Info: {context_data}

Return as a JSON list of objects with keys: "name", "reason", "tier".
Do not include any preamble, markdown formatting, or text except the raw JSON array.
"""
        response = generate_response(prompt, max_tokens=400)
        print(f"[Shopping] Recs LLM Response: {response[:100]}...")
        try:
            import json
            import re
            clean_json = response.strip()
            # Remove Markdown code blocks
            if "```json" in clean_json:
                clean_json = clean_json.split("```json")[-1].split("```")[0].strip()
            elif "```" in clean_json:
                clean_json = clean_json.split("```")[-1].split("```")[0].strip()

            # Extract array part
            start = clean_json.find('[')
            end = clean_json.rfind(']') + 1
            if start != -1 and end > start:
                clean_json = clean_json[start:end]

            # CRITICAL: Strip illegal trailing commas before closing braces/brackets
            clean_json = re.sub(r',\s*([\]}])', r'\1', clean_json)
            
            recs = json.loads(clean_json)
            
            # Ensure recs is a list
            if not isinstance(recs, list):
                if isinstance(recs, dict):
                    # If it's a single object with keys, try to see if it's the wrapper
                    if "recommendations" in recs and isinstance(recs["recommendations"], list):
                        recs = recs["recommendations"]
                    else:
                        recs = [recs]
                else:
                    recs = []

            print(f"[Shopping] Successfully parsed {len(recs)} recommendations")
            return {"recommendations": recs}
        except Exception as e:
            print(f"[Shopping] Recs LLM Parse error: {e} | Raw response snippet: {response[:100]}")
            # Robust fallback
            return {
                "recommendations": [
                    {"name": f"Recommended {product_name}", "reason": "Best overall rating and balance of features.", "tier": "Best Value"},
                    {"name": f"Economic {product_name}", "reason": "Most affordable option without compromising core utility.", "tier": "Budget Alternative"},
                    {"name": f"Elite {product_name}", "reason": "Top-tier performance and premium build quality.", "tier": "Premium Choice"},
                    {"name": "Complementary Accessory", "reason": "Enhances the primary product experience.", "tier": "Smart Pick"}
                ]
            }

    async def shopping_city_items(self, city: str):
        """[3] Get city specialties to shop, using LLM, then fetching real products."""
        self._lazy_load_agents()
        prompt = f"""You are a local shopping expert for {city}. 
List the top 4 unique, famous, or must-buy specialties, handicrafts, or souvenirs from {city}.
For each item, provide:
1. Name of the item
2. Brief description of why it's famous
3. Price range (Budget/Moderate/Premium)

Return as a JSON list of objects with keys: "name", "description", "price_range".
Do not include any preamble, markdown formatting, or text except the raw JSON array.
"""
        print(f"[Shopping] Requesting specialties for city: {city}")
        response = generate_response(prompt, max_tokens=600)
        
        items = []
        try:
            # Multi-stage cleaning for LLM response
            clean_json = response.strip()
            if "```json" in clean_json:
                clean_json = clean_json.split("```json")[-1].split("```")[0].strip()
            elif "```" in clean_json:
                clean_json = clean_json.split("```")[-1].split("```")[0].strip()

            # Ensure we only take the part between [ and ]
            start_idx = clean_json.find('[')
            end_idx = clean_json.rfind(']') + 1
            if start_idx != -1 and end_idx > start_idx:
                clean_json = clean_json[start_idx:end_idx]

            # Stripping illegal trailing commas
            import re
            clean_json = re.sub(r',\s*([\]}])', r'\1', clean_json)
            
            import json
            items = json.loads(clean_json)
            
            # Ensure items is a list
            if not isinstance(items, list):
                if isinstance(items, dict): items = [items]
                else: items = []

            # SANITIZE: Ensure each item is a dict, not a plain string
            sanitized_items = []
            for raw_item in items:
                if isinstance(raw_item, str):
                    sanitized_items.append({"name": raw_item, "description": "Local specialty.", "price_range": "Moderate"})
                elif isinstance(raw_item, dict):
                    # HARDEN: Resolve dict as price_range
                    pr = raw_item.get('price_range', 'Moderate')
                    if isinstance(pr, dict):
                        pr = pr.get('label') or pr.get('value') or 'Moderate'
                    
                    sanitized_items.append({
                        "name": str(raw_item.get('name', 'Specialty')),
                        "description": str(raw_item.get('description', 'Local specialty item.')),
                        "price_range": str(pr)
                    })
            
            items = sanitized_items
            print(f"[Shopping] Successfully parsed {len(items)} specialties")
        except Exception as e:
            print(f"[Shopping] LLM Parse error: {e}")
            items = [
                {"name": "Traditional Handicrafts", "description": "Local artisanal items.", "price_range": "Moderate"},
                {"name": "Local Textiles", "description": "Authentic fabrics.", "price_range": "Premium"},
                {"name": "Food Delicacies", "description": "Famous snacks.", "price_range": "Budget"},
            ]

        # Fetch real products for each item concurrently
        print(f"[Shopping] Fetching real products for {len(items)} specialties in {city}...")
        
        async def fetch_for_item(item):
            query = f"{item['name']} {city}"
            try:
                search_res = await self.shopping_search(query)
                if not isinstance(search_res, dict):
                    print(f"[Shopping] Warning: search_res for '{query}' is not a dict: {search_res}")
                    search_res = {"products": []}
                    
                products = search_res.get('products', [])
                
                # HARDEN: Ensure each product has a primitive price
                clean_products = []
                for p in products:
                    if isinstance(p.get('price'), dict):
                        p['price'] = p['price'].get('value') or p['price'].get('amount') or 0
                    try:
                        p['price'] = int(p.get('price', 0))
                    except:
                        p['price'] = 0
                    clean_products.append(p)
                
                item['products'] = clean_products[:3]
            except:
                item['products'] = []
            return item

        import asyncio
        tasks = [fetch_for_item(item) for item in items]
        enriched_items = await asyncio.gather(*tasks)

        return {"items": enriched_items, "city": city}

    async def shopping_detail(self, url: str):
        """[4] Get deep details for a specific product URL."""
        self._lazy_load_agents()
        if self._modern_shopping_agent:
            return await self._modern_shopping_agent.get_product_details(url)
        return {"error": "Deep details only supported via ModernShoppingAgent"}

    # ══════════════════════════════════════════════════════════════════════════
    #  HOSPITAL EXPLORER WRAPPERS
    # ══════════════════════════════════════════════════════════════════════════

    def hospital_search(self, location: str, radius_m: int = 5000, limit: int = 20, enrich: int = 1):
        """Search for nearby hospitals and healthcare facilities."""
        self._lazy_load_agents()
        agent_getter = self._get_hospital
        agent = agent_getter() if callable(agent_getter) else agent_getter
        if not agent: return {"error": "Hospital search agent not loaded"}
        return agent.find_nearby(location, radius_m=radius_m, limit=limit, enrich=enrich)

    def hospital_emergency(self, location: str):
        """Search for emergency-ready hospitals and local helpline numbers."""
        self._lazy_load_agents()
        agent_getter = self._get_hospital
        agent = agent_getter() if callable(agent_getter) else agent_getter
        if not agent: return {"error": "Hospital search agent not loaded"}
        return agent.emergency_near(location)
