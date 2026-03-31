"""
ImageScraperAgent v1 — Worldwide Location Image Scraper
========================================================
Inspired by FlightAgent v5 architecture.

Data sources (ALL free, zero signup required):
    ✅ Unsplash Source API   — High-quality CC0 travel photography
    ✅ Wikipedia REST API    — Encyclopedic location images
    ✅ Wikimedia Commons API — Curated media repository
    ✅ Nominatim (OSM)       — Geocoding (location → lat/lon + place info)
    ✅ OpenStreetMap         — Map tile thumbnails

Usage:
    agent = ImageScraperAgent()
    result = agent.scrape_images("Chennai")
    result = agent.scrape_images("Eiffel Tower, Paris")
    result = agent.scrape_images("Bali, Indonesia", max_images=20)

Returns:
    {
      "location":       "Chennai, Tamil Nadu, India",
      "lat": 13.08,  "lon": 80.27,
      "images": [
          {
            "url":         "https://...",
            "thumb_url":   "https://...",
            "title":       "Marina Beach at Sunset",
            "source":      "unsplash" | "wikipedia" | "wikimedia",
            "source_url":  "https://...",
            "width":       1920,
            "height":      1080,
            "license":     "CC0 / Unsplash License",
            "photographer":"Jane Doe",
          }, ...
      ],
      "place_info":   { "display_name": "...", "type": "...", "country": "..." },
      "map_url":      "https://www.openstreetmap.org/?mlat=...",
      "total_found":  42,
      "sources_used": ["unsplash", "wikipedia", "wikimedia"],
    }
"""

import requests, json, re, logging, math, os, sys, time
from typing import List, Dict, Any, Optional
from urllib.parse import quote_plus, urlencode
try:
    from bs4 import BeautifulSoup
except ImportError:
    BeautifulSoup = None


log = logging.getLogger("ImageScraperAgent")
logging.basicConfig(level=logging.INFO, format="[%(name)s] %(message)s")

# Try to import selenium scraper
try:
    from agents.selenium_scraper import SeleniumGoogleScraper
    SELENIUM_SCRAPER_AVAILABLE = True
except ImportError:
    SELENIUM_SCRAPER_AVAILABLE = False


HEADERS = {
    "User-Agent": "ImageScraperAgent/1.0 (educational project; contact@example.com)"
}

# ══════════════════════════════════════════════════════════════════════════════
#  GEOCODER — Nominatim (OpenStreetMap, free, no API key)
# ══════════════════════════════════════════════════════════════════════════════

def geocode(location: str) -> Optional[Dict]:
    """
    Resolve a location string → lat, lon, display name, country, type.
    Uses Nominatim (OSM) — free, no key needed.
    """
    try:
        url = "https://nominatim.openstreetmap.org/search"
        params = {
            "q": location,
            "format": "json",
            "limit": 1,
            "addressdetails": 1,
            "extratags": 1,
        }
        headers = {
            "User-Agent": "ImageScraperAgent/1.0 (educational; github.com/example)",
            "Accept": "application/json",
            "Accept-Language": "en",
        }
        r = requests.get(url, params=params, headers=headers, timeout=10)
        if not r.text.strip():
            log.warning(f"Geocode returned empty response for '{location}'")
            return None
        data = r.json()
        if not data:
            return None
        place = data[0]
        addr  = place.get("address", {})
        return {
            "display_name": place.get("display_name", location),
            "lat":          float(place.get("lat", 0)),
            "lon":          float(place.get("lon", 0)),
            "type":         place.get("type", ""),
            "osm_type":     place.get("osm_type", ""),
            "country":      addr.get("country", ""),
            "country_code": addr.get("country_code", "").upper(),
            "state":        addr.get("state", ""),
            "city":         addr.get("city") or addr.get("town") or addr.get("village", ""),
            "boundingbox":  place.get("boundingbox", []),
        }
    except Exception as e:
        log.warning(f"Geocode failed for '{location}': {e}")
        return None


# ══════════════════════════════════════════════════════════════════════════════
#  SOURCE 1 — Unsplash (free, no API key via source.unsplash.com)
# ══════════════════════════════════════════════════════════════════════════════

