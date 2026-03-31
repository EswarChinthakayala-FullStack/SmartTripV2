import requests
try:
    from duckduckgo_search import DDGS
except ImportError:
    DDGS = None

class DetailsAgent:
    """
    Dedicated agent for fetching specific place details (image, summary, wiki link).
    Uses Wikipedia for data and DuckDuckGo for high-quality image fallback.
    """
    WIKI_URL = "https://en.wikipedia.org/w/api.php"
    HEADERS = {"User-Agent": "SmartTripDetailsAgent/1.0"}

    def get_details(self, place_name: str) -> dict:
        try:
            # 1. Search Wikipedia for the best match
            search_resp = requests.get(self.WIKI_URL, headers=self.HEADERS, timeout=4, params={
                "action": "query", "list": "search",
                "srsearch": place_name, "format": "json", "srlimit": 1,
            })
            search_data = search_resp.json()
            
            results = search_data.get("query", {}).get("search", [])
            if not results:
                return {
                    "name": place_name,
                    "image_url": "",
                    "summary": "No specific details found for this location.",
                    "wiki_url": ""
                }

            title = results[0]["title"]

            # 2. Fetch image + summary + wiki url
            detail_resp = requests.get(self.WIKI_URL, headers=self.HEADERS, timeout=4, params={
                "action": "query", "titles": title,
                "prop": "pageimages|extracts",
                "pithumbsize": 800, "piprop": "thumbnail",
                "exintro": True, "explaintext": True, "exsentences": 5,
                "format": "json",
            })
            detail_data = detail_resp.json()

            image_url = ""
            summary = "No detailed information available."
            wiki_url = f"https://en.wikipedia.org/wiki/{title.replace(' ', '_')}"

            for page in detail_data.get("query", {}).get("pages", {}).values():
                image_url = page.get("thumbnail", {}).get("source", "")
                extract = page.get("extract", "").strip()
                if extract:
                    summary = extract[:700] + ("..." if len(extract) > 700 else "")

            # 3. Geocode for coordinates
            lat, lon = 0.0, 0.0
            try:
                from .image_scraper_agent import geocode
                geo = geocode(place_name)
                if geo:
                    lat, lon = geo["lat"], geo["lon"]
            except Exception as e:
                print(f"[DetailsAgent] Geocode failed: {e}")

            # 4. Fallback to ImageScraperAgent for high quality images
            if not image_url:
                try:
                    from agents.image_scraper_agent import ImageScraperAgent
                    scraper = ImageScraperAgent()
                    print(f"[DetailsAgent] No wiki image for {place_name}, trying ImageScraperAgent...")
                    res = scraper.scrape_images(place_name, max_images=1, sources=["unsplash", "wikimedia"])
                    if res["images"]:
                        image_url = res["images"][0]["url"]
                except Exception as e:
                    print(f"[DetailsAgent] ImageScraperAgent fallback failed: {e}")
                    
            # 5. Final Fallback to DDGS if still no image
            if not image_url and DDGS:
                try:
                    print(f"[DetailsAgent] Still no image for {place_name}, trying DDGS...")
                    with DDGS() as ddgs:
                        img_search = list(ddgs.images(f"{place_name} travel photography", max_results=2))
                        if img_search:
                            image_url = img_search[0]['image']
                except:
                    pass

            return {
                "name": title,
                "image_url": image_url,
                "summary": summary,
                "wiki_url": wiki_url,
                "lat": lat,
                "lon": lon
            }
        except Exception as e:
            print(f"DetailsAgent Error: {e}")
            return {
                "name": place_name,
                "image_url": "",
                "summary": f"Could not retrieve details at this time. ({str(e)})",
                "wiki_url": "",
                "lat": 0.0,
                "lon": 0.0
            }
