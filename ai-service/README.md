# 🧠 SmartTrip AI - AI Service (Python/FastAPI)

The **AI Service** is the intelligence core of SmartTrip AI. It leverages **Python** for FastAPI, and **Ollama** for running the efficient **qwen2:0.5b** Large Language Model.

---

## 🛠️ Features & Agents

The service includes **12+ Independent AI Agents**:
- **Planner Agent**: Generates detailed day-by-day itineraries.
- **Scraper Agent**: Real-time prices from Google Hotels/Flights & AbhiBus.
- **Flight & Train Agent**: Live ADS-B aircraft tracking and IRCTC status checks.
- **Mood Agent**: Tailors recommendations based on user sentiment.
- **Orchestrator Agent**: Master agent that coordinates all sub-experts.
- **Weather & Packing Agents**: Smart packing advice based on real-time forecasts.

---

## 🔧 Installation & Setup

### **1. Local AI Setup (Ollama)**
SmartTrip AI uses **Ollama** to run models locally. For maximum speed and low resource usage, we use **qwen2:0.5b** (~350MB).

1.  **Download Ollama**: Visit [ollama.com](https://ollama.com) and download the installer for Windows.
2.  **Install**: Run the installer and ensure Ollama is running (check the system tray).
3.  **Pull the Model**:
    Open your terminal (CMD or PowerShell) and run:
    ```bash
    ollama pull qwen2:0.5b
    ```
4.  **Verify**: You can test it by running `ollama run qwen2:0.5b` and chatting briefly.

### **2. Python Environment Setup**

1.  **Navigate to Directory**:
    ```bash
    cd ai-service
    ```

2.  **Create Virtual Environment** (Highly Recommended):
    ```bash
    python -m venv venv
    # On Windows:
    venv\Scripts\activate
    # On macOS/Linux:
    source venv/bin/activate
    ```

3.  **Install All Requirements**:
    ```bash
    pip install -r requirements.txt
    ```

4.  **Install Playwright Browsers** (Required for live scraping):
    ```bash
    playwright install
    ```

### **3. Run the AI Service**

```bash
python main.py
```
*The service will start at `http://localhost:8000`.*

---

## 🚦 API Endpoints (Highlights)
- `POST /chat`: General AI travel assistant powered by qwen2.
- `POST /generate_itinerary`: Streams day-by-day itinerary plans.
- `POST /search_flights`: Live flight search and ADS-B tracking.
- `POST /ai/advanced-plan`: Master orchestration for full trip documentation.

## 📁 Project Structure
- `agents/`: Python logic for all specialized travel experts.
- `models/`: LLM loader (`tinyllama_loader.py` — currently configured for qwen2).
- `search-agents/`: Playwright-based scripts for live data extraction.
- `main.py`: Main FastAPI entrance.

---
**Note:** Ensure **Ollama** is running before starting the Python server, otherwise the AI assistant will be unavailable.
