"""
SmartTrip AI Service — FastAPI Server v3
==========================================
Provides AI-powered travel assistance using TinyLlama + Search Agents.
Supports all 12 modules + Advanced Orchestrator + Search Agents.
"""

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import uvicorn
import queue
import json
import threading
import contextlib
import requests

from models.tinyllama_loader import load_model, generate_response, get_model_status

# Import core agents
from agents.planner_agent import PlannerAgent
from agents.recommendation_agent import RecommendationAgent
from agents.analyst_agent import AnalystAgent
from agents.router_agent import RouterAgent
from agents.researcher_agent import ResearcherAgent
from agents.rescheduler_agent import ReschedulerAgent
from agents.weather_agent import WeatherAgent
from agents.packing_agent import PackingAgent
from agents.mood_agent import MoodAgent
from agents.predictive_agent import PredictiveAgent
from agents.scraper_agent import ScraperAgent
from agents.details_agent import DetailsAgent
from agents.finance_agent import FinanceAgent
from agents.flight_agent import FlightAgent
from agents.hotel_agent import HotelAgent
from agents.orchestrator_agent import OrchestratorAgent
from agents.image_scraper_agent import ImageScraperAgent

@contextlib.asynccontextmanager
async def lifespan(app: FastAPI):
    # Load model in background on startup
    def model_loader_worker():
        try:
            print("⏳ Pre-loading Local AI Model...")
            from models.tinyllama_loader import load_model
            success = load_model()
            if success:
                print("✅ Local AI Model Ready!")
            else:
                print("⚠️ Local AI Model failed to load. Check RAM/Disk space.")
        except Exception as e:
            print(f"❌ Error during Ollama check: {e}")
            
    threading.Thread(target=model_loader_worker, daemon=True).start()
    
    yield