def scrape_unsplash(location: str, count: int = 15) -> List[Dict]:
    """
    Fetch images via Unsplash Public Search API (no key required).
    Replaces deprecated source.unsplash.com system.
    """
    images = []
    try:
        query = quote_plus(location + " travel")
        # Unsplash public search API used by their web frontend
        url = f"https://unsplash.com/napi/search/photos?query={query}&per_page={count}&page=1"
        
        r = requests.get(url, headers=HEADERS, timeout=10)
        r.raise_for_status()
        data = r.json()
        
        results = data.get("results", [])
        for item in results:
            urls = item.get("urls", {})
            img_url = urls.get("regular") or urls.get("full")
            if not img_url: continue
            
            photog = item.get("user", {})
            user_name = photog.get("name", "Unsplash Contributor")
            
            images.append({
                "url":          img_url,
                "thumb_url":    urls.get("small") or img_url,
                "title":        item.get("description") or item.get("alt_description") or f"{location.title()} — Unsplash",
                "source":       "unsplash",
                "source_url":   item.get("links", {}).get("html", "https://unsplash.com"),
                "width":        item.get("width", 1920),
                "height":       item.get("height", 1080),
                "license":      "Unsplash License (CC0)",
                "photographer": user_name
            })
            if len(images) >= count: break

    except Exception as e:
        log.warning(f"Unsplash API scrape failed: {e}")

    log.info(f"Unsplash: fetched {len(images)} images for '{location}'")
    return images


# ══════════════════════════════════════════════════════════════════════════════
#  SOURCE 2 — Wikipedia REST API (free, no key)
# ══════════════════════════════════════════════════════════════════════════════

def scrape_wikipedia(location: str, max_images: int = 10) -> List[Dict]:
    """
    Fetch images from Wikipedia's page for a location.
    Uses the Wikipedia REST API — free, no API key.
    """
    images = []
    try:
        # Step 1: Search for the Wikipedia article
        search_url = "https://en.wikipedia.org/w/api.php"
        search_params = {
            "action":   "opensearch",
            "search":   location,
            "limit":    3,
            "format":   "json",
        }
        r = requests.get(search_url, params=search_params, headers=HEADERS, timeout=10)
        results = r.json()
        if not results or len(results) < 2 or not results[1]:
            return images

        # Use first result title
        page_title = results[1][0]
        log.info(f"Wikipedia article: '{page_title}'")

        # Step 2: Get all images on that page
        img_params = {
            "action":   "query",
            "titles":   page_title,
            "prop":     "images",
            "imlimit":  50,
            "format":   "json",
        }
        r2 = requests.get(search_url, params=img_params, headers=HEADERS, timeout=10)
        data = r2.json()
        pages = data.get("query", {}).get("pages", {})
        page  = next(iter(pages.values()), {})
        raw_images = page.get("images", [])

        # Filter: skip SVGs, icons, logos, flags
        SKIP_PATTERNS = ["flag", "logo", "icon", "svg", "coat", "seal", "emblem",
                         "commons", "wiki", "button", "arrow", "edit"]
        filtered = [
            img["title"] for img in raw_images
            if not any(p in img["title"].lower() for p in SKIP_PATTERNS)
            and img["title"].lower().endswith((".jpg", ".jpeg", ".png", ".webp"))
        ][:max_images]

        # Step 3: Get actual URLs for each image via imageinfo API
        if filtered:
            info_params = {
                "action":    "query",
                "titles":    "|".join(filtered),
                "prop":      "imageinfo",
                "iiprop":    "url|size|extmetadata",
                "iiurlwidth": 1200,
                "format":    "json",
            }
            r3 = requests.get(search_url, params=info_params, headers=HEADERS, timeout=15)
            info_data = r3.json()
            info_pages = info_data.get("query", {}).get("pages", {})

            for pid, pdata in info_pages.items():
                ii = pdata.get("imageinfo", [{}])[0]
                url = ii.get("url", "")
                if not url or not url.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
                    continue

                meta   = ii.get("extmetadata", {})
                artist = meta.get("Artist", {}).get("value", "")
                artist = re.sub(r'<[^>]+>', '', artist).strip()[:80]  # strip HTML
                title  = pdata.get("title", "").replace("File:", "").rsplit(".", 1)[0]
                license_name = meta.get("LicenseShortName", {}).get("value", "CC / Wikipedia")

                thumb = ii.get("thumburl", url)

                images.append({
                    "url":          url,
                    "thumb_url":    thumb,
                    "title":        title[:100],
                    "source":       "wikipedia",
                    "source_url":   f"https://en.wikipedia.org/wiki/{quote_plus(page_title)}",
                    "width":        ii.get("width", 0),
                    "height":       ii.get("height", 0),
                    "license":      license_name,
                    "photographer": artist or "Wikipedia Contributor",
                })

    except Exception as e:
        log.warning(f"Wikipedia scrape failed: {e}")

    log.info(f"Wikipedia: fetched {len(images)} images for '{location}'")
    return images


