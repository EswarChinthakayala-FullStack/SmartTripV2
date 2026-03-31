# 🚀 SmartTrip AI - Backend (Node.js/Express)

The **Backend** of SmartTrip AI is a robust, production-ready Node.js API server. It acts as the central coordinator, managing the application's business logic, user security, and data persistence while proxying complex AI requests to the Python service.

---

## 🛠️ Core Technology Stack

- **Runtime**: [Node.js](https://nodejs.org/) (v18+)
- **Framework**: [Express.js](https://expressjs.com/) (v5.x for modern promise handling)
- **Database**: [MySQL](https://www.mysql.com/) with high-performance connection pooling via `mysql2/promise`.
- **Security**: 
  - **Auth**: [JSON Web Tokens (JWT)](https://jwt.io/) for stateless session management.
  - **Hashing**: [bcryptjs](https://www.npmjs.com/package/bcryptjs) for secure password storage.
  - **OTP**: Custom email-based 6-digit One-Time Password verification.
- **Communication**: [Axios](https://axios-http.com/) for inter-service communication with the Python AI Service.
- **Email**: [Nodemailer](https://nodemailer.com/) for automated verification and reset emails.

---

## 🔧 Installation & Setup

1.  **Navigate to Directory**:
    ```bash
    cd backend
    ```

2.  **Install Dependencies**:
    ```bash
    npm install
    ```

3.  **Configure Environment**:
    Create a `.env` file in the root of the `backend/` directory:
    ```env
    PORT=5000
    DB_HOST=localhost
    DB_USER=root
    DB_PASSWORD=
    DB_NAME=smarttrip_db
    JWT_SECRET=your_unique_jwt_secret_key
    AI_SERVICE_URL=http://localhost:8000
    
    # Optional: Email (Nodemailer)
    # EMAIL_SERVICE=gmail
    # EMAIL_USER=your_email@gmail.com
    # EMAIL_PASS=your_app_password
    ```

4.  **Run Development Server**:
    ```bash
    npm run dev
    ```
    *The API will be available at `http://localhost:5000`.*

---

## 🚦 API Endpoints Guide

### **1. Authentication (`/api/auth`)**
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/send-otp` | Sends a 6-digit code to a Gmail address. |
| `POST` | `/verify-otp` | Validates the OTP for registration. |
| `POST` | `/register` | Completes user signup (requires cap/small/special password). |
| `POST` | `/login` | Authenticates user; triggers OTP if email not verified. |
| `POST` | `/forgot-password` | Initiates the secure password reset flow. |
| `GET` | `/profile` | **[Auth]** Fetches user profile and preferences. |

### **2. Trip Management (`/api/trip`)**
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/create` | **[Auth]** Initializes a new trip entry. |
| `GET` | `/all` | **[Auth]** Fetches all trips for the logged-in user. |
| `GET` | `/:id` | **[Auth]** Fetches detailed data for a specific trip. |

### **3. AI Orchestration (`/api/ai`)**
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/generate-plan` | Proxies request to Python service for itinerary logic. |
| `POST` | `/analyze-expense` | Uses LLM to categorize typed expense messages. |

---

## 🔒 Security Features

1.  **OTP Enforcement**:
    - Only `@gmail.com` addresses are accepted.
    - Full names must not contain numbers.
    - Password requirements: 8+ characters, lowercase, uppercase, number, and special character.
2.  **JWT Middleware**:
    - All sensitive routes (Trips, Expenses, Profiles) are protected by a JWT bearer token strategy.
3.  **SQL Protection**:
    - Uses prepared statements via `mysql2` to prevent SQL Injection attacks.

---

## 📁 Project Structure

```text
backend/
├── config/             # Database connection & pooling logic
├── middleware/         # authentication & error handlers
├── routes/             # Express routers for each module
├── utils/              # mailer, OTP generators, and helpers
├── .env                # Secret environment variables
├── .env.example        # Template for public sharing
└── app.js              # Server entry point
```

---
**Note:** Ensure the **SmartTrip AI Service** (Python) is running at the address specified in your `.env` for AI features to function.
