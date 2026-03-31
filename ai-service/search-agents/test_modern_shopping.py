import asyncio
import os
import sys
import logging

# Add current and parent directories to path
current_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.append(current_dir)
sys.path.append(os.path.dirname(current_dir))

from modern_shopping_agent import ModernShoppingAgent

async def test_agent():
    print("🧪 Testing ModernShoppingAgent (Playwright)...")
    agent = ModernShoppingAgent()
    
    try:
        # Test Search
        query = "Chennai Silk Saree"
        print(f"🔍 Searching for: {query}")
        results = await agent.search_products(query, limit=3)
        
        print(f"✅ Found {results.get('total_found', 0)} products")
        products = results.get('products', [])
        for p in products:
            print(f"- {p['title'][:50]}... | {p['currency']} {p['price']} | {p['platform']}")
            
        # Test Details (if any products found)
        if products:
            first_url = products[0]['url']
            print(f"\n📑 Extracting DEEP details from: {first_url[:70]}...")
            details = await agent.get_product_details(first_url)
            
            if "error" not in details:
                print(f"✅ Extracted Price: {details.get('price')}")
                print(f"✅ Found {len(details.get('images', []))} images in gallery:")
                for img in details.get('images', [])[:3]:
                    print(f"   📸 {img[:80]}...")
                print(f"✅ Found {len(details.get('specifications', {}))} specification keys")
            else:
                print(f"❌ Details extraction error: {details.get('error')}")
            
        # Test Recommendations
        print(f"\n🎯 Getting recommendations for: {query}")
        recs = await agent.get_recommendations(query)
        print(f"✅ Recommendations: {len(recs.get('similar_products', []))} similar items found")
        
    except Exception as e:
        print(f"❌ Test failed: {e}")
        import traceback
        traceback.print_exc()
    finally:
        await agent.close()

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(test_agent())
