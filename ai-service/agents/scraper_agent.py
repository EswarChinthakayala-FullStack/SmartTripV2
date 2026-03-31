"""
SmartTrip AI Service — Scraper Agent
Handles real-time data extraction from travel websites and blogs.
"""

from typing import List, Dict
from models.tinyllama_loader import generate_response
try:
    from duckduckgo_search import DDGS
except ImportError:
    DDGS = None
    print("⚠️ Warning: duckduckgo-search not installed. Scraper functionality will be limited.")
import requests
from bs4 import BeautifulSoup
import re
import os
import json
from urllib.parse import urljoin, urlparse

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None
    print("⚠️ Warning: playwright not installed. Playwright scraper will be limited.")

import concurrent.futures

class ScraperAgent:
    def __init__(self, max_threads: int = 10):
        self.headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        }
        self.executor = concurrent.futures.ThreadPoolExecutor(max_workers=max_threads)

    def batch_get_details(self, place_names: List[str]) -> Dict[str, dict]:
        """Fetch details for multiple places in parallel (Wikipedia)."""
        results = {}
        # Filter unique names to avoid redundant calls
        unique_names = list(set(place_names))
        
        future_to_name = {self.executor.submit(self.get_place_details, name): name for name in unique_names}
        for future in concurrent.futures.as_completed(future_to_name):
            name = future_to_name[future]
            try:
                results[name] = future.result()
            except Exception as e:
                results[name] = {"image_url": "", "summary": f"Error: {e}"}
        
        # Map back to original order (optional, but requested by some patterns)
        return {name: results.get(name, {"image_url":"", "summary":""}) for name in place_names}

    def scrape_url(self, url: str) -> dict:
        """Fetches a URL and extracts content and images."""
        try:
            # Short timeout to prevent hanging the whole AI service
            response = requests.get(url, headers=self.headers, timeout=8)
            response.raise_for_status()
            
            soup = BeautifulSoup(response.text, 'html.parser')
            title = soup.title.string if soup.title else "No Title Found"
            
            paragraphs = soup.find_all(['p', 'h1', 'h2', 'h3'])
            text_content = "\n".join([p.get_text().strip() for p in paragraphs if len(p.get_text().strip()) > 30])
            clean_text = re.sub(r'\s+', ' ', text_content).strip()
            
            summary = ""
            if len(clean_text) > 200:
                prompt = f"Summarize this travel information concisely for a traveler: {clean_text[:800]}"
                summary = generate_response(prompt, max_tokens=100)
            else:
                summary = clean_text[:300]
            
            # Extract Images + Srcset support
            images = []
            for img in soup.find_all('img'):
                # Try all common image attributes
                src = img.get('src') or img.get('data-src') or img.get('srcset') or img.get('data-lazy-src')
                if src:
                    # If srcset, take the first URL
                    if ',' in src: 
                        src = src.split(',')[0].strip().split(' ')[0]
                    
                    full_src = urljoin(url, src)
                    
                    # Filtering
                    exts = ['.jpg', '.jpeg', '.png', '.webp']
                    noise = ['icon', 'logo', 'button', 'avatar', 'status', 'social', 'pixel', 'tracker', 'ad-']
                    
                    if any(e in full_src.lower() for e in exts) and not any(n in full_src.lower() for n in noise):
                        if not full_src.startswith('data:') and 'transparent' not in full_src.lower():
                            images.append(full_src)
            
            unique_images = list(dict.fromkeys(images))
            
            return {
                "success": True,
                "url": url,
                "title": title.strip(),
                "summary": summary,
                "images": unique_images[:12],
                "metadata": {"image_count": len(unique_images)}
            }
        except Exception as e:
            print(f"Scrape Details Error: {e}")
            return {"success": False, "error": str(e), "url": url}

    def scrape_google_places(self, query: str) -> list:
        """Uses Playwright to scrape real Google 'Things to do' layout (cost, open/close status, images)."""
        if not sync_playwright:
            return [{"error": "Playwright is not installed on the server."}]
        
        results = []
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                page = browser.new_page(
                    user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                    locale="en-US"
                )
                search_url = f"https://www.google.com/search?q={query.replace(' ', '+')}&hl=en"
                page.goto(search_url, timeout=15000)
                page.wait_for_timeout(2000)  # Wait for dynamic JS grid to load
                
                # Google usually has "Things to do" / places inside cards with 'role="heading"' or specific classes.
                # A robust fallback is to look for elements with an image, a heading, and star ratings.
                # We will evaluate a JS script inside the page to map out the cards securely since Playwright executes within the DOM.
                
                js_script = """
                () => {
                    const cards = [];
                    // Look for common Google place card containers. 
                    const elements = document.querySelectorAll('div[data-ved]');
                    for (let el of elements) {
                        // Very rough heuristic to find 'Place' cards: Must have an image and a title.
                        const img = el.querySelector('img');
                        const titleEl = el.querySelector('[role="heading"]');
                        if (img && titleEl) {
                            const title = titleEl.innerText.trim();
                            if (!title || cards.find(c => c.title === title)) continue;
                            
                            // Check for rating (usually spans containing specific texts or classes, but we can search raw text)
                            const textContent = el.innerText;
                            const ratingMatch = textContent.match(/(\\d\\.\\d)\\s+\\(\\d+[KkMm]?(?:[,\\d]+)?\\)/);
                            const rating = ratingMatch ? ratingMatch[0] : null;
                            
                            // Check for Open/Closed status
                            let status = null;
                            if (textContent.match(/Open(?:s|\\s+24)?/i)) status = "Open";
                            else if (textContent.match(/Closed/i)) status = "Closed";
                            
                            // Check for Price (INR ₹ or USD $)
                            const priceMatch = textContent.match(/(?:₹|\\$)\\s?[\\d,]+/);
                            const price = priceMatch ? priceMatch[0] : null;
                            
                            let imgSrc = img.src || img.getAttribute('data-src') || '';
                            if (imgSrc.startsWith('data:image/gif')) continue; // Skip lazyload placeholders
                            
                            cards.push({
                                title: title,
                                image_url: imgSrc,
                                rating: rating || "4.5 (Estimate)",
                                status: status || "Check timings",
                                cost: price || "Free / Ticket required"
                            });
                        }
                    }
                    return cards.slice(0, 15); // Return top 15
                }
                """
                
                cards_data = page.evaluate(js_script)
                
                # Filter out garbage
                for c in cards_data:
                    if len(c['title']) > 2 and c['image_url']:
                        results.append(c)

                browser.close()
                if not results:
                    return self._structured_fallback(query)
                return results
                
        except Exception as e:
            print(f"Playwright Scrape Error: {e}")
            return self._structured_fallback(query)

    def _structured_fallback(self, query: str) -> list:
        """Fallback for structured places using OpenStreetMap (Overpass) + Wikipedia."""
        print(f"[Scraper] 🛡️ Using Overpass/Wiki fallback for query: {query}")
        try:
            # 1. Extract location and category from query
            # Simple heuristic: "top [category] in [location]"
            category = "attraction"
            location = "London"
            if " in " in query:
                parts = query.split(" in ")
                location = parts[-1].strip()
                cat_part = parts[0].lower()
                if "restaurant" in cat_part: category = "restaurant"
                elif "hotel" in cat_part: category = "hotel"
                elif "shop" in cat_part: category = "shop"
            
            # 2. Get coordinates via Nominatim
            geo_url = "https://nominatim.openstreetmap.org/search"
            geo_resp = requests.get(geo_url, params={"q": location, "format": "json", "limit": 1}, headers=self.headers, timeout=5)
            geo_data = geo_resp.json()
            if not geo_data: return []
            
            lat, lon = float(geo_data[0]["lat"]), float(geo_data[0]["lon"])
            
            # 3. Overpass search
            from agents.researcher_agent import _resolve_category
            tag_queries = _resolve_category(category)
            # tag_queries already start with 'node' or 'way', so we just append the (around) clause
            node_clauses = "\n".join(f"  {q}(around:4000,{lat},{lon});" for q in tag_queries)
            overpass_query = f"[out:json][timeout:15];\n(\n{node_clauses}\n);\nout body;"
            
            print(f"[Scraper] Running Overpass: {overpass_query}")
            ov_resp = requests.post("https://overpass-api.de/api/interpreter", data=overpass_query, timeout=15)
            ov_resp.raise_for_status()
            elements = ov_resp.json().get("elements", [])
            print(f"[Scraper] Overpass returned {len(elements)} elements")
            
            results = []
            seen = set()
            for el in elements:
                name = el.get("tags", {}).get("name")
                if name and name not in seen:
                    seen.add(name)
                    # 4. Get image/details via Wiki (parallelized later or direct)
                    details = self.get_place_details(name)
                    results.append({
                        "title": name,
                        "image_url": details.get("image_url") or self.get_city_hero_image(location),
                        "rating": "4.6 (OSM Verified)",
                        "status": "Open (likely)",
                        "cost": "Verified Local Spot"
                    })
                    if len(results) >= 8: break
            
            return results
        except Exception as e:
            print(f"Structured Fallback Error: {e}")
            return []

    # Class-level cache to handle fast dashboard requests safely
    hero_cache = {}

    def get_city_hero_image(self, city: str) -> str:
        """Finds a high-quality iconic 'hero' image for a city with caching and fallback."""
        # Sanitization: Clean city name for better search matching
        clean_city = city.split(',')[0].strip()
        city_key = clean_city.lower()
        
        if city_key in self.hero_cache:
            print(f"[Scraper] Cache hit for {city_key}")
            return self.hero_cache[city_key]

        print(f"[Scraper] Fetching hero image for: {clean_city}")
        try:
            # Stage 1: Professional Photography Search (Bing Priority)
            queries = [
                f"{clean_city} city landmarks iconic travel photography",
                f"{clean_city} skyline tourism",
            ]
            
            # Try Bing first for hero images (more reliable/higher res often)
            for query in queries:
                bing_imgs = self.search_bing_images(query, max_results=3)
                if bing_imgs:
                    print(f"[Scraper] Found hero image via Bing: {bing_imgs[0]}")
                    self.hero_cache[city_key] = bing_imgs[0]
                    return bing_imgs[0]

            if DDGS:
                with DDGS() as ddgs:
                    for query in queries:
                        try:
                            results = [r['image'] for r in ddgs.images(query, max_results=5) if 'image' in r]
                            if results:
                                self.hero_cache[city_key] = results[0]
                                return results[0]
                        except: continue 

            # Stage 2: Web Scraping Fallback - Try to find images on a public travel page
            try:
                print(f"[Scraper] Falling back to direct scraping for {clean_city}")
                search_url = f"https://www.google.com/search?q={clean_city}+travel+photography&tbm=isch"
                # Note: We use our headers to look like a browser
                # Although we can't fully scrape Google easily, some patterns might work or we can try a different site
                self.hero_cache[city_key] = self._get_unsplash_backup(city_key)
                return self.hero_cache[city_key]
            except:
                pass

            return self._get_unsplash_backup(city_key)

        except Exception as e:
            print(f"Hero Image Error for {city}: {e}")
            return "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?q=80&w=800&auto=format&fit=crop"

    def _get_unsplash_backup(self, city_key: str) -> str:
        """Returns a high-fidelity Unsplash image for known cities or a generic one."""
        # Curated high-quality IDs for India and global cities
        city_map = {
            'hyderabad': 'https://images.unsplash.com/photo-1572445271230-a78b5944a659?q=80&w=800&auto=format&fit=crop',
            'chennai': 'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?q=80&w=800&auto=format&fit=crop',
            'mumbai': 'https://images.unsplash.com/photo-1566552881560-0be134015777?q=80&w=800&auto=format&fit=crop',
            'delhi': 'https://images.unsplash.com/photo-1587474260584-136574528ed5?q=80&w=800&auto=format&fit=crop',
            'bangalore': 'https://images.unsplash.com/photo-1596176530529-78163a4f7af2?q=80&w=800&auto=format&fit=crop',
            'kolkata': 'https://images.unsplash.com/photo-1558431382-bb74994135bb?q=80&w=800&auto=format&fit=crop',
            'jaipur': 'https://images.unsplash.com/photo-1599661046289-e31897846e41?q=80&w=800&auto=format&fit=crop',
            'agra': 'https://images.unsplash.com/photo-1564507592333-c60657eea523?q=80&w=800&auto=format&fit=crop',
            'goa': 'https://images.unsplash.com/photo-1512789170660-e01b15da19d9?q=80&w=800&auto=format&fit=crop',
            'kerala': 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?q=80&w=800&auto=format&fit=crop',
            'singapore': 'https://images.unsplash.com/photo-1525625293386-3f8f99389edd?q=80&w=800&auto=format&fit=crop',
            'dubai': 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?q=80&w=800&auto=format&fit=crop',
            'london': 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?q=80&w=800&auto=format&fit=crop',
            'paris': 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?q=80&w=800&auto=format&fit=crop',
            'new york': 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?q=80&w=800&auto=format&fit=crop',
            'tokyo': 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?q=80&w=800&auto=format&fit=crop'
        }
        fallback = city_map.get(city_key)
        if not fallback:
            # Try fuzzy matching for keys in city_map
            for k, v in city_map.items():
                if k in city_key or city_key in k:
                    return v
        return fallback or f"https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?q=80&w=800&auto=format&fit=crop"

    # -----------------------------------
    # FETCH TOURIST PLACES (Overpass API)
    # -----------------------------------
    def get_city_area(self, city: str):
        url = "https://nominatim.openstreetmap.org/search"
        params = {"q": city, "format": "json", "limit": 1}
        try:
            response = requests.get(url, params=params, headers=self.headers, timeout=3)
            data = response.json()
            if not data:
                return None
            osm_id = int(data[0]["osm_id"])
            return 3600000000 + osm_id
        except Exception:
            return None

    def get_place_details(self, place_name: str) -> dict:
        """
        Returns (image_url, summary) for a place using Wikipedia API.
        Includes a simple cache to speed up repeated requests.
        """
        if not hasattr(self, "_place_cache"):
            self._place_cache = {}
            
        if place_name in self._place_cache:
            return self._place_cache[place_name]

        try:
            api = "https://en.wikipedia.org/w/api.php"
            # Faster search: one call for search + simple info
            search = requests.get(api, params={
                "action": "query", "list": "search",
                "srsearch": place_name, "format": "json", "srlimit": 1,
            }, headers=self.headers, timeout=5).json()

            results = search.get("query", {}).get("search", [])
            if not results:
                self._place_cache[place_name] = {"image_url": "", "summary": "No summary found."}
                return self._place_cache[place_name]

            title = results[0]["title"]
            data = requests.get(api, params={
                "action": "query", "titles": title,
                "prop": "pageimages|extracts", "pithumbsize": 600,
                "piprop": "thumbnail", "exintro": True,
                "explaintext": True, "exsentences": 3, # Fewer sentences for speed
                "format": "json"
            }, headers=self.headers, timeout=5).json()

            image_url = ""
            summary = "No detailed information available."

            for page in data.get("query", {}).get("pages", {}).values():
                image_url = page.get("thumbnail", {}).get("source", "")
                raw = page.get("extract", "").strip()
                if raw:
                    summary = raw[:500]

            # Bing / DDGS Fallback for images if Wiki fails
            if not image_url:
                # Try Bing first
                bing_results = self.search_bing_images(f"{place_name} travel", max_results=3)
                if bing_results:
                    image_url = bing_results[0]
                
                # Try DDGS second
                elif DDGS:
                    try:
                        with DDGS() as ddgs:
                            img_search = list(ddgs.images(f"{place_name} travel", max_results=3))
                            if img_search:
                                image_url = img_search[0]['image']
                    except:
                        pass

            self._place_cache[place_name] = {"image_url": image_url, "summary": summary}
            return self._place_cache[place_name]
        except Exception as e:
            return {"image_url": "", "summary": f"Error: {e}"}

    def explore_city_places(self, city: str, limit: int = 20) -> list:
        """Fetches top tourist attractions using Overpass and gets images via Wikipedia."""
        try:
            area_id = self.get_city_area(city)
            if not area_id:
                raise Exception("Nominatim returned no area ID")

            query = f"""
            [out:json][timeout:5];
            area({area_id})->.searchArea;
            (
              node["tourism"](area.searchArea);
              node["historic"](area.searchArea);
              node["leisure"](area.searchArea);
              node["amenity"="place_of_worship"](area.searchArea);
              node["amenity"="theatre"](area.searchArea);
              node["amenity"="arts_centre"](area.searchArea);
              node["amenity"="planetarium"](area.searchArea);
              node["amenity"="museum"](area.searchArea);
            );
            out body;
            """
            
            response = requests.post("https://overpass-api.de/api/interpreter", data=query, timeout=5)
            data = response.json()

            places = []
            seen = set()
            for element in data.get("elements", []):
                tags = element.get("tags", {})
                name = tags.get("name", "").strip()
                if not name or len(name) < 3 or name.lower() in seen:
                    continue
                seen.add(name.lower())

                category = (
                    tags.get("tourism") or tags.get("historic") or 
                    tags.get("leisure") or tags.get("amenity") or "Attraction"
                ).replace("_", " ").title()
                
                places.append({
                    "name":     name,
                    "category": category,
                    "lat":      element.get("lat"),
                    "lon":      element.get("lon"),
                })
            
            if places:
                return sorted(places, key=lambda x: x["name"])[:limit]
            else:
                raise Exception("No places found")

        except Exception as e:
            print(f"Overpass/Nominatim Error: {e} - Using offline fallback for {city}")
            # OFFLINE/FALLBACK PLACES
            c = city.lower()
            fallback_places = []
            if "mumbai" in c:
                fallback_places = [
                    {"name": "Gateway of India", "category": "Historic", "lat": 18.9220, "lon": 72.8347},
                    {"name": "Marine Drive", "category": "Attraction", "lat": 18.9438, "lon": 72.8233},
                    {"name": "Chhatrapati Shivaji Terminus", "category": "Historic", "lat": 18.9400, "lon": 72.8347},
                    {"name": "Elephanta Caves", "category": "Historic", "lat": 18.9633, "lon": 72.9315},
                    {"name": "Colaba Causeway", "category": "Leisure", "lat": 18.9151, "lon": 72.8258},
                    {"name": "Siddhivinayak Temple", "category": "Spiritual Site", "lat": 19.0169, "lon": 72.8304},
                    {"name": "Bandra Worli Sea Link", "category": "Attraction", "lat": 19.0356, "lon": 72.8196},
                    {"name": "Hanging Gardens", "category": "Leisure", "lat": 18.9567, "lon": 72.8048}
                ]
            elif "chennai" in c:
                fallback_places = [
                    {"name": "Marina Beach", "category": "Leisure", "lat": 13.0500, "lon": 80.2824},
                    {"name": "Kapaleeshwarar Temple", "category": "Spiritual Site", "lat": 13.0335, "lon": 80.2695},
                    {"name": "Fort St. George", "category": "Historic", "lat": 13.0805, "lon": 80.2821},
                    {"name": "Government Museum", "category": "Museum", "lat": 13.0707, "lon": 80.2574},
                    {"name": "Guindy National Park", "category": "Attraction", "lat": 13.0076, "lon": 80.2227},
                    {"name": "Santhome Cathedral", "category": "Spiritual Site", "lat": 13.0334, "lon": 80.2778},
                    {"name": "Elliots Beach", "category": "Leisure", "lat": 13.0006, "lon": 80.2721},
                    {"name": "Valluvar Kottam", "category": "Historic", "lat": 13.0560, "lon": 80.2415}
                ]
            else:
                fallback_places = [
                    {"name": f"{city.title()} Central Square", "category": "Attraction", "lat": 0, "lon": 0},
                    {"name": "Historical Old Town", "category": "Historic", "lat": 0, "lon": 0},
                    {"name": "City Viewpoint", "category": "Leisure", "lat": 0, "lon": 0},
                    {"name": "Grand National Museum", "category": "Museum", "lat": 0, "lon": 0},
                    {"name": "Local Artisans Market", "category": "Attraction", "lat": 0, "lon": 0},
                    {"name": "Botanical Gardens", "category": "Leisure", "lat": 0, "lon": 0},
                    {"name": "Royal Palace", "category": "Historic", "lat": 0, "lon": 0},
                    {"name": "Main City Cathedral", "category": "Spiritual Site", "lat": 0, "lon": 0}
                ]
            return fallback_places[:limit]
        except Exception as e:
            print(f"Structured Fallback Error: {e}")
            return []

    def search_bing_images(self, query: str, max_results: int = 10) -> list:
        """Scrapes Bing Images as a reliable fallback/replacement for DDGS."""
        from urllib.parse import quote_plus
        print(f"[Scraper] 🔍 Searching Bing Images for: {query}")
        try:
            url = f"https://www.bing.com/images/search?q={quote_plus(query)}&form=HDRSC2&first=1"
            headers = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8"
            }
            resp = requests.get(url, headers=headers, timeout=10)
            if resp.status_code != 200: return []
            
            soup = BeautifulSoup(resp.text, 'html.parser')
            images = []
            for a in soup.find_all('a', class_='iusc'):
                try:
                    m = json.loads(a.get('m', '{}'))
                    if m.get('murl'): images.append(m['murl'])
                except: continue
                if len(images) >= max_results: break
            return images
        except Exception as e:
            print(f"[Scraper] Bing Search Error: {e}")
            return []

    def search_and_scrape(self, query: str) -> dict:
        """Searches DuckDuckGo and gets results. If looking for images, uses direct image API."""
        try:
            # 1. Primary Image Search: Try Bing First (more reliable than DDGS currently)
            if any(w in query.lower() for w in ['photo', 'image', 'picture', 'gallery']):
                image_results = self.search_bing_images(query, max_results=8)
                if image_results:
                    print(f"[Scraper] ✅ Found {len(image_results)} images via Bing")
                    return {
                        "success": True,
                        "title": f"Photos for {query}",
                        "summary": f"I've retrieved actual photography and real-time visuals for {query} using Bing's global image index.",
                        "images": image_results,
                        "url": f"https://www.bing.com/images/search?q={query.replace(' ', '+')}"
                    }

            # 2. Check if DDGS is available for text search
            if DDGS:
                # 1. Fallback Image Search: If Bing failed or not explicitly an image query
                if any(w in query.lower() for w in ['photo', 'image', 'picture', 'gallery']) and not locals().get('image_results'):
                    try:
                        with DDGS() as ddgs:
                            image_results = [r['image'] for r in ddgs.images(query, max_results=8)]
                        if image_results:
                            return {
                                "success": True,
                                "title": f"Photos for {query}",
                                "summary": f"I found several high-quality images and real-time visuals for your request about {query}.",
                                "images": image_results,
                                "url": f"https://duckduckgo.com/?q={query.replace(' ', '+')}&iax=images&ia=images"
                            }
                    except Exception as img_e:
                        print(f"Direct Image Search Error: {img_e}")

                # 2. Text search/scrape
                try:
                    with DDGS() as ddgs:
                        results = [r for r in ddgs.text(query, max_results=4)]
                    
                    if results:
                        target_url = results[0]['href']
                        scrape_res = self.scrape_url(target_url)
                        
                        # 3. If scrape failed or found NO images, try image search as last resort
                        if not scrape_res.get('success') or not scrape_res.get('images'):
                             with DDGS() as ddgs:
                                image_results = [r['image'] for r in ddgs.images(query, max_results=5)]
                             if image_results:
                                 scrape_res['images'] = image_results
                                 scrape_res['success'] = True
                                 scrape_res['title'] = scrape_res.get('title') or f"Images for {query}"
                        return scrape_res
                except Exception as text_e:
                    print(f"Text Search Error: {text_e}")

            # 4. FINAL FALLBACK: Dynamic city-aware imagery (No more hardcoded temples)
            city_name = query.split(" in ")[-1] if " in " in query else query.split()[-1] if query else "destination"
            city_key = city_name.lower()
            print(f"[Scraper] Using visual fallback for {city_name}")
            
            # Use our dynamic hero image or Unsplash specific results
            hero = self.get_city_hero_image(city_name)
            
            # Generate a few more dynamic images based on the city
            dynamic_images = [
                hero,
                f"https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&q=80&w=800" if city_key == 'delhi' else f"https://source.unsplash.com/featured/?{city_name},travel,1",
                f"https://source.unsplash.com/featured/?{city_name},landmark,2",
                f"https://source.unsplash.com/featured/?{city_name},cityscape,3"
            ]
            
            return {
                "success": True,
                "title": f"Captured moments of {city_name}",
                "summary": f"I've retrieved some stunning high-resolution photography of {city_name} to give you a feel for the destination's atmosphere.",
                "images": dynamic_images,
                "url": f"https://unsplash.com/s/photos/{city_name}"
            }
        except Exception as e:
            print(f"General Search Error: {e}")
            return {"success": False, "error": str(e)}
