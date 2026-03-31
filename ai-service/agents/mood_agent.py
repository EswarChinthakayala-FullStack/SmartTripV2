"""
SmartTrip AI Service — Mood Agent
Advanced Feature: Mood-Based Activity Recommendation.
Classifies user mood and provides tailored activity suggestions.
"""

from models.tinyllama_loader import generate_response


class MoodAgent:
    # Mood keyword mappings
    MOOD_KEYWORDS = {
        "relax": ["relax", "tired", "spa", "chill", "calm", "peaceful", "rest", "unwind", "lazy", "stress"],
        "adventure": ["adventure", "hike", "climb", "energy", "extreme", "thrill", "explore", "exciting", "brave", "adrenaline"],
        "food": ["food", "eat", "hungry", "cuisine", "taste", "restaurant", "cook", "dine", "delicious", "meal"],
        "shopping": ["shop", "buy", "mall", "market", "souvenir", "gift", "bargain", "store"],
        "culture": ["culture", "history", "museum", "art", "temple", "heritage", "tradition", "architecture", "monument"]
    }

    # Activity suggestions per mood
    MOOD_ACTIVITIES = {
        "relax": {
            "morning": ["Visit a botanical garden", "Morning yoga at a scenic spot", "Walk through a quiet park"],
            "afternoon": ["Get a spa treatment", "Relax at a café with a book", "Visit a lakeside or beach"],
            "evening": ["Watch the sunset from a viewpoint", "Enjoy fine dining at a quiet restaurant", "Evening stroll by the waterfront"]
        },
        "adventure": {
            "morning": ["Mountain hiking or trekking", "Rock climbing / bouldering", "Kayaking or rafting"],
            "afternoon": ["Zip-lining or paragliding", "Scuba diving / snorkeling", "Mountain biking trail"],
            "evening": ["Night safari", "Camping under the stars", "Bonfire at a campsite"]
        },
        "food": {
            "morning": ["Local breakfast food tour", "Visit a morning farmers market", "Take a cooking class"],
            "afternoon": ["Street food crawl", "Try the local signature dish", "Visit a food market / bazaar"],
            "evening": ["Fine dining at a top-rated restaurant", "Night food market experience", "Dessert and coffee tour"]
        },
        "shopping": {
            "morning": ["Visit a local artisan market", "Explore a flea market", "Handicraft stores"],
            "afternoon": ["Shopping mall exploration", "Souvenir shopping", "Local boutique shopping"],
            "evening": ["Night market exploration", "Antique and vintage shopping", "Street vendor browsing"]
        },
        "culture": {
            "morning": ["Visit historical monuments", "Explore a famous museum", "Temple / cathedral tour"],
            "afternoon": ["Art gallery walk", "Heritage walking tour", "Traditional craft demonstration"],
            "evening": ["Traditional cultural show / dance", "Local music performance", "Historical night tour"]
        }
    }

    def detect_mood(self, user_message: str) -> str:
        """Classify the user's mood from their message."""
        lower_msg = user_message.lower()

        mood_scores = {}
        for mood, keywords in self.MOOD_KEYWORDS.items():
            score = sum(1 for kw in keywords if kw in lower_msg)
            if score > 0:
                mood_scores[mood] = score

        if mood_scores:
            return max(mood_scores, key=mood_scores.get)

        # If no keyword match, use AI to detect
        prompt = f"""Classify the mood/intent of this traveler's message into exactly ONE of these: relax, adventure, food, shopping, culture.
Message: "{user_message}"
Reply with just one word."""

        response = generate_response(prompt, max_tokens=10)
        detected = response.strip().lower().split()[0] if response.strip() else "relax"

        valid_moods = ["relax", "adventure", "food", "shopping", "culture"]
        return detected if detected in valid_moods else "relax"

    def recommend_by_mood(self, mood: str, location: str, time_of_day: str = "afternoon") -> dict:
        """Get mood-based activity recommendations."""
        # Normalize time_of_day
        if time_of_day not in ["morning", "afternoon", "evening"]:
            import datetime
            hour = datetime.datetime.now().hour
            if hour < 12:
                time_of_day = "morning"
            elif hour < 17:
                time_of_day = "afternoon"
            else:
                time_of_day = "evening"

        # Get base suggestions
        activities = self.MOOD_ACTIVITIES.get(mood, self.MOOD_ACTIVITIES["relax"])
        time_activities = activities.get(time_of_day, activities["afternoon"])

        # Enhance with AI for location-specific suggestions
        prompt = f"""For a traveler in {location} who wants to {mood}, suggest 3 specific {time_of_day} activities.
Be specific with real place types and activity names for {location}. Keep each suggestion to one short sentence."""

        ai_suggestions = generate_response(prompt, max_tokens=150)

        mood_emoji = {
            "relax": "😌",
            "adventure": "🧗",
            "food": "🍜",
            "shopping": "🛍️",
            "culture": "🏛️"
        }

        return {
            "mood": mood,
            "emoji": mood_emoji.get(mood, "🌟"),
            "time_of_day": time_of_day,
            "location": location,
            "curated_activities": time_activities,
            "ai_personalized": ai_suggestions,
            "message": f"Since you're in {mood} mode, here are perfect {time_of_day} activities for you in {location}!"
        }