# Initialize FastAPI app
app = FastAPI(
    title="SmartTrip AI Service",
    description="AI-powered travel assistant — All 12 Modules + Advanced Orchestrator + Search Agents",
    version="3.0.0",
    lifespan=lifespan
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize ALL agents
planner = PlannerAgent()
recommender = RecommendationAgent()
analyst = AnalystAgent()
researcher = ResearcherAgent()
rescheduler = ReschedulerAgent()
weather = WeatherAgent()
packing = PackingAgent()
mood = MoodAgent()
predictive = PredictiveAgent()
scraper = ScraperAgent()
details_agent = DetailsAgent()
finance_agent = FinanceAgent()
flight_agent = FlightAgent()
hotel_agent = HotelAgent()
orchestrator = OrchestratorAgent()
image_scraper = ImageScraperAgent()

# Router with all agent dependencies
router = RouterAgent(
    planner_agent=planner,
    recommender_agent=recommender,
    analyst_agent=analyst,
    researcher_agent=researcher,
    rescheduler_agent=rescheduler,
    weather_agent=weather,
    packing_agent=packing,
    mood_agent=mood,
    predictive_agent=predictive,
    scraper_agent=scraper
)


# === Request/Response Models ===

class ChatRequest(BaseModel):
    user_question: str
    location: Optional[str] = ""
    preferences: Optional[List[str]] = []
    history: Optional[List[Dict[str, Any]]] = []

class ChatResponse(BaseModel):
    response: str
    source: str = "tinyllama"
    data: Optional[Dict[str, Any]] = None

class ItineraryRequest(BaseModel):
    destination: str
    days: int
    budget: Optional[float] = 1000
    interests: Optional[List[str]] = []
    travelers: Optional[int] = 1
    theme: Optional[str] = ""
    preferences: Optional[Dict[str, str]] = {}
    departure_date: Optional[str] = ""
    selected_places: Optional[List[Dict[str, Any]]] = []

class ReorganizeRequest(BaseModel):
    destination: str
    places: List[Dict[str, Any]]
    days: Optional[int] = 1
    budget: Optional[float] = 0
    theme: Optional[str] = ""
    interests: Optional[List[str]] = []

class RecommendationRequest(BaseModel):
    location: str
    category: Optional[str] = "general"
    preferences: Optional[List[str]] = []

class WeatherRequest(BaseModel):
    location: str
    days: Optional[int] = 5
    activities: Optional[List[str]] = []

class PackingRequest(BaseModel):
    destination: str
    days: Optional[int] = 3
    weather: Optional[str] = "moderate"
    trip_type: Optional[str] = "leisure"
    activities: Optional[List[str]] = []

class MoodRequest(BaseModel):
    message: str
    location: Optional[str] = ""
    time_of_day: Optional[str] = "afternoon"

class PredictRequest(BaseModel):
    destination: str
    date: Optional[str] = ""
    attraction: Optional[str] = ""

class PriceTrendRequest(BaseModel):
    destination: str
    departure_date: Optional[str] = ""
    return_date: Optional[str] = ""

class SearchPlacesRequest(BaseModel):
    query: str

class FlightSearchRequest(BaseModel):
    origin: str
    destination: str
    date: str

class HotelSearchRequest(BaseModel):
    destination: str
    check_in: str
    check_out: str
    guests: int

# ── NEW: Advanced Planner Models ──────────────────────────────────────────

class AdvancedPlanRequest(BaseModel):
    source: str
    destination: str
    from_date: str
    to_date: Optional[str] = ""
    days: int
    vibe: Optional[str] = "general"
    budget: Optional[float] = 10000
    travelers: Optional[int] = 1
    interests: Optional[List[str]] = []

class FlightExplorerRequest(BaseModel):
    query: Optional[str] = ""
    origin: Optional[str] = ""
    destination: Optional[str] = ""
    date: Optional[str] = ""
    lat: Optional[float] = None
    lon: Optional[float] = None
    radius: Optional[int] = 60
    country: Optional[str] = ""
    city: Optional[str] = ""
    n: Optional[int] = 5

class TrainExplorerRequest(BaseModel):
    query: Optional[str] = ""
    origin: Optional[str] = ""
    destination: Optional[str] = ""
    date: Optional[str] = ""
    train_number: Optional[str] = ""
    pnr: Optional[str] = ""
    station_query: Optional[str] = ""

class BusExplorerRequest(BaseModel):
    origin: Optional[str] = ""
    destination: Optional[str] = ""
    date: Optional[str] = ""

class HotelExplorerRequest(BaseModel):
    destination: Optional[str] = ""
    check_in: Optional[str] = ""
    check_out: Optional[str] = ""
    guests: Optional[int] = 2
    hotel_name: Optional[str] = ""
    city: Optional[str] = ""
    scrape: Optional[bool] = True

class LocationSearchRequest(BaseModel):
    query: str

@app.post("/ai/location/search")
def location_search(request: LocationSearchRequest):
    """Geocode any location string via Nominatim."""
    try:
        import requests
        url = "https://nominatim.openstreetmap.org/search"
        headers = {"User-Agent": "SmartTripAI/3.0"}
        resp = requests.get(url, params={"q": request.query, "format": "json", "limit": 5}, headers=headers, timeout=10)
        data = resp.json()
        return data
    except Exception as e:
        return {"error": str(e)}

class ShoppingExplorerRequest(BaseModel):
    query: Optional[str] = ""
    budget: Optional[Any] = None
    category: Optional[str] = ""
    platform: Optional[str] = "all"
    product_name: Optional[str] = ""
    city: Optional[str] = ""
    url: Optional[str] = ""

class HospitalExplorerRequest(BaseModel):
    location: str
    radius_m: Optional[int] = 5000
    limit: Optional[int] = 20
    enrich: Optional[int] = 1

class ProfessionalDayRequest(BaseModel):
    destination: str
    day_data: Dict[str, Any]
    vibe: Optional[str] = "general"
    history: Optional[List[Dict[str, Any]]] = []

class ExplorePlacesRequest(BaseModel):
    city: str
    limit: Optional[int] = 20

class PlaceDetailsRequest(BaseModel):
    place_name: str


# === Endpoints ===

# Removed deprecated on_event("startup") - using lifespan instead.

@app.get("/")
async def root():
    return {
        "service": "SmartTrip AI",
        "version": "3.0.0",
        "status": "running",
        "agents": [
            "planner", "recommender", "analyst", "researcher",
            "rescheduler", "weather", "packing", "mood", "predictive",
            "orchestrator", "flight_explorer", "search_agents"
        ]
    }

@app.get("/health")
async def health():
    return {"status": "healthy", "model": get_model_status()}


# ══════════════════════════════════════════════════════════════════════════
#  CORE ENDPOINTS (Existing)
# ══════════════════════════════════════════════════════════════════════════

@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    try:
        context_dict = {}
        if request.preferences:
            context_dict["interests"] = request.preferences
        router_result = router.process_chat(
            user_question=request.user_question,
            location=request.location,
            context=context_dict,
            history=request.history
        )
        return ChatResponse(
            response=router_result["response"],
            source=f"local_qwen_{router_result['action']}",
            data=router_result.get("data")
        )
    except Exception as e:
        import traceback; traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"AI processing error: {str(e)}")


@app.post("/group_concierge")
def group_concierge(request: ChatRequest):
    """Bypasses standard routing to handle complex group context without false triggers."""
    try:
        # The backend sends a pre-constructed detailed prompt
        response = generate_response(request.user_question, max_tokens=400)
        return {
            "response": response,
            "source": "local_qwen_concierge"
        }
    except Exception as e:
        return {"response": "I couldn't process the group context. Please try again!", "error": str(e)}


