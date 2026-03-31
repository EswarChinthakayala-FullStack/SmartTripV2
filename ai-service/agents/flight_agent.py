"""
FlightAgent v5 — Worldwide Flight Explorer + Live Scraper
==========================================================
Install:  pip install requests selenium webdriver-manager
Colab:    Upload airports.json via Files panel → /content/airports.json

Usage:
    agent = FlightAgent()                         # auto-finds airports.json
    agent = FlightAgent("/content/airports.json") # explicit Colab path

    # Search with real scraped fares + live ADS-B positions
    result = agent.search_flights("Chennai", "Delhi", "2025-06-15")

    # Live radar only (no scraping)
    result = agent.search_flights("MAA", "DEL", "2025-06-15", scrape=False)

Data sources (ALL free, zero signup):
    ✅ airports.json  — Worldwide airports (8000+)
    ✅ ADSB.lol       — Live ADS-B aircraft positions
    ✅ Google Flights — Real fares via Selenium (headless Chrome)
    ✅ Booking sites  — Pre-filled deep links (MakeMyTrip, Ixigo, Skyscanner…)

Scraping notes:
    • Selenium scraper tries 4 CSS selector strategies in order
    • If Google Flights blocks, falls back gracefully to booking links only
    • NO fake fallback data — if scraping fails, we say so honestly
"""

import requests, math, json, os, sys, re, time, logging
from typing import List, Dict, Any, Optional

log = logging.getLogger("FlightAgent")
logging.basicConfig(level=logging.INFO, format="[%(name)s] %(message)s")

HEADERS = {"User-Agent": "SmartTripAI-FlightAgent/5.0"}

# ── Colab + common search paths ───────────────────────────────────────────────
AIRPORTS_SEARCH_PATHS = [
    "/content/airports.json",               # Colab Files panel
    "/content/drive/MyDrive/airports.json", # Colab + Google Drive
    "airports.json",
    "search-agents/airports.json",
    "data/airports.json",
    "../airports.json",
]

# ── Airline callsign prefix → name ────────────────────────────────────────────
AIRLINE_PREFIXES = {
    "IGO":"IndiGo",            "AIC":"Air India",          "SEJ":"SpiceJet",
    "SXB":"SpiceJet",          "GOW":"GoAir",              "IAD":"Air India Express",
    "VGI":"Vistara",           "ABY":"AirAsia India",      "IAX":"Air India Express",
    "UAE":"Emirates",          "ETD":"Etihad Airways",     "QTR":"Qatar Airways",
    "SIA":"Singapore Airlines","MAS":"Malaysia Airlines",  "THA":"Thai Airways",
    "QFA":"Qantas",            "BAW":"British Airways",    "DLH":"Lufthansa",
    "AFR":"Air France",        "KLM":"KLM",                "AAL":"American Airlines",
    "DAL":"Delta Air Lines",   "UAL":"United Airlines",    "CCA":"Air China",
    "CES":"China Eastern",     "CSN":"China Southern",     "ANA":"ANA All Nippon",
    "JAL":"Japan Airlines",    "KAL":"Korean Air",         "AAR":"Asiana Airlines",
    "SVA":"Saudi Arabian Airlines","ETH":"Ethiopian Airlines","KQA":"Kenya Airways",
    "MSR":"EgyptAir",          "RAM":"Royal Air Maroc",    "PIA":"Pakistan Intl Airlines",
    "THY":"Turkish Airlines",  "IBE":"Iberia",             "TAP":"TAP Air Portugal",
    "SAS":"Scandinavian Airlines","FIN":"Finnair",          "AUA":"Austrian Airlines",
    "SWR":"SWISS",             "BEL":"Brussels Airlines",  "WZZ":"Wizz Air",
    "RYR":"Ryanair",           "EZY":"easyJet",            "VLG":"Vueling",
    "FDB":"flydubai",          "GFA":"Gulf Air",           "OMA":"Oman Air",
    "RJA":"Royal Jordanian",   "MEA":"Middle East Airlines","AFL":"Aeroflot",
    "PAL":"Philippine Airlines","CPA":"Cathay Pacific",    "HVN":"Vietnam Airlines",
    "GAR":"Garuda Indonesia",  "LNI":"Lion Air",           "AXM":"AirAsia",
    "MXD":"Malindo Air",       "BTK":"Batik Air",          "AWQ":"Citilink",
    "UAP":"Ural Airlines",     "SDM":"Rossiya Airlines",
}


# ══════════════════════════════════════════════════════════════════════════════
#  AIRPORT DATABASE
# ══════════════════════════════════════════════════════════════════════════════

