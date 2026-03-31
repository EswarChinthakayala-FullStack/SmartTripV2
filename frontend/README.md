# 🛳️ SmartTrip AI - Frontend (React/Vite)

The **Frontend** of SmartTrip AI is a modern, high-performance web application designed to provide a premium and fluid travel planning experience. Built with **React 19** and **Vite**, it offers near-instant loading times and beautiful, animated interfaces.

---

## 🛠️ Technology Stack

- **Framework**: [React 19](https://react.dev/) + [Vite](https://vitejs.dev/) for ultra-fast performance.
- **Styling**: [TailwindCSS](https://tailwindcss.com/) for a utility-first, modern design system.
- **UI Components**: [Radix UI](https://www.radix-ui.com/) primitives for high-performance and accessible components (Dialogs, Selects, Tabs, etc.).
- **Animations**: [Framer Motion](https://www.framer.com/motion/) for fluid state transitions and entry animations.
- **Icons**: [Lucide React](https://lucide.dev/) for clean, scalable iconography.
- **Maps**: [MapLibre GL](https://maplibre.org/) for interactive geographical visualizations.
- **Data Fetching**: [Axios](https://axios-http.com/) for reliable communication with the Backend and AI Service.
- **State Management**: React Context API for managing User Auth, Trip State, and Preferences.

---

## 🌟 Key Features & Pages

The frontend consists of **25+ sophisticated pages**, including:

### **1. AI Itinerary Planner (`/planner`)**
- A conversational interface to generate multi-day day-by-day travel plans.
- Dynamic data visualization for places, costs, and routes.
- Advanced "Itinerary View" with interactive maps and budget breakdowns.

### **2. Booking Hub (`/bookings`)**
- **Flight Explorer**: Search for flights with real-time ADS-B aircraft tracking.
- **Train Explorer**: IRCTC status checks and seat availability visualizations.
- **Hotel Explorer**: Live scraping of prices and amenities for destinations.
- **Hospital/Safety Explorer**: Find nearby emergency services and safety protocols.

### **3. Smart Expenses & Analytics (`/expenses`)**
- Track spending against your budget in real-time.
- Interactive charts (using Recharts) for category-wise analysis.
- Group trip expensing for collaborative budgeting.

### **4. Real-time Assistant (`/assistant`)**
- Persistent AI chatbot powered by the Python core to answer travel queries.

---

## 🔧 Installation & Setup

1.  **Navigate to Directory**:
    ```bash
    cd frontend
    ```

2.  **Install Dependencies**:
    ```bash
    npm install
    ```

3.  **Run Development Server**:
    ```bash
    npm run dev
    ```
    *The app will be available at `http://localhost:5173`.*

4.  **Production Build**:
    ```bash
    npm run build
    ```

---

## 📁 Project Structure

```text
frontend/
├── src/
│   ├── components/     # Reusable UI components (Buttons, Modals, Cards)
│   ├── pages/          # Full page components (Dashboard, Planner, etc.)
│   ├── context/        # React Context providers (AuthContext, TripContext)
│   ├── api.js          # Central Axios configuration for API calls
│   ├── App.jsx         # Main router and layout management
│   ├── main.jsx        # App entry point
│   └── index.css       # Global Tailwind and premium styling tokens
├── tailwind.config.js  # Design system and theme configuration
└── vite.config.js      # Build and dev server settings
```

---

## 🔒 Authentication Integration
The frontend securely handles JWT tokens and stores them for persistent sessions. All protected routes automatically redirect to the Login page if no valid session is found.

---
**Note:** Ensure the **Backend** (Node.js) is running at `http://localhost:5000` for the application to fetch data correctly.
