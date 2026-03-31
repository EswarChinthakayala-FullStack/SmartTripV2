import asyncio
import os
import sys
from typing import List, Dict, Any, Optional

# Add the parent directory to sys.path to allow importing from search-agents
current_dir = os.path.dirname(os.path.abspath(__file__))
if current_dir not in sys.path:
    sys.path.insert(0, current_dir)

# Import existing ShoppingAgent if needed for shared logic
try:
    from search_agents.shopping_agent import ShoppingAgent as LegacyShoppingAgent
except ImportError:
    try:
        from shopping_agent import ShoppingAgent as LegacyShoppingAgent
    except ImportError:
        LegacyShoppingAgent = None

# Add scraper directory to sys.path
scraper_dir = os.path.join(os.path.dirname(current_dir), "eccomerce-product-scraper")
if os.path.exists(scraper_dir) and scraper_dir not in sys.path:
    sys.path.insert(0, scraper_dir)

# Import Scraper components
try:
    from utils.browser import BrowserManager
    from sites.amazon import AmazonScraper
    from sites.ebay import EbayScraper
    from sites.concurrent_search import search_all_sites
except ImportError:
    # Fallback in case of rename or different structure
    from eccomerce_product_scraper.utils.browser import BrowserManager
    from eccomerce_product_scraper.sites.amazon import AmazonScraper
    from eccomerce_product_scraper.sites.ebay import EbayScraper
    from eccomerce_product_scraper.sites.concurrent_search import search_all_sites

from playwright.async_api import async_playwright

import logging

log = logging.getLogger("ModernShoppingAgent")