class AirportDB:
    """
    Loads and indexes airports.json with O(1) IATA/ICAO lookup.
    Handles both array [ {...} ] and dict { "MAA": {...} } formats.
    """

    def __init__(self, path: Optional[str] = None):
        self._iata: Dict[str, Dict] = {}
        self._icao: Dict[str, Dict] = {}
        self._all:  List[Dict]      = []
        self._path  = "not loaded"
        loaded = False

        if path and os.path.exists(path):
            loaded = self._load(path)

        if not loaded:
            for p in AIRPORTS_SEARCH_PATHS:
                if os.path.exists(p):
                    loaded = self._load(p)
                    if loaded: break

        if not loaded:
            print("⚠️  airports.json not found.")
            print("   Colab: upload it via the Files panel (→ /content/airports.json)")
            print("   Local: place airports.json in the same folder as this script")

    def _load(self, path: str) -> bool:
        try:
            with open(path, "r", encoding="utf-8") as f:
                raw = json.load(f)
            records = list(raw.values()) if isinstance(raw, dict) else raw
            ok = 0
            for ap in records:
                if not isinstance(ap, dict): continue
                code = str(ap.get("code") or ap.get("iata") or "").strip().upper()
                try:
                    lat = float(ap.get("lat") or ap.get("latitude") or 0)
                    lon = float(ap.get("lon") or ap.get("longitude") or 0)
                except (ValueError, TypeError):
                    continue
                if not code or (lat == 0 and lon == 0): continue

                ap["_iata"] = code
                ap["_lat"]  = lat
                ap["_lon"]  = lon
                ap.setdefault("code",           code)
                ap.setdefault("name",           ap.get("airport_name", ap.get("Name", "Unknown")))
                ap.setdefault("city",           ap.get("City", ap.get("municipality", "")))
                ap.setdefault("country",        ap.get("Country", ap.get("iso_country", "")))
                ap.setdefault("state",          ap.get("State", ap.get("iso_region", "")))
                ap.setdefault("tz",             ap.get("timezone", ap.get("tz_database", "")))
                ap.setdefault("icao",           ap.get("icao", ap.get("ident", "")))
                ap.setdefault("direct_flights", ap.get("direct_flights", "N/A"))
                ap.setdefault("carriers",       ap.get("carriers", "N/A"))
                ap.setdefault("phone",          ap.get("phone", ""))
                ap.setdefault("url",            ap.get("url", ap.get("website", "")))
                ap.setdefault("type",           ap.get("type", "Airports"))
                ap.setdefault("runway_length",  ap.get("runway_length"))
                ap.setdefault("elev",           ap.get("elev", ap.get("elevation_ft")))

                self._all.append(ap)
                self._iata[code] = ap
                icao = str(ap.get("icao") or "").strip().upper()
                if icao:
                    self._icao[icao] = ap
                ok += 1

            self._path = path
            print(f"✅ Loaded {ok:,} airports from {path}")
            return True
        except Exception as e:
            print(f"⚠️  Failed to load {path}: {e}")
            return False

    def by_iata(self, code: str) -> Optional[Dict]:
        return self._iata.get(code.strip().upper())

    def by_icao(self, code: str) -> Optional[Dict]:
        return self._icao.get(code.strip().upper())

    def find(self, query: str, limit: int = 20) -> List[Dict]:
        if not query: return []
        q = query.strip().lower()
        exact = self.by_iata(query) or self.by_icao(query)
        if exact: return [exact]
        tier1, tier2, tier3 = [], [], []
        for ap in self._all:
            city    = (ap.get("city")    or "").lower()
            country = (ap.get("country") or "").lower()
            name    = (ap.get("name")    or "").lower()
            state   = (ap.get("state")   or "").lower()
            if q == city or q == country:         tier1.append(ap)
            elif q in city or q in country:       tier2.append(ap)
            elif q in name or q in state:         tier3.append(ap)
        return (tier1 + tier2 + tier3)[:limit]

    def by_country(self, country: str, limit: int = 200) -> List[Dict]:
        q = country.strip().lower()
        return [ap for ap in self._all if q in (ap.get("country") or "").lower()][:limit]

    def by_city(self, city: str) -> List[Dict]:
        q = city.strip().lower()
        return [ap for ap in self._all if q in (ap.get("city") or "").lower()]

    def nearest(self, lat: float, lon: float, n: int = 5) -> List[Dict]:
        scored = sorted(self._all, key=lambda ap: _hav(lat, lon, ap["_lat"], ap["_lon"]))
        results = scored[:n]
        for ap in results:
            ap["_dist_km"] = round(_hav(lat, lon, ap["_lat"], ap["_lon"]), 1)
        return results

    def resolve(self, query: str) -> Optional[Dict]:
        results = self.find(query, limit=1)
        return results[0] if results else None

    @property
    def total(self) -> int: return len(self._all)

    @property
    def countries(self) -> List[str]:
        return sorted(set(ap.get("country","") for ap in self._all if ap.get("country")))

    @property
    def stats(self) -> Dict:
        return {"total_airports": self.total, "countries": len(self.countries),
                "with_icao": len(self._icao), "source_file": self._path}


# ══════════════════════════════════════════════════════════════════════════════
#  UTILITIES
# ══════════════════════════════════════════════════════════════════════════════

def _hav(lat1, lon1, lat2, lon2) -> float:
    R = 6371
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat/2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon/2)**2
    return R * 2 * math.asin(math.sqrt(a))

def _est_flight_time(dist_km: float) -> str:
    hrs = dist_km / 850 + 0.5
    h, m = int(hrs), int((hrs % 1) * 60)
    return f"~{h}h {m:02d}m"

