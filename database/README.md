# 🗄️ SmartTrip AI - Database Management

This directory contains the central SQL schema for the SmartTrip AI application. The database is built on **MySQL** and manages everything from users and trips to expenses and AI-generated logs.

---

## 🚀 One-Click Setup (XAMPP / phpMyAdmin)

To initialize the database locally, follow these steps:

1.  **Open XAMPP Control Panel**: Ensure XAMPP is installed and running.
2.  **Start Services**: Click **Start** for both **Apache** and **MySQL**.
3.  **Open phpMyAdmin**: Click the **Admin** button next to MySQL (or go to `http://localhost/phpmyadmin`).
4.  **Create Database**:
    - Click **New** in the left sidebar.
    - Name the database: `smarttrip_db`.
    - Click **Create**.
5.  **Import Schema**:
    - Click on the `smarttrip_db` database you just created.
    - Go to the **SQL** tab in the top navigation.
    - Open `database/smarttrip_db.sql` in your text editor.
    - **Copy** all the SQL code and **Paste** it into the SQL editor box in phpMyAdmin.
    - Click **Go** to execute the script.

---

## 📂 Key Files
- `smarttrip_db.sql`: The complete database dump including table structures and initial data.

## 📊 Core Tables
- `users`: Stores user credentials, hashed passwords, and OTP verification status.
- `trips`: Stores trip details like destination, dates, and budget.
- `expenses`: Tracks spending and categorizes costs.
- `bookings`: Stores flight, train, and hotel booking references.
- `itineraries`: Stores AI-generated day-by-day travel plans.

## 🔧 Database Configuration
Ensure your `backend/.env` file matches these settings:
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=smarttrip_db
```

---
**Note:** If you are using a different MySQL setup (like Workbench or CLI), you can simply run:
`mysql -u root -p smarttrip_db < smarttrip_db.sql` (after creating the database).
