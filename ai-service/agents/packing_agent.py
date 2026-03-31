"""
SmartTrip AI Service — Packing Agent
Handles Module 9: Smart Packing & Checklist Generation.
Generates context-aware packing lists based on destination, weather, activities, and trip type.
"""

from models.tinyllama_loader import generate_response


class PackingAgent:
    def generate_packing_list(self, destination: str, weather: str, trip_type: str, days: int, activities: list) -> dict:
        """Generate a comprehensive categorized packing list."""
        activities_str = ", ".join(activities) if activities else "general sightseeing"

        prompt = f"""Create a packing checklist for a {days}-day {trip_type or 'leisure'} trip to {destination}.
Weather conditions: {weather or 'moderate'}.
Activities planned: {activities_str}.

List exactly 20 essential items, organized by category.
Format: Category: Item1, Item2, Item3
Categories: Clothing, Toiletries, Electronics, Documents, Medication, Miscellaneous"""

        response = generate_response(prompt, max_tokens=300)

        # Parse response into categorized items
        items = self._parse_packing_response(response, destination, weather, days)

        return {
            "destination": destination,
            "days": days,
            "packing_list": items,
            "total_items": len(items)
        }

    def suggest_missing_items(self, current_list: list, trip_info: dict) -> list:
        """Suggest items the user might have forgotten based on their existing list."""
        current_items = ", ".join(current_list) if current_list else "nothing yet"
        destination = trip_info.get("destination", "the destination")
        weather = trip_info.get("weather", "moderate")

        prompt = f"""A traveler going to {destination} (weather: {weather}) has packed: {current_items}.
What 5 important items are they likely forgetting? Just list 5 items comma-separated, nothing else."""

        response = generate_response(prompt, max_tokens=100)

        # Parse comma-separated items
        suggestions = [item.strip() for item in response.split(',') if len(item.strip()) > 2]
        if not suggestions:
            suggestions = ["Travel Adapter", "Reusable Water Bottle", "Snacks", "Ziplock Bags", "Portable Umbrella"]

        return suggestions[:5]

    def _parse_packing_response(self, text: str, destination: str, weather: str, days: int) -> list:
        """Parse AI response into structured packing list."""
        items = []

        try:
            lines = [line.strip() for line in text.split('\n') if line.strip()]

            current_category = "misc"
            for line in lines:
                # Check if this line is a category header
                lower_line = line.lower()
                if any(cat in lower_line for cat in ['clothing', 'clothes', 'wear']):
                    current_category = "clothing"
                elif any(cat in lower_line for cat in ['toiletri', 'hygiene', 'personal care']):
                    current_category = "toiletries"
                elif any(cat in lower_line for cat in ['electronic', 'gadget', 'tech']):
                    current_category = "electronics"
                elif any(cat in lower_line for cat in ['document', 'paper', 'id']):
                    current_category = "documents"
                elif any(cat in lower_line for cat in ['medic', 'health', 'first aid']):
                    current_category = "medication"
                elif any(cat in lower_line for cat in ['misc', 'other', 'extra']):
                    current_category = "misc"

                # Extract items from the line (after colon or as list items)
                if ':' in line:
                    item_part = line.split(':', 1)[1]
                    line_items = [i.strip().strip('-•*').strip() for i in item_part.split(',') if len(i.strip()) > 2]
                    for item in line_items:
                        if len(item) > 2 and len(item) < 100:
                            items.append({"item": item, "category": current_category})
                elif line.startswith(('-', '•', '*')) or (len(line) > 1 and line[0].isdigit() and ('.' in line[:3] or ')' in line[:3])):
                    item = line.lstrip('-•*0123456789.) ').strip()
                    if len(item) > 2 and len(item) < 100:
                        items.append({"item": item, "category": self._categorize_item(item) or current_category})
        except Exception as e:
            print(f"Error parsing packing list: {e}")

        # Fallback if parsing failed
        if len(items) < 5:
            items = self._get_default_packing_list(destination, weather, days)

        return items

    def _categorize_item(self, item: str) -> str:
        """Auto-categorize an item based on keywords."""
        lower = item.lower()
        if any(w in lower for w in ['shirt', 'pants', 'jacket', 'dress', 'socks', 'shoes', 'hat', 'coat', 'sweater', 'shorts', 'underwear', 'scarf']):
            return "clothing"
        if any(w in lower for w in ['toothbrush', 'shampoo', 'soap', 'sunscreen', 'deodorant', 'razor', 'moisturizer']):
            return "toiletries"
        if any(w in lower for w in ['charger', 'phone', 'camera', 'laptop', 'adapter', 'powerbank', 'headphones', 'earbuds']):
            return "electronics"
        if any(w in lower for w in ['passport', 'visa', 'ticket', 'id', 'insurance', 'document', 'license', 'itinerary']):
            return "documents"
        if any(w in lower for w in ['medicine', 'pill', 'bandage', 'first aid', 'prescription', 'inhaler', 'pain']):
            return "medication"
        return ""

    def _get_default_packing_list(self, destination: str, weather: str, days: int) -> list:
        """Comprehensive default packing list."""
        items = [
            {"item": "Passport / ID Card", "category": "documents"},
            {"item": "Travel Insurance Documents", "category": "documents"},
            {"item": "Flight / Train Tickets (printed)", "category": "documents"},
            {"item": "Hotel Booking Confirmation", "category": "documents"},
            {"item": "T-Shirts / Tops", "category": "clothing"},
            {"item": "Pants / Shorts", "category": "clothing"},
            {"item": "Comfortable Walking Shoes", "category": "clothing"},
            {"item": "Underwear & Socks", "category": "clothing"},
            {"item": "Light Jacket / Hoodie", "category": "clothing"},
            {"item": "Sleepwear", "category": "clothing"},
            {"item": "Toothbrush & Toothpaste", "category": "toiletries"},
            {"item": "Shampoo & Body Wash (travel size)", "category": "toiletries"},
            {"item": "Sunscreen SPF 50", "category": "toiletries"},
            {"item": "Deodorant", "category": "toiletries"},
            {"item": "Phone Charger & Cable", "category": "electronics"},
            {"item": "Power Bank (10000 mAh+)", "category": "electronics"},
            {"item": "Camera", "category": "electronics"},
            {"item": "Universal Travel Adapter", "category": "electronics"},
            {"item": "Personal Medications", "category": "medication"},
            {"item": "Basic First Aid Kit", "category": "medication"},
            {"item": "Reusable Water Bottle", "category": "misc"},
            {"item": "Day Backpack", "category": "misc"},
            {"item": "Snacks", "category": "misc"},
            {"item": "Umbrella / Rain Poncho", "category": "misc"},
        ]

        # Add weather-specific items
        if weather and any(w in weather.lower() for w in ['cold', 'snow', 'winter']):
            items.append({"item": "Thermal Inner Wear", "category": "clothing"})
            items.append({"item": "Warm Gloves & Beanie", "category": "clothing"})
        elif weather and any(w in weather.lower() for w in ['hot', 'sunny', 'summer']):
            items.append({"item": "Sunglasses", "category": "misc"})
            items.append({"item": "Hat / Cap", "category": "clothing"})

        return items