def _get_airline(callsign: str) -> str:
    if not callsign: return "Unknown"
    return AIRLINE_PREFIXES.get(callsign[:3].upper(), f"({callsign[:3]})")

def _fetch_adsb(lat: float, lon: float, radius_nm: int = 60) -> List[Dict]:
    try:
        r = requests.get(f"https://api.adsb.lol/v2/lat/{lat}/lon/{lon}/dist/{radius_nm}",
                         headers=HEADERS, timeout=15)
        return r.json().get("ac", []) if r.status_code == 200 else []
    except Exception as e:
        log.warning(f"ADS-B fetch failed: {e}"); return []

def _parse_ac(ac: Dict, ref_lat: float, ref_lon: float) -> Optional[Dict]:
    cs = (ac.get("flight") or "").strip()
    if not cs: return None
    lat, lon = ac.get("lat"), ac.get("lon")
    return {
        "callsign":      cs,
        "airline":       _get_airline(cs),
        "icao_hex":      ac.get("hex", "N/A"),
        "aircraft_type": ac.get("t") or ac.get("type", "N/A"),
        "altitude_ft":   ac.get("alt_baro") or ac.get("alt_geom", "N/A"),
        "speed_kmh":     round((ac.get("gs") or 0) * 1.852) or "N/A",
        "heading_deg":   ac.get("track", "N/A"),
        "lat": lat, "lon": lon,
        "on_ground":     bool(ac.get("on_ground")),
        "squawk":        ac.get("squawk", "N/A"),
        "registration":  ac.get("r", "N/A"),
        "dist_km":       round(_hav(ref_lat, ref_lon, lat or ref_lat, lon or ref_lon), 1) if lat else "N/A",
        "fr24_url":      f"https://www.flightradar24.com/{cs}",
        "adsb_url":      f"https://globe.adsbexchange.com/?icao={ac.get('hex','')}",
        "maps_url":      f"https://www.google.com/maps?q={lat},{lon}" if lat else None,
    }

def _booking_links(orig: str, dest: str, date: str) -> Dict[str, str]:
    d  = date or ""
    dt = d.replace("-", "")
    return {
        "google_flights": f"https://www.google.com/travel/flights?q=flights+from+{orig}+to+{dest}+on+{d}",
        "skyscanner":     f"https://www.skyscanner.net/transport/flights/{orig}/{dest}/{dt}/",
        "kayak":          f"https://www.kayak.com/flights/{orig}-{dest}/{d}/1adults",
        "makemytrip":     f"https://www.makemytrip.com/flight/search?tripType=O&itinerary={orig}-{dest}-{d}&paxType=A-1_C-0_I-0&cabinClass=E",
        "ixigo":          f"https://www.ixigo.com/flights/{orig}/{dest}/{d}/1/0/0/E/0/none",
        "cleartrip":      f"https://www.cleartrip.com/flights/results?adults=1&class=Economy&depart_date={d}&from={orig}&to={dest}",
        "easemytrip":     f"https://www.easemytrip.com/flights/flight-search.html?org={orig}&dest={dest}&ddate={d}&adult=1&cls=E",
    }


# ══════════════════════════════════════════════════════════════════════════════
#  GOOGLE FLIGHTS SCRAPER  (Selenium / headless Chrome)
# ══════════════════════════════════════════════════════════════════════════════

