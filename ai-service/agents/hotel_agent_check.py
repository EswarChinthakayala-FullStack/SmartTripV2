"""
HotelAgent v2 — Booking.com Scraper
====================================
Mirrors FlightAgent architecture exactly.

Scraping approach (2-layer cascade):
  Layer 1 — JavaScript injection: runs inside the live page DOM.
             Uses querySelectorAll with BOTH data-testid (stable) AND the
             exact hashed class names from DevTools screenshots:
               Card wrapper  : div.afd3558156.ac28d37f07
               Featured card : div.d48f4db68a.afd3558156.a04cf99858
             Extracts ALL fields visible in screenshot:
               name, stars, rating, rating_label, review_count,
               location, distance, landmarks, room_type, bed_type,
               price (final), original_price (strikethrough), taxes,
               free_breakfast, free_cancel, no_prepayment, urgency,
               deal_badge, sustainable, image_url, booking_url

  Layer 2 — Selenium element-level parse with 2 CSS selector cascades

Install:  pip install selenium webdriver-manager
Run demo: python hotel_agent.py --demo
"""

import re, time, json, logging
from typing import List, Dict, Any, Optional
from urllib.parse import quote_plus

log = logging.getLogger("HotelAgent")
logging.basicConfig(level=logging.INFO, format="[%(name)s] %(message)s")


# ==============================================================================
#  BOOKING DEEP-LINKS
# ==============================================================================

def _booking_links(destination, check_in, check_out, guests=2, rooms=1):
    d = quote_plus(destination)
    return {
        "booking_com": (f"https://www.booking.com/searchresults.html"
                        f"?ss={d}&checkin={check_in}&checkout={check_out}"
                        f"&group_adults={guests}&no_rooms={rooms}&group_children=0&lang=en-us"),
        "makemytrip":  (f"https://www.makemytrip.com/hotels/{d.lower()}-hotels.html"
                        f"?checkin={check_in}&checkout={check_out}&roomCount={rooms}&adultsCount={guests}"),
        "agoda":       (f"https://www.agoda.com/search?city={d}&checkIn={check_in}"
                        f"&checkOut={check_out}&adults={guests}&rooms={rooms}"),
        "hotels_com":  (f"https://www.hotels.com/search.do?q-destination={d}"
                        f"&q-check-in={check_in}&q-check-out={check_out}"
                        f"&q-rooms={rooms}&q-room-0-adults={guests}"),
        "ixigo":       (f"https://www.ixigo.com/hotels?city={d}&checkin={check_in}"
                        f"&checkout={check_out}&adults={guests}&rooms={rooms}"),
        "cleartrip":   (f"https://www.cleartrip.com/hotels/results/"
                        f"?city={d}&ci={check_in}&co={check_out}&r={rooms}&a={guests}"),
        "airbnb":      (f"https://www.airbnb.com/s/{d}/homes"
                        f"?checkin={check_in}&checkout={check_out}&adults={guests}"),
    }


# ==============================================================================
#  SELENIUM DRIVER  (identical to FlightAgent._init_driver)
# ==============================================================================

def _init_driver():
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
        driver.execute_script(
            "Object.defineProperty(navigator, 'webdriver', {get: () => undefined})"
        )
        return driver
    except ImportError:
        log.warning("Install: pip install selenium webdriver-manager")
        return None
    except Exception as e:
        log.warning(f"Chrome driver init failed: {e}")
        return None


def _dismiss_consent(driver):
    from selenium.webdriver.common.by import By
    for by, sel in [
        (By.ID,           "onetrust-accept-btn-handler"),
        (By.CSS_SELECTOR, "[data-testid='accept-cookie-consent-button']"),
        (By.XPATH,        "//button[contains(.,'Accept')]"),
        (By.XPATH,        "//button[contains(.,'I agree')]"),
    ]:
        try:
            driver.find_element(by, sel).click()
            time.sleep(1)
            return
        except Exception:
            continue


# ==============================================================================
#  LAYER 1 — JavaScript injection scraper
#  Executed inside the live browser page via driver.execute_script().
#  Uses the EXACT hashed class names from the DevTools screenshots +
#  data-testid attributes as the stable primary selectors.
# ==============================================================================

