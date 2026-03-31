"""
SmartTrip AI Service — Predictive Agent
Advanced Feature: Predictive Trip Optimization.
Predicts crowd levels, price trends, and best visiting times.
"""

from models.tinyllama_loader import generate_response
from datetime import datetime


class PredictiveAgent:
    # Crowd level heuristics (mock data — production would use historical APIs)
    PEAK_MONTHS = {
        "summer_destinations": [6, 7, 8],    # Jun-Aug
        "winter_destinations": [12, 1, 2],    # Dec-Feb
        "festival_months": [10, 11, 12, 3, 4] # Oct-Dec, Mar-Apr
    }

    CROWD_FACTORS = {
        "weekend": 1.4,
        "holiday": 1.8,
        "weekday": 0.8,
        "early_morning": 0.5,
        "midday": 1.3,
        "evening": 1.1
    }

    def predict_crowd_levels(self, destination: str, date: str) -> dict:
        """Predict crowd levels at a destination for a given date."""
        try:
            visit_date = datetime.strptime(date, "%Y-%m-%d")
        except (ValueError, TypeError):
            visit_date = datetime.now()

        day_of_week = visit_date.strftime("%A")
        month = visit_date.month
        is_weekend = day_of_week in ["Saturday", "Sunday"]

        # Heuristic crowd calculation
        base_level = 50  # Base crowd out of 100
        if is_weekend:
            base_level *= self.CROWD_FACTORS["weekend"]
        else:
            base_level *= self.CROWD_FACTORS["weekday"]

        if month in [6, 7, 8, 12, 1]:
            base_level *= 1.3  # Peak tourist season

        crowd_level = min(100, int(base_level))

        # Generate crowd label
        if crowd_level > 75:
            label = "Very Crowded"
            advice = "Expect long queues. Book tickets in advance and arrive early."
        elif crowd_level > 50:
            label = "Moderately Busy"
            advice = "Moderate crowds expected. Plan key activities early in the day."
        elif crowd_level > 30:
            label = "Light Crowds"
            advice = "Good time to visit! Comfortable crowd levels expected."
        else:
            label = "Very Quiet"
            advice = "Almost empty! Perfect for a peaceful visit."

        # AI-enhanced prediction
        prompt = f"In one sentence, predict the crowd level at {destination} on {day_of_week}, {visit_date.strftime('%B %d')}. Consider if there are any festivals or events."
        ai_note = generate_response(prompt, max_tokens=60)

        return {
            "destination": destination,
            "date": date,
            "day": day_of_week,
            "crowd_level": crowd_level,
            "label": label,
            "advice": advice,
            "ai_insight": ai_note,
            "best_times": self._best_times_to_visit()
        }

    def predict_price_trends(self, destination: str, travel_dates: dict) -> dict:
        """Suggest best booking times based on general price patterns."""
        departure = travel_dates.get("departure", "")
        try:
            dep_date = datetime.strptime(departure, "%Y-%m-%d")
        except (ValueError, TypeError):
            dep_date = datetime.now()

        days_until = (dep_date - datetime.now()).days

        # Price trend advice
        if days_until > 90:
            price_trend = "Prices are likely at their lowest. Great time to book!"
            urgency = "low"
            expected_change = "Prices may increase 15-25% closer to travel date"
        elif days_until > 40:
            price_trend = "Good booking window. Prices are reasonable."
            urgency = "medium"
            expected_change = "Prices may increase 10-15% in the next few weeks"
        elif days_until > 14:
            price_trend = "Book soon! Prices tend to rise within 2 weeks of travel."
            urgency = "high"
            expected_change = "Prices typically increase 20-30% in the last 2 weeks"
        else:
            price_trend = "Last minute! Prices are likely at peak. Book immediately."
            urgency = "critical"
            expected_change = "Prices will only increase from here"

        prompt = f"In one sentence, give a price tip for booking travel to {destination} for {dep_date.strftime('%B')}."
        ai_tip = generate_response(prompt, max_tokens=60)

        return {
            "destination": destination,
            "departure_date": departure,
            "days_until_travel": max(0, days_until),
            "price_trend": price_trend,
            "urgency": urgency,
            "expected_change": expected_change,
            "ai_tip": ai_tip,
            "general_tips": [
                "Tuesday & Wednesday are usually cheapest for flights",
                "Book hotels 3-4 weeks in advance for best rates",
                "Use incognito mode to avoid dynamic pricing",
                "Consider flying into alternate airports nearby"
            ]
        }

    def suggest_best_visit_time(self, attraction: str, destination: str) -> dict:
        """Recommend optimal visiting times for an attraction."""
        prompt = f"For visiting {attraction} in {destination}, what is the best time of day to avoid crowds? Reply in 1-2 sentences."
        ai_suggestion = generate_response(prompt, max_tokens=80)

        return {
            "attraction": attraction,
            "destination": destination,
            "recommended_times": self._best_times_to_visit(),
            "ai_suggestion": ai_suggestion,
            "pro_tips": [
                "Arrive at opening time for the shortest waits",
                "Weekday mornings are generally least crowded",
                "Avoid visiting right after lunch (1-3 PM)",
                "Late afternoon (4-5 PM) often has reduced crowds"
            ]
        }

    def _best_times_to_visit(self) -> list:
        """General best visiting time recommendations."""
        return [
            {"time": "6:00 - 8:00 AM", "crowd_level": "Very Low", "recommendation": "Best for photography and peaceful exploration"},
            {"time": "8:00 - 10:00 AM", "crowd_level": "Low", "recommendation": "Great time to visit major attractions"},
            {"time": "10:00 AM - 12:00 PM", "crowd_level": "Moderate", "recommendation": "Crowding begins, still manageable"},
            {"time": "12:00 - 3:00 PM", "crowd_level": "High", "recommendation": "Peak hours, best to take a lunch break"},
            {"time": "3:00 - 5:00 PM", "crowd_level": "Moderate", "recommendation": "Crowds start thinning, good for revisits"},
            {"time": "5:00 - 7:00 PM", "crowd_level": "Low", "recommendation": "Golden hour, great for sunset views"}
        ]