@app.post("/generate_itinerary")
def generate_itinerary(request: ItineraryRequest):
    q = queue.Queue()
    
    def on_progress(msg):
        q.put(msg)
        
    def generate_task():
        try:
            res = planner.generate_itinerary(
                destination=request.destination,
                days=request.days,
                budget=request.budget,
                interests=request.interests,
                travelers=request.travelers,
                theme=request.theme,
                preferences=request.preferences,
                departure_date=request.departure_date,
                selected_places=request.selected_places,
                on_progress=on_progress
            )
            q.put(("RESULT", res))
        except Exception as e:
            import traceback; traceback.print_exc()
            q.put(("ERROR", str(e)))

    # Start generation in a background thread
    threading.Thread(target=generate_task, daemon=True).start()

    def stream():
        while True:
            try:
                # Wait for next item with a timeout (increased to 10 mins for heavy AI tasks)
                item = q.get(timeout=600) 
                if isinstance(item, tuple):
                    if item[0] == "RESULT":
                        yield json.dumps({"result": item[1]}) + "\n"
                        break
                    if item[0] == "ERROR":
                        yield json.dumps({"error": item[1]}) + "\n"
                        break
                else:
                    yield json.dumps({"log": item}) + "\n"
            except queue.Empty:
                yield json.dumps({"error": "Generation timed out"}) + "\n"
                break
                
    return StreamingResponse(stream(), media_type="application/x-ndjson")

@app.post("/reorganize_itinerary")
def reorganize_itinerary(request: ReorganizeRequest):
    try:
        return planner.reorganize_itinerary(
            destination=request.destination,
            places_to_schedule=request.places,
            days=request.days,
            budget=request.budget,
            theme=request.theme,
            interests=request.interests
        )
    except Exception as e:
        print(f"Reorganize error: {e}")
        raise HTTPException(status_code=500, detail=f"Reorganization error: {str(e)}")


@app.post("/explore_places")
def explore_places(request: RecommendationRequest):
    try:
        lat, lon = planner._nominatim(request.location)
        if lat and lon:
            places = planner._get_places(lat, lon, radius_m=20000) 
            return {"places": places, "location": request.location}
        return {"places": [], "error": "Location not found"}
    except Exception as e:
        print(f"Explore places error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/search_city")
def search_city(q: str):
    if not q or len(q) < 2:
        return {"results": []}
    try:
        headers = {"User-Agent": "SmartTripAI/1.0"}
        r = requests.get(
            "https://nominatim.openstreetmap.org/search",
            params={"q": q, "format": "json", "limit": 6, "addressdetails": 1, "accept-language": "en"},
            headers=headers, timeout=10
        )
        return {"results": r.json()}
    except Exception as e:
        print(f"City search error: {e}")
        return {"results": [], "error": str(e)}

