"""
SmartTripAI — Search Agents Package
=====================================
Unified module that imports all search agents from the search-agents directory.
Provides a single import point for the main FastAPI application.
"""

import sys
import os

# Add search-agents directory to path so we can import from it
_SEARCH_AGENTS_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "search-agents")
if _SEARCH_AGENTS_DIR not in sys.path:
    sys.path.insert(0, _SEARCH_AGENTS_DIR)

# Import all search agents
from flight_agent import FlightAgent as SearchFlightAgent, AirportDB
from hotel_agent import HotelAgent as SearchHotelAgent
from weather_agent import WeatherAgent as SearchWeatherAgent

# These are available but imported lazily to avoid heavy startup
_bus_agent = None
_rail_agent = None
_restaurant_agent = None
_hospital_agent = None
_shopping_agent = None


def get_bus_agent():
    global _bus_agent
    if _bus_agent is None:
        from bus_agent import BusAgent
        _bus_agent = BusAgent()
    return _bus_agent


def get_rail_agent():
    global _rail_agent
    if _rail_agent is None:
        from rail_agent import RailAgent
        _rail_agent = RailAgent()
    return _rail_agent


def get_restaurant_agent():
    global _restaurant_agent
    if _restaurant_agent is None:
        from restaurant_agent import RestaurantAgent
        _restaurant_agent = RestaurantAgent()
    return _restaurant_agent


def get_hospital_agent():
    global _hospital_agent
    if _hospital_agent is None:
        from hospital_agent import HospitalAgent
        _hospital_agent = HospitalAgent()
    return _hospital_agent


def get_shopping_agent():
    global _shopping_agent
    if _shopping_agent is None:
        from shopping_agent import ShoppingAgent
        _shopping_agent = ShoppingAgent()
    return _shopping_agent


__all__ = [
    "SearchFlightAgent",
    "SearchHotelAgent", 
    "SearchWeatherAgent",
    "AirportDB",
    "get_bus_agent",
    "get_rail_agent",
    "get_restaurant_agent",
    "get_hospital_agent",
    "get_shopping_agent",
]
