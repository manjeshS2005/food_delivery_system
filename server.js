const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET || 'food_delivery_secret',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: false,
        maxAge: 10 * 60 * 1000 // 10 minutes inactivity timeout as per SRS
    }
}));

// Make session data available to all routes
app.use((req, res, next) => {
    // Refresh session on activity
    if (req.session.user) {
        req.session.touch();
    }
    next();
});

// API Routes
const authRoutes = require('./routes/auth');
const restaurantRoutes = require('./routes/restaurants');
const menuRoutes = require('./routes/menu');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/orders');
const userRoutes = require('./routes/users');
const aiRoutes = require('./routes/ai');
const adminRoutes = require('./routes/admin');
const deliveryRoutes = require('./routes/delivery');
const restaurantOwnerRoutes = require('./routes/restaurant-owner');
const gpsRoutes = require('./routes/gps');

app.use('/api/auth', authRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/users', userRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/delivery', deliveryRoutes);
app.use('/api/restaurant-owner', restaurantOwnerRoutes);
app.use('/api/gps', gpsRoutes);

// Serve frontend pages
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));
app.get('/register', (req, res) => res.sendFile(path.join(__dirname, 'public', 'register.html')));
app.get('/restaurants', (req, res) => res.sendFile(path.join(__dirname, 'public', 'restaurants.html')));
app.get('/menu/:id', (req, res) => res.sendFile(path.join(__dirname, 'public', 'menu.html')));
app.get('/cart', (req, res) => res.sendFile(path.join(__dirname, 'public', 'cart.html')));
app.get('/checkout', (req, res) => res.sendFile(path.join(__dirname, 'public', 'checkout.html')));
app.get('/orders', (req, res) => res.sendFile(path.join(__dirname, 'public', 'orders.html')));
app.get('/profile', (req, res) => res.sendFile(path.join(__dirname, 'public', 'profile.html')));
app.get('/dashboard', (req, res) => res.sendFile(path.join(__dirname, 'public', 'dashboard.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));
app.get('/ai-recommend', (req, res) => res.sendFile(path.join(__dirname, 'public', 'ai-recommend.html')));
app.get('/delivery-dashboard', (req, res) => res.sendFile(path.join(__dirname, 'public', 'delivery-dashboard.html')));
app.get('/restaurant-dashboard', (req, res) => res.sendFile(path.join(__dirname, 'public', 'restaurant-dashboard.html')));
app.get('/track-order/:id', (req, res) => res.sendFile(path.join(__dirname, 'public', 'track-order.html')));

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ success: false, message: 'Internal server error' });
});

const server = app.listen(PORT, () => {
    console.log(`\n🍔 Food Delivery System running at http://localhost:${PORT}`);
    console.log(`📋 Admin panel at http://localhost:${PORT}/admin`);
    console.log(`🤖 AI Recommendations at http://localhost:${PORT}/ai-recommend\n`);
});

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.log(`\n⚠️  Port ${PORT} is busy. Killing old process and retrying...\n`);
        const { execSync } = require('child_process');
        try {
            execSync(`npx -y kill-port ${PORT}`, { stdio: 'ignore' });
        } catch (e) {
            try { execSync(`taskkill /F /IM node.exe`, { stdio: 'ignore' }); } catch (e2) {}
        }
        setTimeout(() => {
            app.listen(PORT, () => {
                console.log(`\n🍔 Food Delivery System running at http://localhost:${PORT}`);
                console.log(`📋 Admin panel at http://localhost:${PORT}/admin`);
                console.log(`🤖 AI Recommendations at http://localhost:${PORT}/ai-recommend\n`);
            });
        }, 2000);
    } else {
        console.error('Server error:', err);
    }
});