# ══════════════════════════════════════════════════════════════════════════════
#  SOURCE 3 — Wikimedia Commons (free, no key)
# ══════════════════════════════════════════════════════════════════════════════

def scrape_wikimedia(location: str, max_images: int = 10) -> List[Dict]:
    """
    Search Wikimedia Commons for location images.
    Uses MediaWiki API — completely free, no key needed.
    """
    images = []
    try:
        url = "https://commons.wikimedia.org/w/api.php"

        # Search for images matching location
        params = {
            "action":      "query",
            "generator":   "search",
            "gsrsearch":   f"{location} photo",
            "gsrnamespace": 6,  # File namespace
            "gsrlimit":    max_images,
            "prop":        "imageinfo",
            "iiprop":      "url|size|extmetadata",
            "iiurlwidth":  1200,
            "format":      "json",
        }
        r = requests.get(url, params=params, headers=HEADERS, timeout=15)
        data = r.json()
        pages = data.get("query", {}).get("pages", {})

        SKIP_PATTERNS = ["flag", "logo", "icon", "svg", "coat", "seal", "map",
                         "plan", "diagram", "chart", "blank", "layout"]

        for pid, pdata in pages.items():
            title = pdata.get("title", "")
            if any(p in title.lower() for p in SKIP_PATTERNS):
                continue
            if not title.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
                continue

            ii    = pdata.get("imageinfo", [{}])[0]
            img_url = ii.get("url", "")
            if not img_url:
                continue

            meta   = ii.get("extmetadata", {})
            artist = meta.get("Artist", {}).get("value", "")
            artist = re.sub(r'<[^>]+>', '', artist).strip()[:80]
            desc   = meta.get("ImageDescription", {}).get("value", "")
            desc   = re.sub(r'<[^>]+>', '', desc).strip()[:100]
            license_name = meta.get("LicenseShortName", {}).get("value", "CC / Wikimedia")
            clean_title  = title.replace("File:", "").rsplit(".", 1)[0]

            images.append({
                "url":          img_url,
                "thumb_url":    ii.get("thumburl", img_url),
                "title":        desc or clean_title[:100],
                "source":       "wikimedia",
                "source_url":   f"https://commons.wikimedia.org/wiki/{quote_plus(title)}",
                "width":        ii.get("width", 0),
                "height":       ii.get("height", 0),
                "license":      license_name,
                "photographer": artist or "Wikimedia Contributor",
            })

    except Exception as e:
        log.warning(f"Wikimedia scrape failed: {e}")

    log.info(f"Wikimedia Commons: fetched {len(images)} images for '{location}'")
    return images


# ══════════════════════════════════════════════════════════════════════════════
#  SOURCE 4 — Bing Images (free, no key)
# ══════════════════════════════════════════════════════════════════════════════

def scrape_bing(location: str, max_images: int = 15) -> List[Dict]:
    """
    Search Bing Images for real location photography.
    Extracted from iusc data attributes.
    """
    if BeautifulSoup is None: return []
    
    images = []
    try:
        url = f"https://www.bing.com/images/search?q={quote_plus(location + ' real travel photos landmarks')}&form=HDRSC2&first=1"
        # Bing is sensitive to UA
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8"
        }
        r = requests.get(url, headers=headers, timeout=12)
        r.raise_for_status()
        
        soup = BeautifulSoup(r.text, 'html.parser')
        links = soup.find_all('a', class_='iusc')
        
        for a in links:
            try:
                m_data = a.get('m')
                if not m_data: continue
                m = json.loads(m_data)
                
                img_url = m.get('murl')
                if not img_url or 'http' not in img_url: continue
                
                # Basic noise filtering
                if any(x in img_url.lower() for x in ['logo', 'icon', 'map-pin', 'sprite']): continue

                images.append({
                    "url":          img_url,
                    "thumb_url":    m.get('turl') or img_url,
                    "title":        f"{location} — Bing Visual",
                    "source":       "bing",
                    "source_url":   f"https://www.bing.com/images/search?q={quote_plus(location)}",
                    "width":        m.get('w', 1920),
                    "height":       m.get('h', 1080),
                    "license":      "Search Result",
                    "photographer": "Bing Contributor"
                })
            except: continue
            if len(images) >= max_images: break
            
    except Exception as e:
        log.warning(f"Bing scrape failed: {e}")

    log.info(f"Bing: fetched {len(images)} images for '{location}'")
    return images