_JS_EXTRACT = r"""
(function() {
  function txt(el, sels) {
    for (var s of sels) {
      try { var e=el.querySelector(s); if(e&&e.innerText.trim()) return e.innerText.trim(); } catch(x){}
    }
    return null;
  }
  function att(el, sels, a) {
    for (var s of sels) {
      try { var e=el.querySelector(s); if(e&&e.getAttribute(a)) return e.getAttribute(a).trim(); } catch(x){}
    }
    return null;
  }
  function many(el, sels) {
    for (var s of sels) {
      try {
        var els=el.querySelectorAll(s);
        var v=Array.from(els).map(e=>e.innerText.trim()).filter(Boolean);
        if(v.length) return v;
      } catch(x){}
    }
    return [];
  }
  function cleanPrice(raw) {
    if(!raw) return null;
    var n=(raw||'').replace(/[\u20b9\u20B9\u0024\u00A3\u20AC\u00A5,\s]/g,'').match(/\d+/g);
    return n ? n[0] : null;
  }

  // Card selectors — data-testid first (stable), then EXACT hashed classes from screenshots
  var CARDS = [
    "[data-testid='property-card']",
    "div.afd3558156.ac28d37f07",
    "div.d48f4db68a.afd3558156.a04cf99858",
    "div.afd3558156",
    "[data-hotelid]",
  ];

  var cards = [];
  for (var cs of CARDS) {
    try { var f=document.querySelectorAll(cs); if(f.length){cards=Array.from(f);break;} } catch(x){}
  }
  if (!cards.length) return JSON.stringify({cards_found: 0, hotels: []});

  var out = [];
  for (var card of cards) {
    try {
      var t = card.innerText || '';
      var tl = t.toLowerCase();

      // NAME
      var name = txt(card, [
        "[data-testid='title']",
        ".fcab3ed991.a23c043802",
        "h3[class]","h2[class]","h3","h2"
      ]);
      if (!name) continue;

      // STARS  (property star rating e.g. ★★★)
      var starsEl = card.querySelectorAll(
        "[data-testid='rating-stars'] span, .e2f34c95e0 span, .fc63351294 span"
      );
      var stars = starsEl.length || null;

      // REVIEW SCORE  "8.2" / "9.1" / "7.8"
      var rating = txt(card, [
        "[data-testid='review-score'] .ac4a7896c7",
        "[data-testid='review-score'] div:first-child",
        "[data-testid='review-score'] .a3b8729ab1",
        ".bui-review-score__badge",
        ".b5cd09854e"
      ]);

      // RATING LABEL  "Very Good" / "Wonderful" / "Good"
      var ratingLabel = txt(card, [
        "[data-testid='review-score'] .d8f0e7f40b",
        "[data-testid='review-score'] .abf093bdfe:first-of-type",
        "[data-testid='review-score'] span:nth-child(2)"
      ]);

      // REVIEW COUNT  "174 reviews"
      var revRaw = txt(card, [
        "[data-testid='review-score'] .abf093bdfe.f45d8e4c32.d935416c47",
        "[data-testid='review-score'] .abf093bdfe:last-of-type",
        "[data-testid='review-score'] span:last-child",
        ".bui-review-score__number"
      ]);
      var reviewCount = null;
      if (revRaw) { var rm=revRaw.match(/([\d,]+)/); reviewCount=rm?rm[1].replace(/,/g,''):revRaw; }

      // LOCATION  "Central Chennai, Chennai"
      var location = txt(card, [
        "[data-testid='address']",
        ".f4bd0794db.b4e6f3de38",
        ".e8f7c070a7.b4e6f3de38",
        "[data-testid='location']"
      ]);

      // DISTANCE  "6.1 km from downtown"
      var distance = txt(card, [
        "[data-testid='distance']",
        ".adc4e40f90",
        ".f4bd0794db span:first-child"
      ]);
      if (!distance) {
        var dm = t.match(/([\d.]+\s*km\s+from[^\n]+)/i);
        if (dm) distance = dm[1].trim();
      }

      // LANDMARKS  ["Subway Access","Beach Nearby","2.5 km from beach"]
      var landmarks = many(card, [
        "[data-testid='property-card-amenities'] li",
        ".d8f0e7f40b span",
        ".c82435a4b8 li",
        ".e8f7c070a7 li"
      ]).slice(0,6);

      // ROOM TYPE  "Deluxe Double Room"
      var roomType = txt(card, [
        "[data-testid='recommended-units'] h4",
        "[data-testid='unit-name']",
        ".df7e6ba27d",
        ".b30f8eb2d2"
      ]);

      // BED TYPE  "1 full bed"
      var bedType = txt(card, [
        "[data-testid='bed-configuration']",
        "[data-testid='recommended-units'] .d8f0e7f40b",
        ".ad33a9bcde"
      ]);
      if (!bedType) {
        var bm = t.match(/\d+\s+(?:full|twin|queen|king|double)\s+beds?/i);
        if (bm) bedType = bm[0];
      }

      // FINAL PRICE  "₹ 2,512"
      var priceRaw = txt(card, [
        "[data-testid='price-and-discounted-price']",
        "[data-testid='price']",
        ".f6431b446c.fbfd7c1165",
        ".fcf5fd99b7.a52a11f6da",
        ".bui-price-display__value",
        ".prco-valign__middle-helper"
      ]);
      var price = cleanPrice(priceRaw);
      // fallback: all currency values in card, take last (= final price after discount)
      if (!price) {
        var ap = t.match(/[\u20b9\u20B9]\s*[\d,]+/g);
        if (ap && ap.length) price = cleanPrice(ap[ap.length-1]);
      }

      // ORIGINAL PRICE (strikethrough)  "₹ 2,781"
      var origRaw = txt(card, [
        "[data-testid='strikethrough-price']",
        ".d68d651b7a",
        ".bui-price-display__original",
        "s","del"
      ]);
      var originalPrice = cleanPrice(origRaw);
      // fallback: if multiple prices exist, first < last means first = original
      if (!originalPrice && price) {
        var ap2 = t.match(/[\u20b9\u20B9]\s*[\d,]+/g);
        if (ap2 && ap2.length > 1) {
          var first = cleanPrice(ap2[0]);
          if (first && parseInt(first) > parseInt(price)) originalPrice = first;
        }
      }

      // TAXES  "+₹ 126 taxes and fees"
      var taxRaw = txt(card, [
        "[data-testid='taxes-and-charges']",
        ".d8f0e7f40b.e2a7e08c5b",
        ".bb62f27f3c",
        ".ac7af0a15f"
      ]);
      if (!taxRaw) {
        var tm = t.match(/\+[\u20b9\u20B9]\s*([\d,]+)\s+taxes/i);
        if (tm) taxRaw = tm[1];
      }
      var taxes = cleanPrice(taxRaw);

      // PERKS (boolean — from green tick list items)
      var freeCancel    = /free cancell|refundable/i.test(t);
      var noPrepayment  = /no prepayment|pay at the property|pay at property/i.test(t);
      var freeBreakfast = /breakfast included|free breakfast/i.test(t);

      // URGENCY  "Only 7 left at this price on our site"
      var urgency = txt(card, [
        "[data-testid='urgency-message']",
        ".abf093bdfe.c3af3fec4c",
        ".c9d2c89483"
      ]);
      if (!urgency) {
        var um = t.match(/Only \d+ left[^\n]*/i);
        if (um) urgency = um[0].trim();
      }

      // DEAL BADGE  "Getaway Deal"
      var dealBadge = txt(card, [
        "[data-testid='badge']",
        ".a0ee1b0b0a",
        ".c9d2c89483",
        ".f6431b446c.a0ee1b0b0a"
      ]);

      // SUSTAINABILITY
      var sustainable = /sustainability|travel sustainable/i.test(t);

      // IMAGE URL
      var imageUrl = att(card, [
        "[data-testid='property-card-desktop-single-image'] img",
        "[data-testid='thumborImage'] img",
        ".f9671d49b3 img",
        "img.e4c862f8e8",
        "img[loading='lazy']"
      ], "src");

      // BOOKING URL
      var bookingUrl = att(card, [
        "[data-testid='title-link']",
        "a[data-testid='property-card-container']",
        "a.e13098a59f",
        "a[href*='/hotel/']"
      ], "href");

      out.push({
        name: name, stars: stars,
        rating: rating, rating_label: ratingLabel, review_count: reviewCount,
        location: location, distance: distance, landmarks: landmarks,
        room_type: roomType, bed_type: bedType,
        price: price, original_price: originalPrice, taxes: taxes,
        free_breakfast: freeBreakfast, free_cancel: freeCancel,
        no_prepayment: noPrepayment, urgency: urgency,
        deal_badge: dealBadge, sustainable: sustainable,
        image_url: imageUrl, booking_url: bookingUrl,
        source: "js_inject"
      });

    } catch(err) { /* skip bad card */ }
  }

  return JSON.stringify({cards_found: cards.length, hotels: out});
})();
"""


