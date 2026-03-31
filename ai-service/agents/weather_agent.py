import requests
import os
import datetime
from models.tinyllama_loader import generate_response

class WeatherAgent:
    def get_weather(self, location: str) -> dict:
        """Get current weather for a location. Returns standardized format for frontend."""
        lat, lon = self._get_coords(location)
        if lat is None or lon is None:
            return self._mock_weather(location)
            
        try:
            r = requests.get("https://api.open-meteo.com/v1/forecast", params={
                "latitude": lat, "longitude": lon,
                "current": ["temperature_2m", "relative_humidity_2m", "apparent_temperature", "weather_code", "wind_speed_10m", "wind_direction_10m"],
                "timezone": "auto"
            }, timeout=10)
            
            if r.status_code == 200:
                data = r.json()
                curr = data.get("current", {})
                code = curr.get("weather_code", 0)
                desc, icon = self._get_wmo_details(code)
                
                return {
                    "location": location,
                    "temp": curr.get("temperature_2m"),
                    "temperature": curr.get("temperature_2m"),
                    "feels": curr.get("apparent_temperature"),
                    "feels_like": curr.get("apparent_temperature"),
                    "humidity": curr.get("relative_humidity_2m"),
                    "description": desc,
                    "desc": desc,
                    "icon": icon,
                    "wind": curr.get("wind_speed_10m"),
                    "wind_speed": curr.get("wind_speed_10m"),
                    "wind_dir": self._get_wind_direction(curr.get("wind_direction_10m", 0)),
                    "uv": 5, # Open-meteo current doesn't always have it, default to safe 5
                    "weather_code": code,
                    "source": "open-meteo"
                }
        except Exception as e:
            print(f"Weather Agent Error: {e}")

        return self._mock_weather(location)

    def _get_wmo_details(self, code):
        WMO_MAP = {
            0:("Clear Sky","☀️"), 1:("Mainly Clear","🌤️"), 2:("Partly Cloudy","⛅"), 3:("Overcast","☁️"),
            45:("Fog","🌫️"), 48:("Icy Fog","🌫️"), 51:("Light Drizzle","🌦️"), 53:("Drizzle","🌦️"),
            55:("Dense Drizzle","🌧️"), 61:("Slight Rain","🌧️"), 63:("Moderate Rain","🌧️"), 65:("Heavy Rain","🌧️"),
            80:("Showers","🌦️"), 81:("Heavy Showers","🌧️"), 82:("Violent Showers","⛈️"), 95:("Thunderstorm","⛈️"),
        }
        return WMO_MAP.get(code, ("Moderate Weather", "🌡️"))

    def _get_wind_direction(self, deg):
        directions = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"]
        return directions[round((deg or 0)/22.5)%16]

    def _get_coords(self, location: str):
        try:
            r = requests.get(
                "https://nominatim.openstreetmap.org/search",
                params={"q": location, "format": "json", "limit": 1},
                headers={"User-Agent": "SmartTripAI/3.0"},
                timeout=5
            )
            data = r.json()
            if data:
                return float(data[0]["lat"]), float(data[0]["lon"])
        except Exception:
            pass
        return None, None

    def get_forecast(self, location: str, days: int = 5) -> dict:
        """Get multi-day forecast using Open-Meteo."""
        lat, lon = self._get_coords(location)
        if lat is None or lon is None:
            return {"daily": {"weather_code": [0]*days, "precipitation_probability_max": [0]*days}}
            
        try:
            r = requests.get("https://api.open-meteo.com/v1/forecast", params={
                "latitude": lat, "longitude": lon,
                "daily": ["weather_code", "temperature_2m_max", "temperature_2m_min", "precipitation_probability_max", "uv_index_max", "sunrise", "sunset", "showers_sum", "snowfall_sum"],
                "forecast_days": min(days, 16), "timezone": "auto"
            }, timeout=10)
            if r.status_code == 200:
                return r.json()
        except Exception as e:
            print(f"Forecast error: {e}")
            
        return {"daily": {"weather_code": [0]*days, "precipitation_probability_max": [0]*days}}

    def generate_weather_advisory(self, weather_data: dict, trip_activities: list = []) -> str:
        """Generate a smart travel advisory based on weather conditions."""
        temp = weather_data.get("temp", 25)
        desc = weather_data.get("desc", "moderate weather")
        location = weather_data.get("location", "the destination")
        
        code = weather_data.get("weather_code", 0)
        if code in (0, 1, 2):
            base_advice = "The weather is looking beautiful! Perfect for outdoor sightseeing and beach visits."
        elif code >= 80 or code in (65, 63):
            base_advice = "Expect some rain. It's a great time to explore indoor museums, galleries, or enjoy a cozy local cafe."
        else:
            base_advice = "The weather is mixed. A light jacket or umbrella would be wise for your outdoor plans."

        prompt = f"Travel Advice for {location}: Weather is {desc}, {temp}°C. Give a 1-sentence pro tip for a traveler there."
        ai_tip = generate_response(prompt, max_tokens=60)
        
        return f"{base_advice} {ai_tip}"

    def should_reschedule(self, weather_data: dict) -> dict:
        """Determine if weather conditions warrant rescheduling."""
        desc = weather_data.get("desc", "").lower()
        temp = weather_data.get("temp", 25)
        code = weather_data.get("weather_code", 0)

        should_change = False
        reason = ""
        severity = "low"

        if code in (95, 96, 99, 82, 65):
            should_change = True
            reason = f"Severe weather ({desc}) detected. We recommend moving outdoor activities to another day."
            severity = "critical"
        elif code in (80, 81, 63, 61, 55):
            should_change = True
            reason = f"Rainy weather ({desc}). Consider swapping outdoor treks for indoor cultural visits."
            severity = "medium"
        elif temp > 40:
            should_change = True
            reason = f"Extreme heat ({temp}°C). Stay hydrated and avoid walking tours between 12 PM and 4 PM."
            severity = "high"

        return {
            "should_reschedule": should_change,
            "reason": reason,
            "severity": severity,
            "weather": desc
        }

    def _mock_weather(self, location: str) -> dict:
        return {
            "location": location,
            "temp": 24.5,
            "temperature": 24.5,
            "feels": 26.0,
            "feels_like": 26.0,
            "humidity": 55,
            "description": "Partly Cloudy",
            "desc": "Partly Cloudy",
            "icon": "⛅",
            "wind": 4.2,
            "wind_dir": "NE",
            "uv": 5,
            "weather_code": 2,
            "source": "mock"
        }