class ModernShoppingAgent:
    """
    Modern Shopping Agent powered by Playwright for robust scraping.
    Replaces the BeautifulSoup-based LegacyShoppingAgent for core search.
    """
    
    def __init__(self, use_mock: bool = False):
        self.use_mock = use_mock
        self._browser_manager = None
        self._playwright = None
        self._init_lock = asyncio.Lock()
        self.legacy_agent = LegacyShoppingAgent(use_mock=use_mock) if LegacyShoppingAgent else None
        log.info("🚀 ModernShoppingAgent Initialized")

    async def _ensure_browser(self):
        async with self._init_lock:
            if not self._browser_manager:
                log.info("Initializing Playwright browser...")
                self._playwright = await async_playwright().start()
                self._browser_manager = BrowserManager()
                await self._browser_manager.init_browser(self._playwright)

    async def search_products(self, query: str, budget: Optional[Any] = None, 
                       category: str = "", platform: str = "all",
                       min_rating: float = 0.0, limit: int = 10) -> Dict[str, Any]:
        """
        Search for products using Playwright-powered scrapers.
        """
        # [1] Convert budget to int if present
        try:
            if budget is not None and budget != "" and not isinstance(budget, (int, float)):
                # Handle cases like "10,000" or empty string
                budget_str = str(budget).replace(',', '').strip()
                if budget_str:
                    budget = int(float(budget_str))
                else:
                    budget = None
            elif budget == "":
                budget = None
        except:
            budget = None

        if self.use_mock:
            # Delegate to legacy agent for mock data generation consistently
            if self.legacy_agent:
                return self.legacy_agent.search_products(query, budget, category, platform, min_rating, limit)
            return {"products": [], "error": "Mock mode not supported without legacy agent"}

        try:
            await self._ensure_browser()
            
            results = []
            platforms_searched = []
            
            if platform == "all":
                # Use concurrent search for speed
                results = await search_all_sites(self._browser_manager, query, limit)
                platforms_searched = ["amazon", "ebay"]
            elif platform == "amazon":
                page = await self._browser_manager.new_page()
                scraper = AmazonScraper(page)
                results = await scraper.search_products(query, limit)
                for r in results: r['site'] = 'Amazon'
                await page.close()
                platforms_searched = ["amazon"]
            elif platform == "ebay":
                page = await self._browser_manager.new_page()
                scraper = EbayScraper(page)
                results = await scraper.search_products(query, limit)
                for r in results: r['site'] = 'eBay'
                await page.close()
                platforms_searched = ["ebay"]
            
            # Normalize results to match the expected frontend / legacy format
            normalized_products = []
            for r in results:
                # Playwright scrapers use keys like 'Name', 'Price', 'Price' (Amazon) or 'Price' (eBay)
                # Legacy agent uses 'title', 'price', etc.
                
                # Normalizing results for frontend
                title = r.get('Name') or r.get('title') or "Unknown Product"
                price_str = r.get('Price') or "0"
                
                # Extract numeric price more robustly
                price = 0
                if price_str and price_str != "N/A":
                    print(f"[ModernShoppingAgent] Raw price string: '{price_str}' for product: {title[:30]}")
                    try:
                        # Remove currency symbols, commas, and handle decimals
                        clean_price = "".join(c for c in price_str if c.isdigit() or c == '.')
                        if clean_price:
                            # If multiple dots exist (unlikely but safe), keep only the first
                            parts = clean_price.split('.')
                            if len(parts) > 2:
                                clean_price = parts[0] + "." + "".join(parts[1:])
                            price = int(float(clean_price))
                    except Exception as e:
                        log.debug(f"Price parse error for '{price_str}': {e}")
                        pass
                
                rating = 0.0
                rating_str = r.get('Rating') or "0"
                try:
                    match = __import__('re').search(r'(\d+\.?\d*)', str(rating_str))
                    if match:
                        rating = float(match.group(1))
                except:
                    pass

                reviews_count = 0
                rc_str = r.get('Rating_count') or "0"
                try:
                    rc_digits = "".join(filter(str.isdigit, str(rc_str)))
                    if rc_digits:
                        reviews_count = int(rc_digits)
                except:
                    pass

                site = r.get('site', 'amazon').lower()
                
                # Determine currency
                currency = "USD"
                if "₹" in price_str or "Rs" in price_str:
                    currency = "INR"
                elif "$" in price_str:
                    currency = "USD"
                elif site == 'amazon' and "amazon.in" in r.get('url', ''):
                    currency = "INR"

                normalized_products.append({
                    "title": title,
                    "price": price,
                    "rating": rating,
                    "reviews_count": reviews_count,
                    "url": r.get('url', ''),
                    "image": r.get('image', 'https://via.placeholder.com/200'),
                    "platform": site,
                    "platform_icon": "🟠" if site == 'amazon' else "🟡",
                    "in_stock": True,
                    "currency": currency,
                    "category": category or "general"
                })

            # Apply filters
            if budget is not None:
                try:
                    target_budget = int(float(str(budget).replace(',', '').strip()))
                    normalized_products = [p for p in normalized_products if p.get("price", 999999) <= target_budget]
                except:
                    log.warning(f"Could not filter by budget: {budget}")
                    
            if min_rating > 0:
                normalized_products = [p for p in normalized_products if p.get("rating", 0) >= min_rating]

            log.info(f"✅ Found {len(normalized_products)} products for '{query}'")
            return {
                "query": query,
                "total_found": len(normalized_products),
                "platforms": platforms_searched,
                "products": normalized_products,
                "timestamp": __import__('datetime').datetime.now().isoformat(),
            }

        except Exception as e:
            log.error(f"Search failed: {e}")
            if self.legacy_agent:
                log.info("Falling back to legacy search...")
                return self.legacy_agent.search_products(query, budget, category, platform, min_rating, limit)
            return {"products": [], "error": str(e)}

    async def get_product_details(self, url: str) -> Dict[str, Any]:
        """
        Get comprehensive product details by following a URL.
        """
        try:
            await self._ensure_browser()
            page = await self._browser_manager.new_page()
            
            scraper = None
            if "amazon" in url.lower():
                scraper = AmazonScraper(page)
            elif "ebay" in url.lower():
                scraper = EbayScraper(page)
            
            if not scraper:
                await page.close()
                return {"error": "Platform not supported for deep details"}
            
            details = await scraper.get_product_details(url)
            await page.close()
            return details
            
        except Exception as e:
            log.error(f"Failed to get product details: {e}")
            return {"error": str(e)}

    async def get_recommendations(self, product_name: str, budget: Optional[int] = None) -> Dict[str, Any]:
        """Use Playwright search to find real recommendations."""
        try:
            # 1. Search for real products
            search_results = await self.search_products(product_name, budget=budget)
            products = search_results.get('products', [])
            
            if not products and self.legacy_agent:
                # Last resort if Playwright returned nothing
                return self.legacy_agent.get_recommendations(product_name, budget=budget)
            
            # 2. Structure into tiers for recommendations
            budget_options = [p for p in products if p.get('price', 99999) < (budget or 5000)]
            premium_options = [p for p in products if p.get('price', 0) >= (budget or 5000)]
            
            # Sort by rating or count for "recommendations"
            recommended = sorted(products, key=lambda x: x.get('rating', 0) * x.get('reviews_count', 0), reverse=True)

            return {
                "budget_options": budget_options[:5],
                "premium_options": premium_options[:5],
                "recommendations": recommended[:10],
                "similar_products": products # Basic compatibility
            }
            
        except Exception as e:
            log.error(f"Recommendations failed: {e}")
            if self.legacy_agent:
                return self.legacy_agent.get_recommendations(product_name, budget=budget)
            return {"recommendations": [], "error": str(e)}

    async def close(self):
        if self._browser_manager:
            await self._browser_manager.close()
            self._browser_manager = None
        if self._playwright:
            await self._playwright.stop()
            self._playwright = None

    def __del__(self):
        # Async cleanup is tricky in __del__, usually managed by service shutdown
        pass