# ==============================================================================
#  LAYER 2 — Selenium element fallback
# ==============================================================================

def _clean_price(raw):
    if not raw: return None
    raw = raw.replace('\u20b9','').replace('₹','').replace('\xa0','').replace(',','').strip()
    nums = re.findall(r'\d+', raw)
    return nums[0] if nums else None


def _parse_card_selenium(card):
    from selenium.webdriver.common.by import By

    def _t(sels):
        for s in sels:
            try:
                v = card.find_element(By.CSS_SELECTOR, s).text.strip()
                if v: return v
            except Exception: pass
        return None

    def _a(sels, a):
        for s in sels:
            try:
                v = card.find_element(By.CSS_SELECTOR, s).get_attribute(a)
                if v: return v.strip()
            except Exception: pass
        return None

    def _many(sels):
        for s in sels:
            try:
                els = card.find_elements(By.CSS_SELECTOR, s)
                v = [e.text.strip() for e in els if e.text.strip()]
                if v: return v
            except Exception: pass
        return []

    try:
        name = _t(["[data-testid='title']", ".fcab3ed991.a23c043802", "h3[class]","h2[class]"])
        if not name: raise ValueError("no name")
        ct = card.text.lower()
        revRaw = _t(["[data-testid='review-score'] .abf093bdfe:last-of-type",
                     "[data-testid='review-score'] span:last-child"])
        rc = re.search(r'([\d,]+)', revRaw or '')

        price_raw  = _t(["[data-testid='price-and-discounted-price']","[data-testid='price']",
                          ".f6431b446c.fbfd7c1165"])
        orig_raw   = _t(["[data-testid='strikethrough-price']",".d68d651b7a","s","del"])
        taxes_raw  = _t(["[data-testid='taxes-and-charges']",".bb62f27f3c"])

        # Fallback price from full card text
        if not price_raw:
            prices = re.findall(r'[\u20b9₹]\s*([\d,]+)', card.text)
            if prices: price_raw = prices[-1]

        return {
            "name":           name,
            "stars":          None,
            "rating":         _t(["[data-testid='review-score'] .ac4a7896c7",
                                   "[data-testid='review-score'] div:first-child"]),
            "rating_label":   _t(["[data-testid='review-score'] .d8f0e7f40b",
                                   "[data-testid='review-score'] span:nth-child(2)"]),
            "review_count":   rc.group(1).replace(',','') if rc else None,
            "location":       _t(["[data-testid='address']",".f4bd0794db.b4e6f3de38"]),
            "distance":       _t(["[data-testid='distance']",".adc4e40f90"]),
            "landmarks":      _many(["[data-testid='property-card-amenities'] li",".d8f0e7f40b span"])[:6],
            "room_type":      _t(["[data-testid='recommended-units'] h4","[data-testid='unit-name']",".df7e6ba27d"]),
            "bed_type":       _t(["[data-testid='bed-configuration']","[data-testid='recommended-units'] .d8f0e7f40b"]),
            "price":          _clean_price(price_raw),
            "original_price": _clean_price(orig_raw),
            "taxes":          _clean_price(taxes_raw),
            "free_breakfast": "breakfast" in ct,
            "free_cancel":    "free cancell" in ct,
            "no_prepayment":  "no prepayment" in ct or "pay at the property" in ct,
            "urgency":        _t(["[data-testid='urgency-message']",".c9d2c89483"]),
            "deal_badge":     _t(["[data-testid='badge']",".a0ee1b0b0a"]),
            "sustainable":    "sustainable" in ct,
            "image_url":      _a(["[data-testid='property-card-desktop-single-image'] img",
                                   "img[loading='lazy']"], "src"),
            "booking_url":    _a(["[data-testid='title-link']","a[href*='/hotel/']"], "href"),
            "source":         "selenium",
        }
    except Exception:
        pass

    # Raw text fallback
    try:
        text = card.text.strip()
        if not text or len(text) < 10: return None
        lines  = [l.strip() for l in text.splitlines() if l.strip()]
        name   = lines[0]
        prices = re.findall(r'[\u20b9₹]\s*([\d,]+)', text)
        price  = prices[-1].replace(',','') if prices else None
        orig   = prices[0].replace(',','') if len(prices) > 1 and int(prices[0].replace(',','')) > int(prices[-1].replace(',','')) else None
        rm     = re.search(r'\b([7-9]\.[0-9]|10\.0)\b', text)
        rev    = re.search(r'([\d,]+)\s+reviews?', text, re.I)
        room   = re.search(r'((?:Deluxe|Superior|Standard|Executive|Suite|Twin|Double|Single|Queen|King)[^\n]*)', text, re.I)
        bed    = re.search(r'(\d+\s+(?:full|twin|queen|king|double)\s+beds?)', text, re.I)
        dist   = re.search(r'([\d.]+\s*km\s+from[^\n]+)', text, re.I)
        ct     = text.lower()
        return {
            "name": name, "stars": None,
            "rating": rm.group(1) if rm else None, "rating_label": None,
            "review_count": rev.group(1).replace(',','') if rev else None,
            "location": None, "distance": dist.group(1) if dist else None,
            "landmarks": [], "room_type": room.group(1).strip() if room else None,
            "bed_type": bed.group(1) if bed else None,
            "price": price, "original_price": orig, "taxes": None,
            "free_breakfast": "breakfast" in ct,
            "free_cancel": "free cancell" in ct,
            "no_prepayment": "no prepayment" in ct,
            "urgency": None, "deal_badge": None, "sustainable": "sustainable" in ct,
            "image_url": None, "booking_url": None,
            "source": "selenium_text",
        }
    except Exception:
        return None


