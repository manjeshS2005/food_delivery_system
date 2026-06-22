# 🍔 NutriDeliver — AI-Based Food Delivery & Nutrition Recommendation System

An AI-powered food delivery web application that provides personalized meal recommendations based on mood, calorie needs, protein requirements, and nutritional deficiencies.

## 🛠️ Tech Stack
- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express.js
- **Database:** MySQL (MySQL Workbench)

## ✨ Features
- 🤖 AI-based meal recommendations (mood, calories, protein, deficiencies)
- 📊 BMI calculator & daily nutrition target calculation
- 🔥 Real-time calorie & nutrition tracking in cart
- 📈 Health dashboard with weekly intake trends
- 👤 4 user roles: Customer, Restaurant Owner, Delivery Agent, Admin
- 🔐 Secure authentication with encrypted passwords
- 📦 Order placement, tracking & history

## 🚀 Setup & Run

```bash
# 1. Clone the repo
git clone https://github.com/YOUR_USERNAME/food_delivery.git
cd food_delivery

# 2. Install dependencies
npm install

# 3. Configure database
# Create a .env file with:
# DB_HOST=localhost
# DB_USER=root
# DB_PASSWORD=your_mysql_password
# DB_NAME=food_delivery_db
# SESSION_SECRET=your_secret_key
# PORT=3000

# 4. Setup database (creates tables + sample data)
node config/setup-db.js

# 5. Start the server
node server.js

# 6. Open in browser
# http://localhost:3000
```

## 🔑 Default Login Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@fooddelivery.com | admin123 |
| Customer | manjesh@email.com | user123 |
| Restaurant | owner@email.com | rest123 |
| Delivery | delivery@email.com | delivery123 |

## 📁 Project Structure
```
food_delivery/
├── server.js                 # Express server
├── config/
│   ├── db.js                 # MySQL connection pool
│   └── setup-db.js           # Database setup + sample data
├── routes/
│   ├── auth.js               # Login, register, logout
│   ├── restaurants.js        # Restaurant listing & reviews
│   ├── menu.js               # Menu items & search
│   ├── cart.js                # Cart with nutrition tracking
│   ├── orders.js              # Order placement & tracking
│   ├── users.js               # Profile, BMI, health dashboard
│   ├── ai.js                  # AI recommendation engine
│   ├── admin.js               # Admin management
│   ├── delivery.js            # Delivery agent module
│   └── restaurant-owner.js   # Restaurant owner module
└── public/
    ├── css/style.css          # Dark theme design system
    ├── js/app.js              # Shared utilities
    └── *.html                 # All frontend pages
```

## 👥 Team 8 — Cambridge Institute of Technology
1. BUKKA ROHITH REDDY (1CD23CS031)
2. HARI SURYA LS (1CD23CS049)
3. L. CHANDAN PRASAD REDDY (1CD23CS079)
4. MANJESH S (1CD23CS089)
5. PUNEETH S (1CD23CS124)