# ══════════════════════════════════════════════════════════════════════════════
#  SOURCE 5 — Google Images (free, no key)
# ══════════════════════════════════════════════════════════════════════════════

def scrape_google(location: str, max_images: int = 15) -> List[Dict]:
    """
    Search Google Images for photography.
    Prioritizes Selenium if available for accuracy, falls back to regex for speed.
    """
    images = []
    
    # Try Selenium first if JS rendering is needed
    if SELENIUM_SCRAPER_AVAILABLE:
        try:
            print(f"  🤖 Using Selenium for Google Images…")
            selenium_scraper = SeleniumGoogleScraper(num_threads=1, show_ui=False)
            urls = selenium_scraper.scrape(location + " travel travel photography", max_images)
            
            for u in urls:
                if u and u.startswith('http') and not any(x in u.lower() for x in ['logo', 'icon', 'sprite', 'ad-', 'pixel']):
                    images.append({
                        "url":          u,
                        "thumb_url":    u, 
                        "title":        f"{location} — Google Image",
                        "source":       "google",
                        "source_url":   f"https://www.google.com/search?q={quote_plus(location)}&tbm=isch",
                        "width":        1920,
                        "height":       1080,
                        "license":      "Search Result",
                        "photographer": "Google Discovery"
                    })
            if images: 
                log.info(f"Google (Selenium): fetched {len(images)} images for '{location}'")
                return images
        except Exception as e:
            log.warning(f"Selenium scrape failed: {e}. Falling back to regex.")

    # Fallback to regex-based robust hunting
    try:
        query = quote_plus(location + " travel photography")
        url = f"https://www.google.com/search?q={query}&tbm=isch&hl=en"
        
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9"
        }
        
        r = requests.get(url, headers=headers, timeout=12)
        r.raise_for_status()
        
        # Comprehensive URL hunting
        potential_urls = re.findall(r'\"(https://[^\"]+?)\"', r.text)
        
        for u in potential_urls:
            img_url = u.replace('\\u003d', '=').replace('\\u0026', '&')
            low_u = img_url.lower()
            if any(x in low_u for x in ['encrypted-tbn', 'gstatic.com', 'logo', 'icon', 'sprite', 'ad-', 'pixel', 'tracker']): continue
            if not any(ext in low_u for ext in ['.jpg', '.jpeg', '.png', '.webp']): continue
            if any(img['url'] == img_url for img in images): continue

            images.append({
                "url":          img_url,
                "thumb_url":    img_url.replace("w=1920", "w=400") if "w=" in img_url else img_url, 
                "title":        f"{location} — Google Image",
                "source":       "google",
                "source_url":   f"https://www.google.com/search?q={query}&tbm=isch",
                "width":        1920,
                "height":       1080,
                "license":      "Search Result",
                "photographer": "Google Discovery"
            })
            if len(images) >= max_images: break
            
    except Exception as e:
        log.warning(f"Google scrape broad fallback failed: {e}")

    log.info(f"Google: fetched {len(images)} images for '{location}'")
    return images


# ══════════════════════════════════════════════════════════════════════════════
#  IMAGE SCRAPER AGENT
# ══════════════════════════════════════════════════════════════════════════════