# ==============================================================================
#  MAIN SCRAPER
# ==============================================================================

CARD_SELS = [
    "[data-testid='property-card']",
    "div.afd3558156.ac28d37f07",
    "div.d48f4db68a.afd3558156.a04cf99858",
    "div.afd3558156",
    "[data-hotelid]",
]


def scrape_booking_com(destination, check_in, check_out, guests=2, rooms=1, custom_url=None):
    from selenium.webdriver.common.by import By
    from selenium.webdriver.support.ui import WebDriverWait
    from selenium.webdriver.support import expected_conditions as EC

    url = custom_url or (
        f"https://www.booking.com/searchresults.html"
        f"?ss={quote_plus(destination)}&checkin={check_in}&checkout={check_out}"
        f"&group_adults={guests}&no_rooms={rooms}&group_children=0&lang=en-us"
    )

    driver = _init_driver()
    if not driver:
        return {"hotels":[], "scraped":False, "blocked":False,
                "message":"Selenium not available. pip install selenium webdriver-manager",
                "url":url, "layer":"none"}

    hotels, blocked, layer = [], False, "none"

    try:
        log.info(f"Loading: {url}")
        driver.get(url)
        time.sleep(3)
        _dismiss_consent(driver)
        time.sleep(2)

        # Wait for cards
        wait  = WebDriverWait(driver, 20)
        found = False
        for sel in CARD_SELS:
            try:
                wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, sel)))
                found = True
                log.info(f"Cards found: {sel}")
                break
            except Exception:
                continue

        if not found:
            body = driver.find_element(By.TAG_NAME, "body").text.lower()
            if any(w in body for w in ["captcha","unusual traffic","robot"]):
                blocked = True
                log.warning("CAPTCHA detected")

        # ── LAYER 1: JS injection ─────────────────────────────────────────────
        if not blocked:
            try:
                log.info("Running JS injection …")
                raw = driver.execute_script(_JS_EXTRACT)
                if raw:
                    parsed = json.loads(raw)
                    js_hotels = parsed.get("hotels", [])
                    cards_found = parsed.get("cards_found", 0)
                    log.info(f"JS: found {cards_found} card elements, extracted {len(js_hotels)} hotels")
                    seen = set()
                    for h in js_hotels:
                        key = (h.get("name") or "").lower().strip()
                        if key and key not in seen:
                            seen.add(key)
                            hotels.append(h)
                    if hotels:
                        layer = "js_inject"
            except Exception as e:
                log.warning(f"JS injection error: {e}")

        # ── LAYER 2: Selenium element fallback ────────────────────────────────
        if not hotels and not blocked:
            log.info("Falling back to Selenium element parser …")
            cards = []
            for sel in CARD_SELS:
                try:
                    cards = driver.find_elements(By.CSS_SELECTOR, sel)
                    if cards:
                        log.info(f"Selenium: {len(cards)} cards via {sel}")
                        break
                except Exception:
                    continue
            seen = set()
            for card in cards[:25]:
                h = _parse_card_selenium(card)
                if h:
                    key = (h.get("name") or "").lower().strip()
                    if key and key not in seen:
                        seen.add(key)
                        hotels.append(h)
            if hotels:
                layer = "selenium"

    except Exception as e:
        log.error(f"Scraper error: {e}")
    finally:
        try: driver.quit()
        except Exception: pass

    msg = (f"Scraped {len(hotels)} hotel(s) via {layer}" if hotels
           else "CAPTCHA detected" if blocked
           else "No results found")
    return {"hotels":hotels, "scraped":bool(hotels), "blocked":blocked,
            "message":msg, "url":url, "layer":layer}