@app.post("/recommend")
def recommend(request: RecommendationRequest):
    try:
        return recommender.get_recommendations(
            location=request.location, category=request.category,
            preferences=request.preferences,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Recommendation error: {str(e)}")

@app.post("/weather")
def get_weather(request: WeatherRequest):
    try:
        weather_data = weather.get_weather(request.location)
        forecast = weather.get_forecast(request.location, request.days)
        advisory = weather.generate_weather_advisory(weather_data, request.activities)
        reschedule = weather.should_reschedule(weather_data)
        return {
            "current": weather_data, "forecast": forecast,
            "advisory": advisory, "reschedule_needed": reschedule
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Weather error: {str(e)}")

@app.post("/packing_list")
def generate_packing_list(request: PackingRequest):
    try:
        return packing.generate_packing_list(
            destination=request.destination, weather=request.weather,
            trip_type=request.trip_type, days=request.days,
            activities=request.activities
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Packing list error: {str(e)}")

@app.post("/mood_recommend")
def mood_recommend(request: MoodRequest):
    try:
        detected_mood = mood.detect_mood(request.message)
        return mood.recommend_by_mood(
            mood=detected_mood, location=request.location,
            time_of_day=request.time_of_day
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Mood recommendation error: {str(e)}")

@app.post("/predict/crowds")
def predict_crowds(request: PredictRequest):
    try:
        from datetime import datetime
        date = request.date or datetime.now().strftime("%Y-%m-%d")
        return predictive.predict_crowd_levels(request.destination, date)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction error: {str(e)}")

@app.post("/predict/prices")
def predict_prices(request: PriceTrendRequest):
    try:
        return predictive.predict_price_trends(
            destination=request.destination,
            travel_dates={"departure": request.departure_date, "return": request.return_date}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Price prediction error: {str(e)}")

@app.post("/predict/best_time")
def predict_best_time(request: PredictRequest):
    try:
        return predictive.suggest_best_visit_time(
            attraction=request.attraction or "main attraction",
            destination=request.destination
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Best time error: {str(e)}")

@app.get("/city-image")
def get_city_image(city: str):
    if not city:
        return {"images": [{"url": "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?q=80&w=800", "source": "Static", "title": "Travel"}]}
        
    print(f"📸 [API] Requesting image for: {city}")
    try:
        # Try new scraper first (max 20 for gallery/speed)
        result = image_scraper.scrape_images(city, max_images=20)
        if result and result.get("images"):
            print(f"✅ [API] Found {len(result['images'])} images for {city}")
            return {"images": result["images"]}
            
        # Fallback to legacy DDGS scraper
        print(f"⚠️ [API] Scraper returned no images. Falling back to DDGS...")
        img_url = scraper.get_city_hero_image(city)
        if img_url:
            return {"images": [{"url": img_url, "source": "DDGS/Unsplash", "title": city}]}
            
        raise Exception("All scrapers failed")
    except Exception as e:
        print(f"❌ [API] City image error for {city}: {e}")
        # Absolute final fallback
        return {"images": [{"url": "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?q=80&w=800&auto=format&fit=crop", "source": "Fallback", "title": "Travel"}]}

@app.post("/ai/expense/analyze")
def analyze_expense_endpoint(request: ChatRequest):
    try:
        parsed = analyst.categorize_expense(request.user_question)
        return {"response": f"Categorized: {parsed['category']} - {parsed['amount']}", "action": "log_expense", "data": parsed}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/scrape")
def scrape_web(url: str):
    try:
        return scraper.scrape_url(url)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Scraper error: {str(e)}")

@app.post("/scrape/places")
def scrape_google_places_endpoint(request: SearchPlacesRequest):
    try:
        results = scraper.scrape_google_places(request.query)
        return {"places": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Places Scraper error: {str(e)}")

@app.post("/place_details")
def place_details_endpoint(request: PlaceDetailsRequest):
    try:
        return details_agent.get_details(request.place_name)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Place details error: {str(e)}")

@app.post("/explore_places_v2")
def explore_places_endpoint(request: ExplorePlacesRequest):
    try:
        results = scraper.explore_city_places(request.city, request.limit)
        return {"places": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Explore places error: {str(e)}")


@app.post("/estimate_budget")
def estimate_trip_budget_endpoint(request: Dict[str, Any]):
    try:
        dest = request.get("destination")
        days = request.get("days", 1)
        travelers = request.get("travelers", 1)
        level = request.get("budget_level", "Standard")
        if not dest: return {"error": "Destination missing"}
        return finance_agent.estimate_trip_budget(dest, days, travelers, level)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ══════════════════════════════════════════════════════════════════════════
#  FLIGHT SEARCH (Existing scraper-based)
# ══════════════════════════════════════════════════════════════════════════

@app.post("/search_flights")
def search_flights_endpoint(request: FlightSearchRequest):
    try:
        result = flight_agent.search_flights(
            origin=request.origin,
            destination=request.destination,
            date=request.date,
            scrape=True   # set False if you don't want Selenium
        )

        if "error" in result:
            return {"flights": [], "error": result["error"]}

        normalized_flights = []

        # ── 1. Scraped real fares (from Google Flights via Selenium) ──────────
        for f in result.get("scraped_flights", []):
            raw_p = f.get("price")
            # Ensure price is a clean string or estimate from distance
            if not raw_p or raw_p == "N/A":
                dist_km = result.get("route", {}).get("distance_km", 1000)
                est_p = int(dist_km * 7.5 + 2000) # Simple flight estimate (INR)
                raw_p = f"~{est_p}"

            normalized_flights.append({
                "airline":     f.get("airline", "N/A"),
                "provider":    f.get("airline", "N/A"),
                "time":        f"{f.get('departure_time','N/A')} - {f.get('arrival_time','N/A')}",
                "duration":    f.get("duration") or f.get("stops", "N/A"),
                "stops":       f.get("stops", "N/A"),
                "price":       raw_p,
                "fare_estimate": { "min_fare": str(raw_p).replace("~","").replace(",","") },
                "booking_url": result.get("booking_links", {}).get("google_flights", ""),
                "full_detail": f.get("detail", f.get("full_detail", "")),
                "origin_code": result.get("origin", {}).get("code", ""),
                "dest_code":   result.get("destination", {}).get("code", ""),
                "type":        "flight",
                "is_live":     False,
                "is_booking":  True,
            })



        # ── 2. Live ADS-B flights (real aircraft in the air right now) ────────
        for f in result.get("on_route_flights", []):
            dist_km = result.get("route", {}).get("distance_km", 1000)
            est_p = int(dist_km * 7.5 + 2000)
            normalized_flights.append({
                "airline":     f.get("airline", f.get("callsign", "N/A")),
                "provider":    "Live ADS-B",
                "time":        f"Callsign: {f.get('callsign','N/A')}",
                "duration":    "In Flight",
                "price":       f"~{est_p}",
                "fare_estimate": { "min_fare": est_p },
                "booking_url": f.get("fr24_url", ""),
                "full_detail": (
                    f"Aircraft {f.get('aircraft_type','N/A')} · "
                    f"Alt {f.get('altitude_ft','N/A')} ft · "
                    f"{f.get('speed_kmh','N/A')} km/h"
                ),
                "type":        "flight",
                "is_live":     True,
                "is_booking":  False,
            })

        # ── 3. Booking site links (always shown, skip google_flights if
        #       we already have scraped results from it) ─────────────────────
        links = result.get("booking_links", {})
        has_scraped = len([f for f in normalized_flights if f["is_booking"]]) > 0

        for site, url in links.items():
            if site == "google_flights" and has_scraped:
                continue   # already represented by scraped fares above
            name = site.replace("_", " ").title()
            dist_km = result.get("route", {}).get("distance_km", 1000)
            est_p = int(dist_km * 7.5 + 2000)
            normalized_flights.append({
                "airline":     name,
                "provider":    "Verified Partner",
                "time":        "Multiple Slots",
                "duration":    "Direct / Connecting",
                "price":       f"~{est_p}",
                "fare_estimate": { "min_fare": est_p },
                "booking_url": url,
                "full_detail": f"Search real-time prices on {name}.",
                "type":        "flight",
                "is_live":     False,
                "is_booking":  True,
            })

        # ── 4. Attach scraper status so the frontend can show a message ───────
        scrape_status = result.get("scrape_status", {})

        return {
            "flights":        normalized_flights,
            "route":          result.get("route", {}),
            "scrape_scraped": scrape_status.get("scraped", False),
            "scrape_message": scrape_status.get("message", ""),
            "scrape_url":     scrape_status.get("url", ""),
            "total_live":     result.get("total_live", 0),
        }

    except Exception as e:
        import traceback
        print(f"Flight search error: {e}")
        traceback.print_exc()
        return {"flights": [], "error": str(e)}


@app.post("/search_hotels")
def search_hotels_endpoint(request: HotelSearchRequest):
    try:
        return hotel_agent.search_hotels(
            destination=request.destination, check_in=request.check_in,
            check_out=request.check_out, guests=request.guests
        )
    except Exception as e:
        return {"hotels": [], "error": str(e)}


# ══════════════════════════════════════════════════════════════════════════
#  ADVANCED ORCHESTRATOR (NEW)
# ══════════════════════════════════════════════════════════════════════════

@app.post("/ai/advanced-plan")
def advanced_plan_endpoint(request: AdvancedPlanRequest):
    """Master endpoint — runs all search agents and returns comprehensive trip data."""
    try:
        return orchestrator.plan_trip(request.dict())
    except Exception as e:
        print(f"Advanced plan error: {e}")
        import traceback; traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Advanced planning error: {str(e)}")


# ══════════════════════════════════════════════════════════════════════════
#  FLIGHT EXPLORER SUB-FEATURES (NEW — 9 endpoints)
# ══════════════════════════════════════════════════════════════════════════

@app.post("/flight/search")
def flight_explorer_search(request: FlightExplorerRequest):
    """[1] Search flights with live ADS-B + booking links."""
    try:
        return orchestrator.flight_search(request.origin, request.destination, request.date)
    except Exception as e:
        return {"error": str(e)}

@app.post("/flight/live-near")
def flight_live_near(request: FlightExplorerRequest):
    """[2] Live aircraft near an airport."""
    try:
        return orchestrator.flight_live_near(request.query or request.origin, request.radius)
    except Exception as e:
        return {"error": str(e)}

@app.post("/flight/find-airport")
def flight_find_airport(request: FlightExplorerRequest):
    """[3] Find airport by city/country/IATA/ICAO/name."""
    try:
        return orchestrator.flight_find_airport(request.query)
    except Exception as e:
        return {"error": str(e)}

@app.post("/flight/airports-by-country")
def flight_airports_by_country(request: FlightExplorerRequest):
    """[4] All airports in a country."""
    try:
        return orchestrator.flight_airports_by_country(request.country or request.query)
    except Exception as e:
        return {"error": str(e)}

@app.post("/flight/airports-by-city")
def flight_airports_by_city(request: FlightExplorerRequest):
    """[5] All airports in a city."""
    try:
        return orchestrator.flight_airports_by_city(request.city or request.query)
    except Exception as e:
        return {"error": str(e)}

@app.post("/flight/route-info")
def flight_route_info(request: FlightExplorerRequest):
    """[6] Route info (distance, flight time, timezones)."""
    try:
        return orchestrator.flight_route_info(request.origin, request.destination)
    except Exception as e:
        return {"error": str(e)}

@app.post("/flight/nearest")
def flight_nearest_airports(request: FlightExplorerRequest):
    """[7] Nearest airports to coordinates."""
    try:
        return orchestrator.flight_nearest(request.lat, request.lon, request.n)
    except Exception as e:
        return {"error": str(e)}

@app.post("/flight/booking-links")
def flight_booking_links(request: FlightExplorerRequest):
    """[8] Booking links only."""
    try:
        return orchestrator.flight_booking_links(request.origin, request.destination, request.date)
    except Exception as e:
        return {"error": str(e)}

@app.get("/flight/db-stats")
def flight_db_stats():
    """[9] Airport database statistics."""
    try:
        return orchestrator.flight_db_stats()
    except Exception as e:
        return {"error": str(e)}


# ══════════════════════════════════════════════════════════════════════════
#  TRAIN EXPLORER (NEW — 4 endpoints)
# ══════════════════════════════════════════════════════════════════════════

@app.post("/train/search")
def train_explorer_search(request: TrainExplorerRequest):
    """[1] Search trains between stations."""
    try:
        return orchestrator.train_search(request.origin, request.destination, request.date)
    except Exception as e:
        return {"error": str(e)}

@app.post("/bus/search")
async def bus_explorer_search(request: BusExplorerRequest):
    """Search for buses between cities (live data supported)."""
    try:
        return await orchestrator.bus_search(request.origin, request.destination, request.date)
    except Exception as e:
        return {"error": str(e)}

@app.post("/train/find")
def train_explorer_find(request: TrainExplorerRequest):
    """[2] Find train by name or number."""
    try:
        return orchestrator.train_find(request.query)
    except Exception as e:
        return {"error": str(e)}

@app.post("/train/live-status")
def train_live_status(request: TrainExplorerRequest):
    """[3] Live running status of a train."""
    try:
        return orchestrator.train_live_status(request.train_number)
    except Exception as e:
        return {"error": str(e)}

@app.post("/train/pnr-status")
def train_pnr_status(request: TrainExplorerRequest):
    """[4] PNR status check."""
    try:
        return orchestrator.train_pnr_status(request.pnr)
    except Exception as e:
        return {"error": str(e)}

@app.post("/train/route")
def train_route_endpoint(request: TrainExplorerRequest):
    """[5] Get full route/schedule for a train."""
    try:
        return orchestrator.train_route(request.train_number)
    except Exception as e:
        return {"error": str(e)}

@app.post("/train/service")
def train_service_endpoint(request: TrainExplorerRequest):
    """[6] Get service info for a train."""
    try:
        return orchestrator.train_service(request.train_number)
    except Exception as e:
        return {"error": str(e)}

@app.post("/train/stations")
def train_stations_endpoint(request: TrainExplorerRequest):
    """[7] Station name suggestions."""
    try:
        return {"stations": orchestrator.train_stations(request.station_query or request.query)}
    except Exception as e:
        return {"error": str(e)}


# ══════════════════════════════════════════════════════════════════════════
#  HOTEL EXPLORER (NEW — 2 endpoints)
# ══════════════════════════════════════════════════════════════════════════

@app.post("/hotel/search")
def hotel_explorer_search(request: HotelExplorerRequest):
    """[1] Search hotels with images + booking links."""
    try:
        return orchestrator.hotel_search(
            request.destination, request.check_in, request.check_out, request.guests,
            scrape=request.scrape
        )
    except Exception as e:
        return {"error": str(e)}

@app.post("/hotel/details")
def hotel_explorer_details(request: HotelExplorerRequest):
    """[2] Get full details for a specific hotel."""
    try:
        return hotel_agent.get_hotel_details(
            request.hotel_name, 
            request.city,
            check_in=request.check_in,
            check_out=request.check_out,
            guests=request.guests
        )
    except Exception as e:
        return {"error": str(e)}


# ══════════════════════════════════════════════════════════════════════════
#  SHOPPING EXPLORER (NEW — 2 endpoints)
# ══════════════════════════════════════════════════════════════════════════

@app.post("/shopping/search")
async def shopping_explorer_search(request: ShoppingExplorerRequest):
    """[1] Search products across Amazon, Flipkart, etc."""
    try:
        return await orchestrator.shopping_search(
            request.query, request.budget, request.category, request.platform
        )
    except Exception as e:
        return {"error": str(e)}

@app.post("/shopping/recommendations")
async def shopping_explorer_recommendations(request: ShoppingExplorerRequest):
    """[2] Get AI-powered recommendations."""
    try:
        return await orchestrator.shopping_get_recommendations(request.product_name)
    except Exception as e:
        return {"error": str(e)}

@app.post("/shopping/city-items")
async def shopping_explorer_city_items(request: ShoppingExplorerRequest):
    """[3] Get local specialties for a city."""
    try:
        return await orchestrator.shopping_city_items(request.city)
    except Exception as e:
        return {"error": str(e)}

@app.post("/shopping/detail")
async def shopping_explorer_detail(request: ShoppingExplorerRequest):
    """[4] Get deep details for a specific product URL."""
    try:
        return await orchestrator.shopping_detail(request.url)
    except Exception as e:
        return {"error": str(e)}


# ══════════════════════════════════════════════════════════════════════════
#  HOSPITAL EXPLORER (2 endpoints)
# ══════════════════════════════════════════════════════════════════════════

@app.post("/hospital/search")
def hospital_explorer_search(request: HospitalExplorerRequest):
    """[1] Find nearby hospitals and healthcare facilities."""
    try:
        return orchestrator.hospital_search(
            request.location, request.radius_m, request.limit, request.enrich
        )
    except Exception as e:
        return {"error": str(e)}

@app.post("/hospital/emergency")
def hospital_explorer_emergency(request: HospitalExplorerRequest):
    """[2] Find emergency-ready hospitals and helpline numbers."""
    try:
        return orchestrator.hospital_emergency(request.location)
    except Exception as e:
        return {"error": str(e)}


# ══════════════════════════════════════════════════════════════════════════
#  PROFESSIONAL DAY PLANNER (NEW — TinyLlama polishing)
# ══════════════════════════════════════════════════════════════════════════

@app.post("/professional_day_plan")
def professional_day_plan(request: ProfessionalDayRequest):
    """
    Takes a day's worth of activities and generates a professional,
    narrative-style itinerary using TinyLlama.
    """
    try:
        day_data = request.day_data
        activities = day_data.get("activities", [])
        destination = request.destination
        vibe = request.vibe
        
        if not activities:
            return {"error": "No activities provided"}
        
        # Build activity list for prompt
        activity_list = "\n".join([
            f"  {i+1}. {a.get('name', 'Activity')} at {a.get('time', '09:00')} — {a.get('location', 'Local')}"
            for i, a in enumerate(activities)
        ])
        
        prompt = f"""You are an elite Travel Concierge for {destination}. Create a sophisticated, professional day-plan for Day {day_data.get('day', 1)}.

TRAVELER PROFILE: {vibe} vibe.
WEATHER CONDITIONS: {day_data.get('description', 'Clear')} ({day_data.get('temp_hi', '25')}°C / {day_data.get('temp_lo', '18')}°C)

SCHEDULED ACTIVITIES:
{activity_list}

INSTRUCTIONS:
1. TO-DO: Write a professional narrative itinerary.
2. PERSPECTIVE: Use an authoritative third-person perspective. NEVER use "I", "me", "my", or "mine". 
3. STYLE: Use a tone like 'Condé Nast Traveler' or 'Lonely Planet Professional'.
4. CONTENT:
   - Provide a bold, catchy title for the day.
    - For each activity, provide a professional description. 
   - NOTE: If an activity is generic (like 'Rest & Refresh' or 'Local Restaurant'), focus on relaxation advice or culinary expectations of {destination} rather than specific place history.
   - For major attractions, provide a "Connoisseur's Tip".
   - Include specific clothing advice based on the {day_data.get('description')} weather.
5. FORMATTING: Use clean Markdown with bold headers. Avoid conversational filler.

Act as an expert guide, not a traveler recounting a story."""

        response = generate_response(prompt, max_tokens=2048, history=request.history)
        
        return {
            "professional_plan": response,
            "day": day_data.get("day", 1),
            "destination": destination,
            "activity_count": len(activities)
        }
    except Exception as e:
        print(f"Professional day plan error: {e}")
        raise HTTPException(status_code=500, detail=f"Professional planning error: {str(e)}")


# ══════════════════════════════════════════════════════════════════════════
#  AI CHAT FOR EXPLORE (Enhanced with search agents context)
# ══════════════════════════════════════════════════════════════════════════

class ExploreAnalyzeRequest(BaseModel):
    user_question: str
    location: Optional[str] = ""
    category: Optional[str] = "general"
    preferences: Optional[List[str]] = []
    history: Optional[List[Dict[str, Any]]] = []

def _get_explore_prompt(question: str, location: str, category: str) -> str:
    """Generate category-specific professional prompts for the explore page."""
    base = f"You are an elite travel concierge and local expert for {location}. Respond in polished, professional markdown.\n\n"
    
    if category == "restaurant":
        return base + f"""The user wants an exhaustive, high-end deep-dive on: {question}

Provide a GOURMET-LEVEL restaurant analysis with significant detail. Your response MUST include:

## 🍽️ Culinary Profile
Describe the cuisine style, signature dishes, and chef philosophy in 2 paragraphs.

## ⭐ Featured Dishes
List 3-4 must-try dishes with brief descriptions.

## 📊 Restaurant Intel
| Detail | Info |
| :--- | :--- |
| Cuisine Type | [Type] |
| Price Range | [Budget/Mid/Premium] |
| Best Time to Visit | [Lunch/Dinner/Late-night] |
| Reservation Required | [Yes/No + how to book] |
| Dress Code | [Casual/Smart/Formal] |
| Vegetarian/Vegan Options | [Available/Limited] |

## 💎 Insider Tip
One exclusive piece of advice for the best experience."""

    elif category == "tourist attraction":
        return base + f"""The user wants an extensive world-class analysis on: {question}

Provide a WORLD-CLASS attraction analysis with rich historical and practical detail. Your response MUST include:

## 🏛️ Heritage & Significance
2-3 paragraphs on history, architecture, and cultural importance.

## 🌟 Must-Do Experiences
3 bespoke activities for discerning travelers.

## 📊 Visitor Planning
| Detail | Info |
| :--- | :--- |
| Best Time to Visit | [Season + Hour] |
| Ideal Duration | [Hours] |
| Entry Fee | [Price] |
| Guided Tours | [Available/Not + cost] |
| Photography | [Allowed/Restricted] |
| Accessibility | [Wheelchair/Stairs] |

## 🍽️ Nearby Dining
2 excellent restaurants within walking distance.

## 💎 Insider Secret
A rare tip not found in standard guidebooks."""

    elif category == "hotels":
        return base + f"""The user wants a comprehensive luxury hospitality report on: {question}

Provide a LUXURY HOSPITALITY analysis with deep insights into the stay experience. Your response MUST include:

## 🏨 Property Overview
2 paragraphs on the hotel's character, location advantage, and service philosophy.

## ✨ Standout Features
4 key selling points (spa, pool, views, etc.)

## 📊 Stay Intelligence
| Detail | Info |
| :--- | :--- |
| Star Rating | [Rating] |
| Price Range/Night | [Range] |
| Best Room Type | [Recommendation] |
| Check-in/Out | [Times] |
| Breakfast Included | [Yes/No] |
| WiFi Quality | [Speed/Free] |
| Airport Transfer | [Available/Cost] |

## 📍 Location Advantage
What's within walking distance (attractions, dining, transport).

## 💎 Pro Booking Tip
Best time to book for lowest rates or upgrades."""

    elif category == "shopping":
        return base + f"""The user wants an exhaustive premium shopping guide for: {question}

Provide a PREMIUM SHOPPING analysis with detailed recommendations and local secrets. Your response MUST include:

## 🛍️ Shopping Profile
2 paragraphs on what makes this shopping destination unique.

## 🎁 Must-Buy Items
4-5 signature items or brands to look for.

## 📊 Shopper's Guide
| Detail | Info |
| :--- | :--- |
| Type | [Mall/Market/Boutique/Street] |
| Price Level | [Budget/Mid/Luxury] |
| Best For | [Souvenirs/Fashion/Electronics] |
| Opening Hours | [Times] |
| Bargaining | [Expected/Fixed Price] |
| Tax Refund | [Available/Not] |

## 💎 Insider Deal
Best time for sales or where to find hidden bargains."""

    elif category == "hospital":
        return base + f"""The user wants information on: {question}

Provide a COMPREHENSIVE MEDICAL FACILITY guide. Your response MUST include:

## 🏥 Facility Overview
Description of the hospital/clinic and its specialties.

## 📊 Essential Information
| Detail | Info |
| :--- | :--- |
| Type | [Government/Private] |
| Emergency | [24/7 or hours] |
| Specialties | [Key departments] |
| Language | [English spoken?] |
| Insurance | [International accepted?] |
| Contact | [Phone number] |

## 🚑 Emergency Protocol
Steps to follow in case of medical emergency in {location}."""

    elif category == "weather":
        return base + f"""The user wants weather insights for: {question}

Provide a TRAVELER'S WEATHER INTELLIGENCE report. Your response MUST include:

## 🌤️ Climate Overview
2 paragraphs on the general climate and what to expect.

## 📊 Seasonal Guide
| Season | Temp Range | Rainfall | Best For |
| :--- | :--- | :--- | :--- |
| Spring | [Range] | [Level] | [Activities] |
| Summer | [Range] | [Level] | [Activities] |
| Autumn | [Range] | [Level] | [Activities] |
| Winter | [Range] | [Level] | [Activities] |

## 👔 What to Pack
Clothing and gear recommendations for current season.

## 💎 Weather Insider Tip
Best micro-seasons or times for ideal conditions."""

    else:
        return base + f"""The user wants an exhaustive, comprehensive analysis on: {question}

Provide an ultra-professional, deep-dive analysis with significant detail. Your response MUST include:

## 📍 Overview
2-3 paragraphs of detailed, authoritative information.

## ⭐ Key Highlights
3-4 standout features or recommendations.

## 📊 Quick Reference
| Detail | Info |
| :--- | :--- |
| Best Time | [When] |
| Duration | [How long] |
| Cost | [Price range] |
| Tips | [Key advice] |

## 💎 Insider Tip
A unique piece of local knowledge."""


@app.post("/ai_explore_details")
def ai_explore_details(request: ExploreAnalyzeRequest):
    """Enhanced AI chat for the explore page — category-aware professional deep-dive."""
    try:
        category = getattr(request, 'category', 'general') or 'general'
        prompt = _get_explore_prompt(request.user_question, request.location, category)
        
        response = generate_response(prompt, max_tokens=2048)
        return {
            "response": response,
            "source": "tinyllama_explore",
            "location": request.location,
            "category": category
        }
    except Exception as e:
        return {"response": f"I couldn't get details right now. Try again shortly!", "error": str(e)}


if __name__ == "__main__":
    print("🚀 Starting SmartTrip AI Service v3 on http://127.0.0.1:8001")
    print("📌 Agents: Core + Orchestrator + Search Agents + Flight Explorer")
    uvicorn.run(app, host="127.0.0.1", port=8001, loop="auto")
