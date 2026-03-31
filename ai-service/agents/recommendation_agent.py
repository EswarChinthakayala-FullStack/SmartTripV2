from models.tinyllama_loader import generate_response
from typing import List, Dict, Any

class RecommendationAgent:
    def get_recommendations(self, location: str, category: str, preferences: List[str] = []) -> List[Dict[str, Any]]:
        """
        Uses AI to generate situational recommendations for restaurants, hidden gems, or safety tips.
        """
        pref_str = ", ".join(preferences) if preferences else "general interest"
        
        prompt = f"""You are a professional travel guide in {location}.
Category: {category}
User Interests: {pref_str}

Provide 3 specific, real-world recommendations for {location} that match the category and interests. 
For each, provide:
1. Name: A real place or specific activity.
2. Description: 1-2 sentences explain why it's great and how it fits the user.

Format:
1. Name: [Name] | Description: [Description]
2. Name: [Name] | Description: [Description]
3. Name: [Name] | Description: [Description]"""

        print(f"[Recommendation] Generating {category} for {location}...")
        ai_text = generate_response(prompt, max_tokens=300)
        
        recommendations = []
        for line in ai_text.split('\n'):
            line = line.strip()
            if not line or not any(line.startswith(prefix) for prefix in ["1.", "2.", "3.", "1)", "2)", "3)"]):
                continue
                
            try:
                # Attempt structured parse
                clean_line = line[line.find(".")+1:].strip() if "." in line else line[line.find(")")+1:].strip()
                if "|" in clean_line:
                    name_part, desc_part = clean_line.split("|", 1)
                    name = name_part.replace("Name:", "").strip()
                    desc = desc_part.replace("Description:", "").strip()
                    recommendations.append({"title": name, "description": desc})
                else:
                    # Fallback for simple lines
                    recommendations.append({"title": clean_line[:50], "description": clean_line})
            except:
                continue

        # Final fallback if parsing failed completely
        if not recommendations:
            recommendations = [
                {"title": f"Classic {category.title()} Experience", "description": f"Enjoy the best of {location} centered around {category} and {pref_str}."}
            ]
            
        return recommendations[:3]