# ==============================================================================
#  HOTEL AGENT CLASS
# ==============================================================================

class HotelAgent:
    """HotelAgent v2 — JS injection + Selenium fallback + booking deep-links."""

    def __init__(self):
        log.info("HotelAgent v2 ready")

    def search_hotels(self, destination, check_in, check_out,
                      guests=2, rooms=1, scrape=True):
        print(f"\n  🏨  {destination}  |  {check_in} → {check_out}  |  {guests} guests")
        links = _booking_links(destination, check_in, check_out, guests, rooms)
        scrape_result = {"hotels":[], "scraped":False,
                         "message":"Scraping skipped", "url":links["booking_com"], "layer":"none"}
        if scrape:
            print("  🌐 Scraping Booking.com …")
            scrape_result = scrape_booking_com(destination, check_in, check_out, guests, rooms)
            icon = "✅" if scrape_result["scraped"] else "⚠️"
            print(f"  {icon} {scrape_result['message']}")
        return {"destination":destination, "check_in":check_in, "check_out":check_out,
                "guests":guests, "hotels":scrape_result["hotels"],
                "scrape_status":scrape_result, "booking_links":links,
                "total":len(scrape_result["hotels"])}

    def scrape_url(self, url, check_in="", check_out="", guests=2):
        print(f"\n  🔗 Scraping: {url[:90]}…")
        result = scrape_booking_com("", check_in, check_out, guests, custom_url=url)
        print(f"  {'✅' if result['scraped'] else '⚠️'} {result['message']}")
        return result

    def get_booking_links(self, destination, check_in, check_out, guests=2, rooms=1):
        return _booking_links(destination, check_in, check_out, guests, rooms)

    # ── Pretty printers ────────────────────────────────────────────────────────

    def print_hotels(self, hotels):
        if not hotels:
            print("  ⚠️  No hotels scraped."); return
        print(f"\n  🏨  {len(hotels)} hotel(s) found")
        print(f"  {'─'*108}")
        print(f"  #  {'Name':<32}{'Final':>8}{'Orig':>8}{'Taxes':>7}  {'Rating':<15}{'Reviews':<10}{'Room':<22}Perks")
        print(f"  {'─'*108}")
        for i, h in enumerate(hotels, 1):
            name    = (h.get("name") or "—")[:31]
            price   = f"₹{h['price']}"          if h.get("price")          else "N/A"
            orig    = f"₹{h['original_price']}"  if h.get("original_price") else "—"
            taxes   = f"+₹{h['taxes']}"          if h.get("taxes")          else "—"
            score   = h.get("rating") or "—"
            label   = (h.get("rating_label") or "")[:9]
            reviews = f"{h.get('review_count','—')} rev"
            room    = (h.get("room_type") or "—")[:21]
            perks   = []
            if h.get("free_cancel"):    perks.append("✅FreeCncl")
            if h.get("no_prepayment"):  perks.append("✅NoPay")
            if h.get("free_breakfast"): perks.append("🍳Bkfst")
            if h.get("deal_badge"):     perks.append(f"🏷{(h['deal_badge'] or '')[:8]}")
            if h.get("urgency"):        perks.append("⚠️LowAvail")
            print(f"  {i:<3}{name:<32}{price:>8}{orig:>8}{taxes:>7}  {score} {label:<12}{reviews:<10}{room:<22}{'  '.join(perks)}")
        print()

    def print_hotel_detail(self, h):
        stars = "★" * (h.get("stars") or 0) or "—"
        sep = "─" * 70
        print(f"\n  ┌{sep}")
        print(f"  │  🏨  {h.get('name')}  {stars}")
        print(f"  ├{sep}")
        orig_s  = f"  (was ₹{h['original_price']})" if h.get("original_price") else ""
        taxes_s = f"  +₹{h['taxes']} taxes & fees"  if h.get("taxes")          else ""
        print(f"  │  💰 Price         : ₹{h.get('price','N/A')}{orig_s}{taxes_s}")
        r = h.get("rating","—")
        if h.get("rating_label"):  r += f"  {h['rating_label']}"
        if h.get("review_count"):  r += f"  ({h['review_count']} reviews)"
        print(f"  │  ⭐ Rating         : {r}")
        print(f"  │  📍 Location       : {h.get('location','—')}")
        print(f"  │  📏 Distance       : {h.get('distance','—')}")
        if h.get("landmarks"):
            print(f"  │  🗺  Nearby        : {', '.join(h['landmarks'][:5])}")
        print(f"  │  🛏  Room type      : {h.get('room_type','—')}")
        print(f"  │  🛏  Bed            : {h.get('bed_type','—')}")
        print(f"  │  🍳 Breakfast       : {'✅ Included'            if h.get('free_breakfast') else '❌ Not included'}")
        print(f"  │  🔄 Cancellation   : {'✅ Free cancellation'   if h.get('free_cancel')    else '❌ Non-refundable'}")
        print(f"  │  💳 Prepayment     : {'✅ No prepayment needed' if h.get('no_prepayment')  else '⚠️  Required'}")
        if h.get("urgency"):    print(f"  │  ⚠️  Urgency       : {h['urgency']}")
        if h.get("deal_badge"): print(f"  │  🏷️  Deal          : {h['deal_badge']}")
        if h.get("sustainable"):print(f"  │  🌱 Sustainability certification")
        if h.get("image_url"):  print(f"  │  🖼  Image         : {(h['image_url'] or '')[:80]}")
        if h.get("booking_url"):print(f"  │  🔗 Book           : {(h['booking_url'] or '')[:80]}")
        print(f"  │  🔧 Scraped via    : {h.get('source','—')}")
        print(f"  └{sep}")