class ImageScraperAgent:
    """
    ImageScraperAgent v1 — Scrape real location images from multiple free sources.

    scrape_images(location, max_images=30, sources=["unsplash","wikipedia","wikimedia"])
        location   : any city, landmark, region, or country name
        max_images : max total images to return
        sources    : list of sources to query

    Returns dict with:
        location, lat, lon, place_info, images[], map_url,
        total_found, sources_used, scrape_status
    """

    def scrape_images(
        self,
        location:   str,
        max_images: int       = 30,
        sources:    List[str] = None,
        fast_mode:  bool      = True
    ) -> Dict[str, Any]:
        if sources is None:
            sources = ["unsplash", "wikipedia", "wikimedia", "bing", "google"]

        print(f"\n  📍 Scraping images for: '{location}'")

        # ── Step 1: Geocode (Skip in fast_mode if we have a name) ───────────
        place_info = None
        lat, lon = 0.0, 0.0
        display_name = location
        
        if not fast_mode:
            print(f"  🌐 Geocoding …")
            place_info = geocode(location)
            if place_info:
                lat, lon = place_info["lat"], place_info["lon"]
                display_name = place_info["display_name"]
                print(f"  ✅ Resolved: {display_name}")
        
        # ── Step 2: Scrape each source ────────────────────────────────────────
        all_images   = []
        sources_used = []

        per_source = max(3, max_images // len(sources))

        if "unsplash" in sources:
            print(f"  🖼  Unsplash …")
            imgs = scrape_unsplash(location, count=per_source)
            all_images.extend(imgs)
            if imgs: sources_used.append("unsplash")

        if "google" in sources:
            print(f"  🔍 Google Images …")
            imgs = scrape_google(location, max_images=per_source)
            all_images.extend(imgs)
            if imgs: sources_used.append("google")

        if "wikipedia" in sources:
            print(f"  📖 Wikipedia …")
            imgs = scrape_wikipedia(location, max_images=per_source)
            all_images.extend(imgs)
            if imgs: sources_used.append("wikipedia")

        if "wikimedia" in sources:
            print(f"  🏛  Wikimedia Commons …")
            imgs = scrape_wikimedia(location, max_images=per_source)
            all_images.extend(imgs)
            if imgs: sources_used.append("wikimedia")

        if "bing" in sources:
            print(f"  🔍 Bing Images …")
            imgs = scrape_bing(location, max_images=per_source)
            all_images.extend(imgs)
            if imgs: sources_used.append("bing")

        # ── Step 3: Deduplicate & trim ────────────────────────────────────────
        seen_urls  = set()
        unique     = []
        for img in all_images:
            if img["url"] not in seen_urls:
                seen_urls.add(img["url"])
                unique.append(img)

        final = unique[:max_images]

        map_url = (
            f"https://www.openstreetmap.org/?mlat={lat}&mlon={lon}#map=12/{lat}/{lon}"
            if lat and lon else ""
        )

        status = {
            "total_raw":   len(all_images),
            "after_dedup": len(unique),
            "returned":    len(final),
            "sources":     sources_used,
        }

        print(f"\n  ✅ Done! {len(final)} images from {sources_used}")

        return {
            "location":     display_name,
            "query":        location,
            "lat":          lat,
            "lon":          lon,
            "place_info":   place_info,
            "images":       final,
            "map_url":      map_url,
            "total_found":  len(unique),
            "sources_used": sources_used,
            "scrape_status": status,
        }

    def batch_scrape(self, locations: List[str], max_images_per: int = 2) -> Dict[str, Dict]:
        """
        Fetch images for multiple locations in parallel. 
        Optimized for itinerary generation.
        """
        import concurrent.futures
        results = {}
        
        # Filter unique locations
        unique_locs = list(set(locations))
        
        def fetch_one(loc):
            try:
                # Rapid scrape: Unsplash + Wiki + Bing + Google, fast_mode=True
                res = self.scrape_images(loc, max_images=1, sources=["unsplash", "wikipedia", "bing", "google"], fast_mode=True)
                if res["images"]:
                    return {
                        "image_url": res["images"][0]["url"],
                        "summary": ""
                    }
                return {"image_url": "", "summary": ""}
            except Exception:
                return {"image_url": "", "summary": ""}

        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as executor:
            future_to_loc = {executor.submit(fetch_one, loc): loc for loc in unique_locs}
            for future in concurrent.futures.as_completed(future_to_loc):
                loc = future_to_loc[future]
                results[loc] = future.result()
        
        return results

    # ── Pretty printer ────────────────────────────────────────────────────────

    def print_results(self, result: Dict, show_urls: bool = True):
        if "error" in result:
            print(f"  ❌ {result['error']}"); return

        print(f"\n  {'═'*90}")
        print(f"  📍 Location  : {result['location']}")
        print(f"  🌐 Coords    : {result['lat']:.4f}, {result['lon']:.4f}")
        if result['map_url']:
            print(f"  🗺  Map       : {result['map_url']}")
        print(f"  🖼  Images    : {result['total_found']} found, {len(result['images'])} returned")
        print(f"  📡 Sources   : {', '.join(result['sources_used'])}")
        print(f"  {'─'*90}")

        for i, img in enumerate(result["images"], 1):
            w, h   = img.get("width", 0), img.get("height", 0)
            size   = f"{w}×{h}" if w and h else "N/A"
            source = img['source'].upper()
            title  = img['title'][:55]
            lic    = img['license'][:22]
            print(f"\n  [{i:>2}] {source} | {size} | {lic}")
            print(f"        Title  : {title}")
            if show_urls:
                print(f"        URL    : {img['url']}")
                print(f"        Thumb  : {img['thumb_url']}")
                print(f"        Source : {img['source_url']}")
            print(f"        Credit : {img.get('photographer','N/A')}")

        print(f"\n  {'═'*90}")

    def save_json(self, result: Dict, path: str = "images_result.json"):
        with open(path, "w", encoding="utf-8") as f:
            json.dump(result, f, indent=2, ensure_ascii=False)
        print(f"  💾 Saved to {path}")


# ══════════════════════════════════════════════════════════════════════════════
#  CLI
# ══════════════════════════════════════════════════════════════════════════════

def run_cli():
    agent = ImageScraperAgent()

    print(f"\n{'='*64}")
    print(f"  🖼️   ImageScraperAgent v1 — Location Image Scraper")
    print(f"       Sources: Unsplash · Wikipedia · Wikimedia Commons")
    print(f"{'='*64}")

    MENU = """
  [1]  Scrape images — all sources   (shows full URLs)
  [2]  Scrape Wikipedia only
  [3]  Scrape Unsplash only
  [4]  Scrape Wikimedia Commons only
  [5]  Full search + save as JSON
  [6]  Print URLs only (plain list, easy to copy)
  [q]  Quit
"""

    while True:
        print(MENU)
        c = input("  👉 Choose: ").strip().lower()

        if c == "1":
            loc = input("  📍 Location: ").strip()
            n   = input("  🔢 Max images [30]: ").strip()
            n   = int(n) if n.isdigit() else 30
            r   = agent.scrape_images(loc, max_images=n)
            agent.print_results(r, show_urls=True)

        elif c == "2":
            loc = input("  📍 Location: ").strip()
            r   = agent.scrape_images(loc, max_images=20, sources=["wikipedia"])
            agent.print_results(r, show_urls=True)

        elif c == "3":
            loc = input("  📍 Location: ").strip()
            r   = agent.scrape_images(loc, max_images=15, sources=["unsplash"])
            agent.print_results(r, show_urls=True)

        elif c == "4":
            loc = input("  📍 Location: ").strip()
            r   = agent.scrape_images(loc, max_images=20, sources=["wikimedia"])
            agent.print_results(r, show_urls=True)

        elif c == "5":
            loc  = input("  📍 Location: ").strip()
            n    = input("  🔢 Max images [30]: ").strip()
            path = input("  💾 Save path [images_result.json]: ").strip() or "images_result.json"
            n    = int(n) if n.isdigit() else 30
            r    = agent.scrape_images(loc, max_images=n)
            agent.print_results(r, show_urls=True)
            agent.save_json(r, path)

        elif c == "6":
            loc = input("  📍 Location: ").strip()
            n   = input("  🔢 Max images [30]: ").strip()
            n   = int(n) if n.isdigit() else 30
            r   = agent.scrape_images(loc, max_images=n)
            print(f"\n  {'─'*80}")
            print(f"  IMAGE URLs for: {r['location']}  ({len(r['images'])} images)")
            print(f"  {'─'*80}")
            for i, img in enumerate(r["images"], 1):
                print(f"\n  [{i:>2}] {img['source'].upper()} | {img['title'][:60]}")
                print(f"        {img['url']}")
            print(f"\n  {'─'*80}")
            print(f"  THUMB URLs:")
            print(f"  {'─'*80}")
            for i, img in enumerate(r["images"], 1):
                print(f"  [{i:>2}] {img['thumb_url']}")

        elif c in ("q", "quit", "exit"):
            print("\n  🖼️  ImageScraperAgent signing off!\n"); break
        else:
            print("  ⚠️  Invalid option.")


if __name__ == "__main__":
    run_cli()