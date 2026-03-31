"""
SmartTrip AI Service — Analyst Agent
Handles financial calculations, categorizations, and trip analysis.
"""

import json
from models.tinyllama_loader import generate_response
import re

class AnalystAgent:
    def categorize_expense(self, text: str) -> dict:
        """
        Takes raw text (like 'Spent 540 on lunch at beach') and returns JSON category and amount.
        Uses TinyLlama with regex fallback.
        """
        # 1. Try TinyLlama for smart extraction
        prompt = f"""
        Extract travel expense details from this text: "{text}"
        Return ONLY a JSON object with these EXACT keys:
        - "amount": number
        - "category": one of [Food, Transport, Accommodation, Shopping, Activities, Health, Misc]
        - "currency": string (default "₹")
        - "merchant": place/item name
        
        Example: {{"amount": 540, "category": "Food", "currency": "₹", "merchant": "Beach Shack"}}
        """
        
        try:
            res_text = generate_response(prompt, max_tokens=120)
            # Find JSON in the response
            match = re.search(r'\{.*\}', res_text, re.DOTALL)
            if match:
                data = json.loads(match.group(0))
                # Validate and normalize
                allowed = ['Food', 'Transport', 'Accommodation', 'Shopping', 'Activities', 'Health', 'Misc']
                cat = str(data.get("category", "Misc")).capitalize()
                if cat not in allowed:
                    # Inner mapping for common variations
                    m = cat.lower()
                    if "eat" in m or "dine" in m or "food" in m: cat = "Food"
                    elif "stay" in m or "hotel" in m: cat = "Accommodation"
                    elif "travel" in m or "taxi" in m or "flight" in m: cat = "Transport"
                    else: cat = "Misc"
                
                return {
                    "amount": float(data.get("amount", 0)),
                    "category": cat,
                    "currency": data.get("currency", "₹"),
                    "merchant": data.get("merchant", text[:30]),
                    "description": text
                }
        except Exception as e:
            print(f"[AnalystAgent] Llama extraction failed: {e}")

        # 2. Heuristic/Regex Fallback
        amount = 0.0
        match = re.search(r'[\$₹]?\s*(\d+(\.\d+)?)', text)
        if match: amount = float(match.group(1))

        category = 'Misc'
        low = text.lower()
        if any(w in low for w in ['eat', 'food', 'starbucks', 'dinner', 'lunch', 'breakfast', 'restaurant', 'cafe']):
            category = 'Food'
        elif any(w in low for w in ['uber', 'taxi', 'flight', 'bus', 'train', 'gas', 'ticket', 'petrol']):
            category = 'Transport'
        elif any(w in low for w in ['hotel', 'stay', 'airbnb', 'motel', 'resort']):
            category = 'Accommodation'
        elif any(w in low for w in ['shirt', 'gift', 'souvenir', 'mall', 'buy', 'shop', 'purchased']):
            category = 'Shopping'
        elif any(w in low for w in ['museum', 'tour', 'guide', 'park', 'entrance', 'ticket']):
            category = 'Activities'

        return {
            "amount": amount,
            "category": category,
            "currency": "₹" if "₹" in text or "rs" in text.lower() else ("$" if "$" in text else "₹"),
            "merchant": text[:30],
            "description": text
        }
    
    def analyze_spending(self, expenses: list) -> str:
        """
        Generate a personalized insight based on past expenses.
        """
        if not expenses:
            return "You haven't logged any expenses yet! Start tracking to get insights."
            
        total = sum(e.get('amount', 0) for e in expenses)
        
        prompt = f"The user just spent a total of ${total} on a trip. Provide one short, encouraging sentence of financial insight for a traveler."
        response = generate_response(prompt, max_tokens=50)
        return response