# ==============================================================================
#  FLASK ROUTE ADAPTER  (paste into api/booking_routes.py)
# ==============================================================================
FLASK_ADAPTER = '''
from hotel_agent import HotelAgent
_agent = HotelAgent()

@app.route("/booking/search-hotels", methods=["POST"])
def search_hotels():
    d = request.json or {}
    result = _agent.search_hotels(
        destination=d.get("destination",""),
        check_in=d.get("check_in",""),
        check_out=d.get("check_out",""),
        guests=int(d.get("guests",2)),
    )
    return jsonify({
        "hotels": [{
            "type":           "hotel",
            "name":           h["name"],
            "stars":          h.get("stars"),
            "price":          h.get("price"),
            "price_per_night":h.get("price"),
            "original_price": h.get("original_price"),
            "taxes":          h.get("taxes"),
            "rating":         h.get("rating"),
            "rating_label":   h.get("rating_label"),
            "review_count":   h.get("review_count"),
            "location":       h.get("location"),
            "distance":       h.get("distance"),
            "landmarks":      h.get("landmarks",[]),
            "room_type":      h.get("room_type"),
            "bed_type":       h.get("bed_type"),
            "free_breakfast": h.get("free_breakfast"),
            "free_cancel":    h.get("free_cancel"),
            "no_prepayment":  h.get("no_prepayment"),
            "urgency":        h.get("urgency"),
            "deal_badge":     h.get("deal_badge"),
            "sustainable":    h.get("sustainable"),
            "image":          h.get("image_url"),
            "booking_url":    h.get("booking_url"),
        } for h in result["hotels"]],
        "scraped":       result["scrape_status"]["scraped"],
        "message":       result["scrape_status"]["message"],
        "layer":         result["scrape_status"]["layer"],
        "booking_links": result["booking_links"],
    })
'''


