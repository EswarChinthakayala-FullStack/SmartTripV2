import requests
import json
import os
import psutil
import time

# Configuration
# qwen2:0.5b is extremely small (~350MB) and very fast.
OLLAMA_URL = os.environ.get("OLLAMA_SERVICE_URL", "http://localhost:11434/api/chat")
OLLAMA_BASE = OLLAMA_URL.replace("/api/chat", "")
MODEL_NAME = "qwen2:0.5b" 

def load_model():
    """Verify Ollama connection."""
    try:
        check_res = requests.get(OLLAMA_BASE, timeout=3)
        return check_res.status_code == 200
    except:
        return False

def generate_response(prompt: str, max_tokens: int = 2048, history: list = None) -> str:
    """Generate a response using Ollama's Chat API with immediate RAM unloading."""
    
    messages = [
        {"role": "system", "content": "You are SmartTrip AI, an elite travel concierge. Never provide brief or short answers. Always provide comprehensive, detailed, and high-quality travel insights with multiple paragraphs and well-structured markdown."},
    ]

    if history:
        for msg in history[-5:]:
            role = "user" if (msg.get("role") == "user" or msg.get("sender") == "user") else "assistant"
            messages.append({"role": role, "content": msg.get("text", "")})

    messages.append({"role": "user", "content": prompt})

    try:
        start_gen = time.time()
        payload = {
            "model": MODEL_NAME,
            "messages": messages,
            "stream": False,
            "keep_alive": 0, # Forces model out of RAM immediately after use
            "options": {
                "num_predict": max_tokens,
                "temperature": 0.7,
                "top_p": 0.9
            }
        }
        
        response = requests.post(OLLAMA_URL, json=payload, timeout=120)
        response.raise_for_status()
        
        data = response.json()
        content = data["message"]["content"]
        
        # Performance metrics from Ollama
        prompt_tokens = data.get("prompt_eval_count", 0)
        gen_tokens = data.get("eval_count", 0)
        total_dur_ns = data.get("total_duration", 0)
        total_dur_s = total_dur_ns / 1_000_000_000 if total_dur_ns else (time.time() - start_gen)
        
        tps = gen_tokens / total_dur_s if total_dur_s > 0 else 0
        
        print(f"⚡ [Ollama] Stats: {prompt_tokens} prompt + {gen_tokens} gen tokens")
        print(f"⚡ [Ollama] Speed: {tps:.1f} tokens/s (Total: {total_dur_s:.2f}s)")
        
        return content
        
    except Exception as e:
        print(f"❌ Ollama error: {e}")
        return f"I'm having trouble connecting to my local AI brain. Please ensure Ollama is running. Error: {str(e)}"

def get_model_status():
    """Check if Ollama is accessible."""
    try:
        res = requests.get("http://localhost:11434/api/tags", timeout=2)
        models = res.json().get("models", [])
        return {
            "model_name": MODEL_NAME,
            "loaded_in_ollama": any(m["name"].startswith(MODEL_NAME) for m in models),
            "device": "Ollama Service (keep_alive: 0)",
            "available_models": [m["name"] for m in models]
        }
    except:
        return {"loaded": False, "device": "Disconnected"}