def _init_driver():
    """Start headless Chrome. Returns driver or None if Selenium not installed."""
    try:
        from selenium import webdriver
        from selenium.webdriver.chrome.options import Options
        from selenium.webdriver.chrome.service import Service
        from webdriver_manager.chrome import ChromeDriverManager

        opts = Options()
        opts.add_argument("--headless")
        opts.add_argument("--no-sandbox")
        opts.add_argument("--disable-dev-shm-usage")
        opts.add_argument("--disable-gpu")
        opts.add_argument("--window-size=1920,1080")
        opts.add_argument("--disable-blink-features=AutomationControlled")
        opts.add_experimental_option("excludeSwitches", ["enable-automation"])
        opts.add_experimental_option("useAutomationExtension", False)
        opts.add_argument(
            "user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        )
        service = Service(ChromeDriverManager().install())
        driver  = webdriver.Chrome(service=service, options=opts)
        # Mask navigator.webdriver so Google doesn't detect headless Chrome
        driver.execute_script("Object.defineProperty(navigator, 'webdriver', {get: () => undefined})")
        return driver
    except ImportError:
        log.warning("selenium / webdriver-manager not installed. pip install selenium webdriver-manager")
        return None
    except Exception as e:
        log.warning(f"Chrome driver init failed: {e}")
        return None


def _dismiss_consent(driver) -> None:
    """Dismiss GDPR / cookie consent popups on Google."""
    from selenium.webdriver.common.by import By
    CONSENT_XPATHS = [
        "/html/body/c-wiz/div/div/div/div[2]/div[1]/div[3]/div[1]/div[1]/form[2]/div/div/button/span",
        "//button[contains(., 'Accept all')]",
        "//button[contains(., 'I agree')]",
        "//span[contains(text(), 'Accept all')]/..",
        "//button[contains(., 'Reject all')]",
    ]
    for xpath in CONSENT_XPATHS:
        try:
            btn = driver.find_element(By.XPATH, xpath)
            btn.click()
            time.sleep(1)
            return
        except Exception:
            continue


def _extract_flight_from_div(div) -> Optional[Dict]:
    """
    Try 4 selector strategies in order (Google changes class names periodically).
    Returns a clean flight dict or None.
    """
    from selenium.webdriver.common.by import By

    # ── Strategy 1: current known class names (2024-2025) ─────────────────────
    try:
        price_el  = div.find_element(By.CSS_SELECTOR, ".BVAVmf .YMlIz span")
        raw_price = price_el.get_attribute("aria-label") or price_el.text
        price     = "".join(c for c in raw_price if c.isdigit()) or raw_price

        detail = div.find_element(By.CLASS_NAME, "JMc5Xc").get_attribute("aria-label") or ""

        dep_el  = div.find_element(By.CLASS_NAME, "wtdjmc")
        arr_el  = div.find_element(By.CLASS_NAME, "XWcVob")
        dep_raw = dep_el.get_attribute("aria-label") or dep_el.text
        arr_raw = arr_el.get_attribute("aria-label") or arr_el.text

        dep = dep_raw.replace("Departure time: ","").split(".")[0].strip()
        arr = arr_raw.replace("Arrival time: ",  "").split(".")[0].strip()

        info   = div.find_element(By.CLASS_NAME, "gKm0ye")
        try:
            airline = info.find_element(By.CLASS_NAME, "h1fkLb").find_element(By.TAG_NAME, "span").text
        except Exception:
            airline = ""
        if not airline or len(airline.strip()) < 2:
            m = re.search(r"(?:flight with|operated by) ([^.]+)", detail, re.I)
            airline = m.group(1).strip() if m else ""

        stops = info.find_element(By.CLASS_NAME, "VG3hNb").text

        if price and dep and arr:
            # Extract duration if possible
            dur_m = re.search(r'(\d+[\s ]*h(?:our)?s?[\s ]*\d+[\s ]*m(?:inute)?s?)', detail, re.I)
            duration = dur_m.group(1) if dur_m else ""
            
            return {"price": price, "departure_time": dep, "arrival_time": arr,
                    "airline": airline or "N/A", "stops": stops, "duration": duration,
                    "detail": detail, "source": "scraped"}
    except Exception:
        pass

    # ── Strategy 2: aria-label on price element ────────────────────────────────
    try:
        price_el  = div.find_element(By.CSS_SELECTOR, "[aria-label*='Rupees'], [aria-label*='rupees'], [aria-label*='₹']")
        raw_price = price_el.get_attribute("aria-label") or price_el.text
        price     = "".join(c for c in raw_price if c.isdigit()) or raw_price
        detail    = div.get_attribute("aria-label") or ""
        
        # More robust airline extraction
        m = re.search(r"(?:flight with|operated by) ([^.]+)", detail, re.I)
        if not m:
            # Try start of string before first time/price
            m = re.match(r"^([^0-9.]+)\.", detail)
        airline = m.group(1).strip() if m else "N/A"

        # Extract times with more flexible regex (handles narrow space, no AM/PM, etc)
        times = re.findall(r'(\d{1,2}:\d{2}(?:[\s ]*[AP]M)?)', detail, re.I)
        dep   = times[0] if len(times) > 0 else "N/A"
        arr   = times[1] if len(times) > 1 else "N/A"

        stops_m = re.search(r'(\d+\s*stop|nonstop|non-stop)', detail, re.I)
        stops   = stops_m.group(0).strip() if stops_m else "N/A"
        
        dur_m = re.search(r'(\d+[\s ]*h(?:our)?s?[\s ]*\d+[\s ]*m(?:inute)?s?)', detail, re.I)
        duration = dur_m.group(1) if dur_m else ""

        if price:
            return {"price": price, "departure_time": dep, "arrival_time": arr,
                    "airline": airline, "stops": stops, "duration": duration,
                    "detail": detail[:250], "source": "scraped_fallback_2"}

    except Exception:
        pass

    # ── Strategy 3: generic listitem with any text ────────────────────────────
    try:
        text   = div.text.strip()
        if not text: return None
        prices = re.findall(r'₹[\s]*([\d,]+)', text)
        times  = re.findall(r'\b\d{1,2}:\d{2}\s*[AP]M\b', text)
        detail = div.get_attribute("aria-label") or text
        m      = re.search(r"(?:flight with|operated by) ([^.]+)", detail, re.I)
        airline= m.group(1).strip() if m else re.search(r'([A-Z][a-z]+ ?(?:Air|Airways|Airlines|Express))', text)
        airline= airline.group(0) if hasattr(airline,'group') else "N/A"
        if prices:
            return {"price": prices[0].replace(",",""),
                    "departure_time": times[0] if times else "N/A",
                    "arrival_time":   times[1] if len(times)>1 else "N/A",
                    "airline": airline, "stops": "N/A", "duration": "",
                    "detail": text[:200], "source": "scraped_fallback_3"}

    except Exception:
        pass

    # ── Strategy 4: pure aria-label parse ─────────────────────────────────────
    try:
        detail = div.get_attribute("aria-label") or ""
        if not detail: return None
        prices = re.findall(r'(?:₹|INR\s*)([\d,]+)', detail)
        times  = re.findall(r'\d{1,2}:\d{2}\s*[AP]M', detail)
        if prices or times:
            return {"price":          prices[0].replace(",","") if prices else "N/A",
                    "departure_time": times[0] if times else "N/A",
                    "arrival_time":   times[1] if len(times)>1 else "N/A",
                    "airline":        "N/A", "stops": "N/A", "duration": "",
                    "detail":         detail[:200], "source": "scraped_fallback_4"}

    except Exception:
        pass

    return None


def scrape_google_flights(orig_code: str, dest_code: str, date: str) -> Dict[str, Any]:
    """
    Scrape real flight listings from Google Flights.

    Returns:
        {
          "flights":  [...],    # list of fare dicts, empty if blocked
          "scraped":  True/False,
          "blocked":  True/False,
          "message":  "...",
          "url":      "..."
        }
    """
    from selenium.webdriver.common.by import By
    from selenium.webdriver.support.ui import WebDriverWait
    from selenium.webdriver.support import expected_conditions as EC

    url = (f"https://www.google.com/travel/flights/search"
           f"?q=flights+from+{orig_code}+to+{dest_code}+on+{date}&curr=INR")

    driver = _init_driver()
    if not driver:
        return {"flights": [], "scraped": False, "blocked": False,
                "message": "Selenium not available. Install: pip install selenium webdriver-manager",
                "url": url}

    flights = []
    blocked = False
    try:
        log.info(f"Opening: {url}")
        driver.get(url)
        time.sleep(2)
        _dismiss_consent(driver)
        time.sleep(1)

        # Wait up to 15s for flight rows
        wait = WebDriverWait(driver, 15)
        found = False
        for selector in ["pIav2d", "yR1fYc", "OgQvJf"]:
            try:
                wait.until(EC.presence_of_element_located((By.CLASS_NAME, selector)))
                found = True
                log.info(f"Flight rows found with class: {selector}")
                break
            except Exception:
                continue

        if not found:
            # Check if we got a CAPTCHA / empty page
            page_text = driver.find_element(By.TAG_NAME, "body").text.lower()
            if any(w in page_text for w in ["captcha", "unusual traffic", "verify"]):
                blocked = True
                log.warning("Google Flights blocked (CAPTCHA detected)")
            else:
                log.warning("No flight rows found — page may have loaded differently")

        # Extract from multiple possible row classes
        divs = []
        for selector in ["pIav2d", "yR1fYc", "OgQvJf", "[role='listitem']"]:
            try:
                by = By.CLASS_NAME if not selector.startswith("[") else By.CSS_SELECTOR
                divs = driver.find_elements(by, selector)
                if divs:
                    log.info(f"Found {len(divs)} rows via: {selector}")
                    break
            except Exception:
                continue

        for div in divs[:15]:
            data = _extract_flight_from_div(div)
            if data:
                flights.append(data)

        log.info(f"Scraped {len(flights)} flights")

    except Exception as e:
        log.error(f"Scraper error: {e}")
    finally:
        try: driver.quit()
        except Exception: pass

    msg = (f"Scraped {len(flights)} flight(s)" if flights
           else "Google Flights blocked or returned no results" if blocked
           else "No flight rows found — Google may have changed its layout")

    return {"flights": flights, "scraped": len(flights) > 0,
            "blocked": blocked, "message": msg, "url": url}


# ══════════════════════════════════════════════════════════════════════════════
#  FLIGHT AGENT v5
# ══════════════════════════════════════════════════════════════════════════════

class FlightAgent:
    """
    FlightAgent v5 — Full worldwide airport DB + ADS-B live radar + Google Flights scraper.

    search_flights(origin, dest, date, scrape=True)
        origin / dest  : IATA code OR city name — resolved from airports.json
        date           : "YYYY-MM-DD"
        scrape         : True = attempt Google Flights scraping (needs Selenium)
                         False = ADS-B + booking links only (no Selenium needed)

    Returns dict with keys:
        origin, destination, date, route,
        live_near_origin, live_near_dest, on_route_flights,  ← ADS-B data
        scraped_flights,                                       ← real fares or []
        booking_links,                                         ← always present
        scrape_status                                          ← scraper result summary
    """

    def __init__(self, airports_json_path: Optional[str] = None):
        self.db = AirportDB(airports_json_path)
        if self.db.total > 0:
            s = self.db.stats
            print(f"[FlightAgent] ✅ {s['total_airports']:,} airports · "
                  f"{s['countries']} countries · {s['with_icao']:,} ICAO codes")

    # ── Airport search ────────────────────────────────────────────────────────

    def find_airport(self, query: str) -> List[Dict]:
        return self._enrich(self.db.find(query))

    def airports_by_country(self, country: str) -> List[Dict]:
        return self._enrich(self.db.by_country(country))

    def airports_by_city(self, city: str) -> List[Dict]:
        return self._enrich(self.db.by_city(city))

    def nearest_airports(self, lat: float, lon: float, n: int = 5) -> List[Dict]:
        return self._enrich(self.db.nearest(lat, lon, n))

    def _enrich(self, airports: List[Dict]) -> List[Dict]:
        out = []
        for ap in airports:
            ap = dict(ap)
            lat, lon = ap.get("_lat", 0), ap.get("_lon", 0)
            ap["maps_url"] = f"https://www.google.com/maps?q={lat},{lon}"
            ap["fr24_url"] = f"https://www.flightradar24.com/airport/{ap.get('code','').lower()}"
            ap["wiki_url"] = f"https://en.wikipedia.org/wiki/{(ap.get('city') or '').replace(' ','_')}_airport"
            out.append(ap)
        return out

    # ── Route info ────────────────────────────────────────────────────────────

    def route_info(self, origin: str, destination: str) -> Dict[str, Any]:
        orig = self.db.resolve(origin)
        dest = self.db.resolve(destination)
        if not orig: return {"error": f"Airport not found: '{origin}'"}
        if not dest: return {"error": f"Airport not found: '{destination}'"}
        dist = round(_hav(orig["_lat"], orig["_lon"], dest["_lat"], dest["_lon"]), 1)
        return {
            "origin":               f"{orig['code']} — {orig['name']}, {orig['city']}, {orig['country']}",
            "destination":          f"{dest['code']} — {dest['name']}, {dest['city']}, {dest['country']}",
            "origin_iata":          orig["code"],
            "dest_iata":            dest["code"],
            "distance_km":          dist,
            "distance_miles":       round(dist * 0.621371, 1),
            "est_flight_time":      _est_flight_time(dist),
            "origin_tz":            orig.get("tz", "N/A"),
            "destination_tz":       dest.get("tz", "N/A"),
            "origin_direct_routes": orig.get("direct_flights", "N/A"),
            "dest_direct_routes":   dest.get("direct_flights", "N/A"),
            "origin_carriers":      orig.get("carriers", "N/A"),
            "dest_carriers":        dest.get("carriers", "N/A"),
            "origin_runway_m":      orig.get("runway_length", "N/A"),
            "dest_runway_m":        dest.get("runway_length", "N/A"),
            "origin_elev_ft":       orig.get("elev", "N/A"),
            "dest_elev_ft":         dest.get("elev", "N/A"),
        }

    # ── Main: search flights ─────────────────────────────────────────────────

    def search_flights(self, origin: str, destination: str,
                       date: str = "", scrape: bool = True) -> Dict[str, Any]:
        """
        Full flight search combining ADS-B radar + Google Flights scraper.

        Args:
            origin      : IATA code or city name ("Chennai" or "MAA")
            destination : IATA code or city name
            date        : travel date "YYYY-MM-DD" (needed for scraping + booking links)
            scrape      : set False to skip Selenium, get ADS-B + booking links only

        Returns complete result dict.
        """
        orig = self.db.resolve(origin)
        dest = self.db.resolve(destination)
        if not orig: return {"error": f"Airport not found: '{origin}'"}
        if not dest: return {"error": f"Airport not found: '{destination}'"}

        print(f"\n  ✈  {orig['code']} {orig['city']}, {orig['country']}"
              f"  →  {dest['code']} {dest['city']}, {dest['country']}")
        if date: print(f"  📅 {date}")

        route = self.route_info(origin, destination)

        # ── ADS-B live positions ───────────────────────────────────────────────
        print(f"  📡 ADS-B: fetching live traffic near {orig['code']} …")
        orig_ac = [f for r in _fetch_adsb(orig["_lat"], orig["_lon"])
                   if (f := _parse_ac(r, orig["_lat"], orig["_lon"]))]

        print(f"  📡 ADS-B: fetching live traffic near {dest['code']} …")
        dest_ac = [f for r in _fetch_adsb(dest["_lat"], dest["_lon"])
                   if (f := _parse_ac(r, dest["_lat"], dest["_lon"]))]

        dest_calls = {f["callsign"] for f in dest_ac}
        on_route   = [f for f in orig_ac if f["callsign"] in dest_calls]

        # ── Google Flights scraper ─────────────────────────────────────────────
        scrape_result = {"flights": [], "scraped": False,
                         "message": "Scraping skipped (scrape=False)", "url": ""}
        if scrape and date:
            print(f"  🌐 Scraping Google Flights …")
            scrape_result = scrape_google_flights(orig["code"], dest["code"], date)
            status_icon = "✅" if scrape_result["scraped"] else "⚠️"
            print(f"  {status_icon} {scrape_result['message']}")
        elif scrape and not date:
            scrape_result["message"] = "Skipped — no date provided"

        links = _booking_links(orig["code"], dest["code"], date)

        return {
            "origin":            orig,
            "destination":       dest,
            "date":              date,
            "route":             route,
            "live_near_origin":  orig_ac,
            "live_near_dest":    dest_ac,
            "on_route_flights":  on_route,
            "scraped_flights":   scrape_result["flights"],
            "scrape_status":     scrape_result,
            "booking_links":     links,
            "total_live":        len(orig_ac) + len(dest_ac),
        }

    def live_near_airport(self, airport: str, radius_nm: int = 60) -> Dict[str, Any]:
        ap = self.db.resolve(airport)
        if not ap: return {"error": f"Airport not found: '{airport}'"}
        raw   = _fetch_adsb(ap["_lat"], ap["_lon"], radius_nm)
        all_f = [f for r in raw if (f := _parse_ac(r, ap["_lat"], ap["_lon"]))]
        return {"airport": ap, "radius_nm": radius_nm, "total": len(all_f),
                "airborne":  [f for f in all_f if not f["on_ground"]],
                "on_ground": [f for f in all_f if f["on_ground"]]}

    def get_booking_links(self, origin: str, destination: str, date: str) -> Dict[str, str]:
        orig = self.db.resolve(origin)
        dest = self.db.resolve(destination)
        if not orig: return {"error": f"Airport not found: '{origin}'"}
        if not dest: return {"error": f"Airport not found: '{destination}'"}
        return _booking_links(orig["code"], dest["code"], date)

    # ── Pretty printers ───────────────────────────────────────────────────────

    def print_airport(self, ap: Dict):
        print(f"\n  ┌{'─'*55}")
        print(f"  │  ✈  {ap.get('name')}  [{ap.get('code')}]")
        print(f"  ├{'─'*55}")
        print(f"  │  City/Country : {ap.get('city')}, {ap.get('state','')}, {ap.get('country')}")
        print(f"  │  IATA / ICAO  : {ap.get('code')} / {ap.get('icao','N/A')}")
        print(f"  │  Timezone     : {ap.get('tz','N/A')}")
        print(f"  │  Lat / Lon    : {ap.get('_lat')}, {ap.get('_lon')}")
        print(f"  │  Elevation    : {ap.get('elev','N/A')} ft")
        print(f"  │  Runway       : {ap.get('runway_length','N/A')}")
        print(f"  │  Routes       : {ap.get('direct_flights','N/A')} direct · {ap.get('carriers','N/A')} carriers")
        print(f"  │  Phone        : {ap.get('phone') or 'N/A'}")
        print(f"  │  Website      : {ap.get('url') or 'N/A'}")
        print(f"  │  🗺  {ap.get('maps_url','')}")
        print(f"  │  ✈  {ap.get('fr24_url','')}")
        print(f"  └{'─'*55}")

    def print_route(self, route: Dict):
        if "error" in route:
            print(f"  ❌ {route['error']}"); return
        print(f"\n  ┌{'─'*60}")
        print(f"  │  ✈  {route['origin']}")
        print(f"  │     → {route['destination']}")
        print(f"  ├{'─'*60}")
        print(f"  │  Distance    : {route['distance_km']:,} km  ({route['distance_miles']:,} mi)")
        print(f"  │  Flight Time : {route['est_flight_time']}")
        print(f"  │  Origin TZ   : {route['origin_tz']}")
        print(f"  │  Dest TZ     : {route['destination_tz']}")
        print(f"  │  Routes      : {route['origin_direct_routes']} ↔ {route['dest_direct_routes']}")
        print(f"  └{'─'*60}")

    def print_scraped_flights(self, flights: List[Dict]):
        if not flights:
            print("  ⚠️  No scraped fares available."); return
        print(f"\n  💺 Scraped Fares  ({len(flights)} results)")
        print(f"  {'─'*80}")
        print(f"  {'Airline':<28}{'Dep':<10}{'Arr':<10}{'Stops':<14}{'Price (₹)'}")
        print(f"  {'─'*80}")
        for f in flights:
            print(f"  {f.get('airline','N/A')[:27]:<28}"
                  f"{f.get('departure_time','N/A'):<10}"
                  f"{f.get('arrival_time','N/A'):<10}"
                  f"{f.get('stops','N/A')[:13]:<14}"
                  f"₹{f.get('price','N/A')}")

    def print_flights(self, flights: List[Dict], title: str = "Live Flights"):
        if not flights:
            print(f"  {title}: no aircraft found"); return
        print(f"\n  {title}  ({len(flights)} aircraft)")
        print(f"  {'─'*82}")
        print(f"  {'Callsign':<12}{'Airline':<22}{'Type':<8}{'Alt ft':<10}{'Speed':<10}{'Dist km':<9}Status")
        print(f"  {'─'*82}")
        for f in flights[:25]:
            status = "🛬 Ground" if f["on_ground"] else "✈ Airborne"
            print(f"  {f['callsign']:<12}{f['airline']:<22}{str(f['aircraft_type']):<8}"
                  f"{str(f['altitude_ft']):<10}{str(f['speed_kmh'])+'km/h':<10}"
                  f"{str(f['dist_km']):<9}{status}")

    def print_airports_table(self, airports: List[Dict], title: str = ""):
        if title: print(f"\n  {title}  ({len(airports)} results)")
        print(f"\n  {'IATA':<6}{'ICAO':<6}{'Name':<34}{'City':<18}{'Country':<20}{'Routes':<8}Carriers")
        print(f"  {'─'*100}")
        for ap in airports[:40]:
            name    = (ap.get('name')    or '')[:33]
            city    = (ap.get('city')    or '')[:17]
            country = (ap.get('country') or '')[:19]
            print(f"  {ap.get('code',''):<6}{ap.get('icao',''):<6}{name:<34}"
                  f"{city:<18}{country:<20}"
                  f"{ap.get('direct_flights','N/A'):<8}{ap.get('carriers','N/A')}")
        if len(airports) > 40:
            print(f"  … and {len(airports)-40} more airports")


# ══════════════════════════════════════════════════════════════════════════════
#  CLI
# ══════════════════════════════════════════════════════════════════════════════

def run_cli():
    path  = sys.argv[1] if len(sys.argv) > 1 else None
    agent = FlightAgent(path)

    if agent.db.total == 0:
        print("\n❌ No airports loaded. Provide airports.json to continue.\n"); return

    s = agent.db.stats
    print(f"\n{'='*64}")
    print(f"  ✈️   FlightAgent v5 — Worldwide Airport & Flight Explorer")
    print(f"       {s['total_airports']:,} airports · {s['countries']} countries")
    print(f"{'='*64}")

    MENU = """
  [1]  Search flights   (ADS-B radar + real fares via scraper)
  [2]  Live radar only  (no scraping, instant)
  [3]  Find airport     (city / country / IATA / ICAO / name)
  [4]  All airports in a country
  [5]  All airports in a city
  [6]  Route info       (distance · flight time · timezones)
  [7]  Nearest airports to lat/lon
  [8]  Booking links only
  [9]  Database stats
  [q]  Quit
"""
    while True:
        print(MENU)
        c = input("  👉 Choose: ").strip().lower()

        if c == "1":
            o   = input("  ✈  From (city / IATA): ").strip()
            d   = input("  ✈  To   (city / IATA): ").strip()
            dt  = input("  📅 Date (YYYY-MM-DD)  : ").strip()
            r   = agent.search_flights(o, d, dt, scrape=True)
            if "error" in r: print(f"  ❌ {r['error']}"); continue
            agent.print_route(r["route"])
            agent.print_scraped_flights(r["scraped_flights"])
            if not r["scraped_flights"]:
                print(f"\n  ℹ️  {r['scrape_status']['message']}")
                print(f"  🔗 Scraper URL: {r['scrape_status']['url']}")
            agent.print_flights(r["live_near_origin"], f"Live near {r['origin']['code']}")
            agent.print_flights(r["on_route_flights"], "On-route (near both airports)")
            print("\n  📲 Book tickets:")
            for site, url in r["booking_links"].items():
                print(f"     {site:<20}: {url}")

        elif c == "2":
            o  = input("  ✈  From (city / IATA): ").strip()
            d  = input("  ✈  To   (city / IATA): ").strip()
            dt = input("  📅 Date (optional)    : ").strip()
            r  = agent.search_flights(o, d, dt, scrape=False)
            if "error" in r: print(f"  ❌ {r['error']}"); continue
            agent.print_route(r["route"])
            agent.print_flights(r["live_near_origin"], f"Live near {r['origin']['code']}")
            agent.print_flights(r["on_route_flights"], "On-route")
            agent.print_flights(r["live_near_dest"],   f"Live near {r['destination']['code']}")
            print("\n  📲 Book tickets:")
            for site, url in r["booking_links"].items():
                print(f"     {site:<20}: {url}")

        elif c == "3":
            q       = input("  🔎 Search: ").strip()
            results = agent.find_airport(q)
            if not results: print("  ❌ Nothing found."); continue
            agent.print_airports_table(results, f"Results for '{q}'")
            if len(results) == 1: agent.print_airport(results[0])

        elif c == "4":
            country = input("  🌍 Country: ").strip()
            agent.print_airports_table(agent.airports_by_country(country), f"Airports in {country}")

        elif c == "5":
            city    = input("  🏙  City: ").strip()
            results = agent.airports_by_city(city)
            agent.print_airports_table(results, f"Airports in {city}")
            for ap in results[:3]: agent.print_airport(ap)

        elif c == "6":
            o = input("  ✈  From: ").strip()
            d = input("  ✈  To  : ").strip()
            agent.print_route(agent.route_info(o, d))

        elif c == "7":
            lat = float(input("  📍 Lat : ").strip())
            lon = float(input("  📍 Lon : ").strip())
            n   = input("  How many? [5]: ").strip()
            agent.print_airports_table(
                agent.nearest_airports(lat, lon, int(n) if n.isdigit() else 5),
                f"Nearest airports to ({lat}, {lon})")

        elif c == "8":
            o   = input("  ✈  From: ").strip()
            d   = input("  ✈  To  : ").strip()
            dt  = input("  📅 Date: ").strip()
            links = agent.get_booking_links(o, d, dt)
            print()
            for site, url in links.items():
                print(f"  {site:<20}: {url}")

        elif c == "9":
            s = agent.db.stats
            print(f"\n  Airports loaded : {s['total_airports']:,}")
            print(f"  Countries       : {s['countries']}")
            print(f"  With ICAO codes : {s['with_icao']:,}")
            print(f"  Source file     : {s['source_file']}")

        elif c in ("q", "quit", "exit"):
            print("\n  ✈️  FlightAgent signing off!\n"); break
        else:
            print("  ⚠  Invalid option.")


if __name__ == "__main__":
    run_cli()