# ==============================================================================
#  CLI
# ==============================================================================

DEMO_URL = (
    "https://www.booking.com/searchresults.html"
    "?ss=Greens+Suite+-+Business+Class+Hotel+-+Opposite+Ripon+Building"
    "&checkin=2026-04-10&checkout=2026-04-11"
    "&group_adults=2&no_rooms=1&group_children=0"
    "&dest_id=8131835&dest_type=hotel&lang=en-us"
)

MENU = """
  [1]  Search hotels       (JS scraper + Selenium fallback + links)
  [2]  Scrape custom URL   (paste any Booking.com URL)
  [3]  Booking links only  (no scraping, instant)
  [q]  Quit
"""

def run_cli():
    import sys
    agent = HotelAgent()
    print(f"\n{'='*70}")
    print(f"  🏨   HotelAgent v2 — Booking.com JS Injection + Selenium Fallback")
    print(f"{'='*70}")

    if "--demo" in sys.argv:
        print("\n  Demo: Greens Suite Chennai  |  Apr 10-11 2026  |  2 guests")
        result = agent.scrape_url(DEMO_URL, "2026-04-10", "2026-04-11", 2)
        agent.print_hotels(result["hotels"])
        for h in result["hotels"]:
            agent.print_hotel_detail(h)
        links = agent.get_booking_links("Greens Suite Chennai","2026-04-10","2026-04-11",2)
        print("\n  📲 Booking links:")
        for k,v in links.items(): print(f"     {k:<20}: {v}")
        return

    while True:
        print(MENU)
        c = input("  👉 Choose: ").strip().lower()
        if c == "1":
            dest = input("  🏙  Destination       : ").strip()
            ci   = input("  📅 Check-in (YYYY-MM-DD): ").strip()
            co   = input("  📅 Check-out (YYYY-MM-DD): ").strip()
            g    = input("  👥 Guests [2]         : ").strip()
            r    = agent.search_hotels(dest, ci, co, int(g) if g.isdigit() else 2)
            agent.print_hotels(r["hotels"])
            if not r["hotels"]:
                print(f"  ℹ️  {r['scrape_status']['message']}")
            if r["hotels"]:
                n = input("\n  Show detail for # (or Enter): ").strip()
                if n.isdigit() and 0 <= int(n)-1 < len(r["hotels"]):
                    agent.print_hotel_detail(r["hotels"][int(n)-1])
            print("\n  📲 Book via:")
            for k,v in r["booking_links"].items():
                print(f"     {k:<20}: {v}")
        elif c == "2":
            url = input("  🔗 Booking.com URL: ").strip()
            ci  = input("  📅 Check-in (optional): ").strip()
            co  = input("  📅 Check-out (optional): ").strip()
            r   = agent.scrape_url(url, ci, co)
            agent.print_hotels(r["hotels"])
            for h in r["hotels"]: agent.print_hotel_detail(h)
        elif c == "3":
            dest = input("  🏙  Destination: ").strip()
            ci   = input("  📅 Check-in   : ").strip()
            co   = input("  📅 Check-out  : ").strip()
            g    = input("  👥 Guests [2] : ").strip()
            for k,v in agent.get_booking_links(dest,ci,co,int(g) if g.isdigit() else 2).items():
                print(f"  {k:<20}: {v}")
        elif c in ("q","quit","exit"):
            print("\n  🏨 Signing off!\n"); break
        else:
            print("  ⚠  Invalid option.")


if __name__ == "__main__":
    run_cli()