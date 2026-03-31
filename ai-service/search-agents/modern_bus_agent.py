import asyncio
import os
import sys
from typing import List, Dict, Any, Optional
from playwright.async_api import async_playwright

# Add scraper directory to sys.path
current_dir = os.path.dirname(os.path.abspath(__file__))
scraper_dir = os.path.join(os.path.dirname(current_dir), "eccomerce-product-scraper")
if os.path.exists(scraper_dir) and scraper_dir not in sys.path:
    sys.path.insert(0, scraper_dir)

try:
    from utils.browser import BrowserManager
except ImportError:
    from eccomerce_product_scraper.utils.browser import BrowserManager

import logging
log = logging.getLogger("ModernBusAgent")

class ModernBusAgent:
    """
    Modern Bus Agent powered by Playwright for real-time AbhiBus scraping.
    Provides live fares and seat availability.
    """
    
    def __init__(self, use_mock: bool = False):
        self.use_mock = use_mock
        self._browser_manager = None
        self._playwright = None
        self._init_lock = asyncio.Lock()
        log.info("🚀 ModernBusAgent Initialized")

    async def _ensure_browser(self):
        async with self._init_lock:
            if not self._browser_manager:
                log.info("Initializing Playwright browser for Bus exploration...")
                self._playwright = await async_playwright().start()
                self._browser_manager = BrowserManager()
                await self._browser_manager.init_browser(self._playwright, disable_routing=True)

    async def search_buses_live(self, origin: str, destination: str, date: str) -> List[Dict[str, Any]]:
        """
        Scrape live bus tickets from AbhiBus.
        Date should be in DD-MM-YYYY format for the search URL.
        """
        if self.use_mock:
            return []

        await self._ensure_browser()
        page = await self._browser_manager.new_page()
        
        # Abhibus URL format: /bus_search/OriginName/3/DestName/6/DD-MM-YYYY/O
        # Note: 3 and 6 are common codes for major cities, but AbhiBus often handles names.
        # For simplicity and reliability, we use the user-verified pattern.
        # We might need to resolve city IDs eventually, but for now we'll use name-based if possible
        # or stick to the URL structure provided by the user for testing.
        
        search_url = f"https://www.abhibus.com/bus_search/{origin}/3/{destination}/6/{date}/O"
        log.info(f"Scraping live buses from: {search_url}")
        
        try:
            # Load page with 'load' instead of 'networkidle' to avoid hanging on background trackers
            await page.goto(search_url, wait_until="load", timeout=60000)
            # Give a moment for initial JS to fire even if network is active
            await page.wait_for_timeout(3000)
            
            # Check if we were redirected or if it's a 404
            title = await page.title()
            log.info(f"Page loaded: {title}")
            
            # 1. Wait for any results indicator to appear (could be cards or expansion buttons)
            try:
                # Group all possible indicators in one wait
                indicator_selector = ".card, [id^='service-card-'], [id^='show-service-btn-'], button:has-text('View Buses'), .bus-card, .travel-card"
                await page.wait_for_selector(indicator_selector, timeout=45000)
            except:
                log.warning("No initial results indicator found after 45s, content might be empty or redirected")
                # Take a diagnostic screenshot in case of persistent failure
                # artifact_dir = os.path.join(os.path.dirname(os.path.dirname(current_dir)), "artifacts")
                # await page.screenshot(path=os.path.join(artifact_dir, f"bus_error_{origin}_{destination}.png"))

            # 2. Expand RTC groupings if they exist ("View Buses" buttons)
            try:
                view_buses_btns = await page.query_selector_all("button:has-text('View Buses')")
                if view_buses_btns:
                    log.info(f"Found {len(view_buses_btns)} 'View Buses' buttons, expanding...")
                    for btn in view_buses_btns:
                        try:
                            # Scroll into view before clicking
                            await btn.scroll_into_view_if_needed()
                            await btn.click()
                            await page.wait_for_timeout(1500) # Wait for expansion
                        except:
                            pass
            except Exception as e:
                log.warning(f"Error clicking View Buses: {e}")

            # 3. Final wait for individual bus cards if needed
            try:
                # Primary modern selectors with longer timeout
                await page.wait_for_selector(".card, [id^='service-card-'], div:has(button[id^='show-service-btn-'])", timeout=15000)
            except:
                log.warning("Final selector check timed out, attempting extraction with current state")

            # 3. Extract data using refined JS
            buses = await page.evaluate("""() => {
                const results = [];
                // Find all card containers
                const cards = Array.from(document.querySelectorAll('.card, [id^="service-card-"], div:has(button[id^="show-service-btn-"])'));
                
                cards.forEach(card => {
                    const text = card.innerText;
                    // Ensure it's a valid service card
                    if (!text.includes('₹') && !card.querySelector('button[id^="show-service-btn-"]')) return;

                    // Operator Name
                    const operatorElem = card.querySelector('h5, .operator-name, div[class*="operator"], b');
                    let operator = operatorElem ? operatorElem.innerText.trim() : 'Operator';
                    
                    // Price
                    let priceText = '0';
                    const priceElem = card.querySelector('.fare span, [class*="price"], .current-price, .fare-container');
                    if (priceElem) {
                        priceText = priceElem.innerText;
                    } else {
                        const rupeeMatch = text.match(/₹\\s*(\\d+|,\\d+)+/);
                        if (rupeeMatch) priceText = rupeeMatch[0];
                    }

                    // Timings
                    const timeMatch = text.match(/(\\d{1,2}:\\d{2})/g);
                    const departure = timeMatch?.[0] || 'N/A';
                    const arrival = (timeMatch && timeMatch.length > 3) ? timeMatch[1] : (timeMatch?.[1] || 'N/A');

                    // Bus Type
                    const typeElem = card.querySelector('.bus-type, p[class*="type"], .service-type');
                    const type = typeElem ? typeElem.innerText.trim() : 'N/A';

                    // Availability
                    const seatsElem = card.querySelector('.seats-left, [class*="seats-left"], .seat-left-info');
                    const availability = seatsElem ? seatsElem.innerText.trim() : (text.match(/\\d+\\s+Seats/)?.[0] || 'Available');

                    results.push({
                        operator: operator,
                        price_str: priceText,
                        type: type,
                        departure: departure,
                        arrival: arrival,
                        availability: availability
                    });
                });
                return results;
            }""")
            
            if not buses:
                log.warning(f"No buses found for {origin} -> {destination}. Title: {title}")
                
            log.info(f"✅ Extracted {len(buses)} buses")
            
            # Post-process for cleaner data
            clean_buses = []
            for bus in buses:
                try:
                    price_digits = "".join(c for c in bus['price_str'] if c.isdigit())
                    bus['price'] = int(price_digits) if price_digits else 0
                    
                    if '\\n' in bus['operator']:
                        bus['operator'] = bus['operator'].split('\\n')[0]
                    
                    bus['source'] = 'AbhiBus (Live)'
                    clean_buses.append(bus)
                except:
                    continue
                
            return clean_buses
            
        except Exception as e:
            log.error(f"Error scraping AbhiBus: {e}")
            return []
        finally:
            await page.close()

    async def close(self):
        if self._browser_manager:
            await self._browser_manager.close()
        if self._playwright:
            await self._playwright.stop()
