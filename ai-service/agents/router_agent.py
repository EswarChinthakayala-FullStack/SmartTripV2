"""
SmartTrip AI Service — Router Agent
Acts as the Brain of the chatbot, routing user text to the correct module.
Supports all 12 modules + advanced features.
"""

from models.tinyllama_loader import generate_response
from typing import Dict, Any


class RouterAgent:
    def __init__(self, planner_agent, recommender_agent, analyst_agent, researcher_agent, rescheduler_agent,
                 weather_agent=None, packing_agent=None, mood_agent=None, predictive_agent=None, scraper_agent=None):
        self.planner = planner_agent
        self.recommender = recommender_agent
        self.analyst = analyst_agent
        self.researcher = researcher_agent
        self.rescheduler = rescheduler_agent
        self.weather = weather_agent
        self.packing = packing_agent
        self.mood = mood_agent
        self.predictive = predictive_agent
        self.scraper = scraper_agent

    def process_chat(self, user_question: str, location: str, context: dict, history: list = None) -> Dict[str, Any]:
        """
        Determines the intent of the question and routes to the best agent.
        """
        lower_q = user_question.lower()
        print(f"\n[Router] Incoming: '{user_question}' | Loc: '{location}'")

        # ALWAYS try to extract location from current question first to ensure real-time accuracy
        import re
        # Improved regex to catch "of Hyderabad", "in Chennai", etc.
        loc_match = re.search(r'(?:in|at|about|to|near|of|for)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)', user_question)
        if loc_match:
            location = loc_match.group(1)
            print(f"[Router] Detected location via regex: {location}")
        
        # Fallback to AI identification if no simple regex match but context is missing
        elif not location or location.strip() == "":
            print(f"[Router] No location match, asking AI to identify city in: '{user_question}'")
            loc_prompt = f"Identify the destination/city mentioned in this question: '{user_question}'. Output ONLY the city name. If none, output 'General'."
            location = generate_response(loc_prompt, max_tokens=10).strip().replace(".", "")
            print(f"[Router] AI identified location: {location}")
            if "General" in location: location = ""

        # 1. SAFETY & EMERGENCY (Module 5) — Highest priority
        is_emergency = any(w in lower_q for w in ['help', 'danger', 'emergency', 'lost', 'sos', 'stolen', 'accident'])
        is_security = any(w in lower_q for w in ['police', 'ambulance'])
        
        if is_emergency or (is_security and "find" not in lower_q):
            em_info = self.researcher.emergency_support_info(location)
            return {
                "response": f"⚠️ **SAFETY ALERT:** {em_info['safety_message']}\n\n📞 Emergency Numbers:\n- Police: {em_info['emergency_numbers']['police']}\n- Ambulance: {em_info['emergency_numbers']['ambulance']}\n\n🏥 Nearest Hospital: {em_info['nearest_hospital']}",
                "action": "trigger_sos"
            }

        # 2. REAL-TIME WEB SCRAPING / IMAGES (New Feature) — HIGH PRIORITY for fresh info
        if self.scraper and any(w in lower_q for w in ['scrape', 'website', 'blog', 'image', 'photo', 'live data', 'fresh info', 'http', 'see']):
            print(f"[Router] Routing to ScraperAgent for: '{user_question}' at '{location}'")
            # Try to find a URL in the text
            url_match = re.search(r'(https?://\S+)', user_question)
            if url_match:
                url = url_match.group(1)
                scrape_data = self.scraper.scrape_url(url)
            else:
                # Optimized search query for image-specific requests
                if any(w in lower_q for w in ['image', 'photo', 'picture', 'see']):
                    search_query = f"{location or 'travel'} {user_question} official tourism gallery photos"
                else:
                    search_query = f"{location or 'travel'} {user_question} travel guide blog"
                
                scrape_data = self.scraper.search_and_scrape(search_query)
            
            if scrape_data.get('success'):
                # We return a clean response; frontend will render images from data.images
                return {
                    "response": f"🌐 **Live Info on {scrape_data.get('title', 'Destination')}:**\n\n{scrape_data.get('summary', '')}\n\n📍 *Source: {scrape_data.get('url')}*",
                    "action": "scrape_url",
                    "data": scrape_data
                }
            else:
                return {"response": f"❌ I tried to search for live data but couldn't extract content: {scrape_data.get('error', 'Unknown Error')}", "action": "scrape_error"}

        # 3. MOOD-BASED ROUTING (Advanced Feature)
        if self.mood and any(w in lower_q for w in ['relax', 'tired', 'spa', 'chill', 'calm', 'peaceful']):
            mood_result = self.mood.recommend_by_mood("relax", location)
            activities = "\n".join(f"• {a}" for a in mood_result["curated_activities"])
            return {
                "response": f"😌 {mood_result['message']}\n\n{activities}\n\n{mood_result['ai_personalized']}",
                "action": "mood_relax",
                "data": mood_result
            }

        if self.mood and any(w in lower_q for w in ['adventure', 'hike', 'climb', 'energy', 'thrill', 'extreme']):
            mood_result = self.mood.recommend_by_mood("adventure", location)
            activities = "\n".join(f"• {a}" for a in mood_result["curated_activities"])
            return {
                "response": f"🧗 {mood_result['message']}\n\n{activities}\n\n{mood_result['ai_personalized']}",
                "action": "mood_adventure",
                "data": mood_result
            }

        if self.mood and any(w in lower_q for w in ['culture', 'museum', 'history', 'art', 'temple', 'heritage']):
            mood_result = self.mood.recommend_by_mood("culture", location)
            activities = "\n".join(f"• {a}" for a in mood_result["curated_activities"])
            return {
                "response": f"🏛️ {mood_result['message']}\n\n{activities}\n\n{mood_result['ai_personalized']}",
                "action": "mood_culture",
                "data": mood_result
            }

        if self.mood and any(w in lower_q for w in ['shop', 'buy', 'mall', 'market', 'souvenir', 'gift']):
            mood_result = self.mood.recommend_by_mood("shopping", location)
            activities = "\n".join(f"• {a}" for a in mood_result["curated_activities"])
            return {
                "response": f"🛍️ {mood_result['message']}\n\n{activities}\n\n{mood_result['ai_personalized']}",
                "action": "mood_shopping",
                "data": mood_result
            }

        # 3. WEATHER CHECK (Module 8)
        if self.weather and any(w in lower_q for w in ['weather', 'temperature', 'forecast', 'hot', 'cold']):
            weather_data = self.weather.get_weather(location)
            advisory = self.weather.generate_weather_advisory(weather_data, context.get("activities", []))
            reschedule = self.weather.should_reschedule(weather_data)
            return {
                "response": f"🌦️ **Weather in {location}:**\n🌡️ {weather_data.get('temperature', 'N/A')}°C ({weather_data.get('description', 'N/A')})\n💧 Humidity: {weather_data.get('humidity', 'N/A')}%\n💨 Wind: {weather_data.get('wind_speed', 'N/A')} m/s\n\n📋 Advisory: {advisory}" + (f"\n\n⚠️ {reschedule['reason']}" if reschedule['should_reschedule'] else ""),
                "action": "weather_check",
                "data": {"weather": weather_data, "reschedule": reschedule}
            }

        # 4. PACKING LIST (Module 9)
        if self.packing and any(w in lower_q for w in ['pack', 'luggage', 'bring', 'checklist', 'suitcase', 'carry']):
            packing_result = self.packing.generate_packing_list(
                destination=location,
                weather=context.get("weather", "moderate"),
                trip_type=context.get("trip_type", "leisure"),
                days=context.get("days", 3),
                activities=context.get("interests", [])
            )
            items_summary = "\n".join(f"✅ {item['item']} ({item['category']})" for item in packing_result['packing_list'][:10])
            return {
                "response": f"🧳 **Packing List for {location}:**\n\n{items_summary}\n\n... and {max(0, packing_result['total_items'] - 10)} more items. Check your full packing checklist page!",
                "action": "generate_packing",
                "data": packing_result
            }

        # 5. PREDICTION (Advanced Feature)
        if self.predictive and any(w in lower_q for w in ['predict', 'crowd', 'busy', 'price trend', 'when to book', 'best time']):
            from datetime import datetime
            today = datetime.now().strftime("%Y-%m-%d")
            crowd_result = self.predictive.predict_crowd_levels(location, today)
            return {
                "response": f"🔮 **Prediction for {location}:**\n📊 Crowd Level: {crowd_result['crowd_level']}% — {crowd_result['label']}\n💡 {crowd_result['advice']}\n\n{crowd_result['ai_insight']}",
                "action": "predict_crowd",
                "data": crowd_result
            }

        # 6. EXPENSE / RECEIPT ROUTING (Module 6)
        expense_keywords = ['spent', 'bought', 'paid', 'receipt', 'cost me', 'expense', 'bill', 'price', 'spending', 'lunch', 'dinner', 'tickets', 'fare']
        if any(w in lower_q for w in expense_keywords) and any(c.isdigit() for c in lower_q):
            parsed = self.analyst.categorize_expense(user_question)
            return {
                "response": f"💰 I've logged **${parsed['amount']}** under **'{parsed['category']}'** for you. Your budget is updated!",
                "action": "log_expense",
                "data": parsed
            }

        # 7. LOCATION-AWARE FOOD (Module 4)
        if any(w in lower_q for w in ['eat', 'food', 'restaurant', 'cafe', 'hungry', 'dine', 'dinner', 'lunch', 'breakfast']):
            suggestions = self.researcher.find_nearby(location, "restaurant")
            return {
                "response": f"🍽️ **Great food spots near {location}:**\n\n{suggestions['suggestions']}",
                "action": "recommend_food"
            }

        # 8. BOOKING SEARCH (Module 2)
            prompt = f"Bookings Info: The user wants to book travel services in {location}. Message: '{user_question}'"
            ai_reply = generate_response(prompt, max_tokens=200, history=history)
            return {
                "response": f"✈️ {ai_reply}\n\n👉 Visit the **Bookings** page to search and compare flights and hotels!",
                "action": "booking_info"
            }

        # 9. ITINERARY PLANNING (Module 1)
        if any(w in lower_q for w in ['plan', 'itinerary', 'schedule', 'organize my trip', 'what should i do for', 'days in']):
            return {
                "response": f"📊 I can definitely help you plan a professional itinerary for {location}! \n\nYou can head over to the **Planner** tab for a full interactive schedule, or I can generate a quick 3-day overview for you here if you tell me your budget and interests.",
                "action": "itinerary_help",
                "data": {"location": location}
            }

        # 10. DYNAMIC RESCHEDULING (Module 3 & 8)
        if any(w in lower_q for w in ['rain', 'storm', 'closed', 'cancel', 'delay', 'disruption']):
            new_plan = self.rescheduler.reschedule_activity({"day": "current"}, "Weather/Disruption", location)
            return {
                "response": f"🔄 I've prepared an alternative plan:\n\n{new_plan['updated_plan_suggestion']}",
                "action": "reschedule_itinerary"
            }


        # 11. DEFAULT CHAT: Generative Response (Module 7)
        prompt = user_question
        if location:
            prompt = f"Context: User is currently in {location}. Question: {user_question}"
        
        ai_reply = generate_response(prompt, history=history)
        return {
            "response": ai_reply,
            "action": "chat"
        }
