const express = require('express');
const router = express.Router();
const db = require('../config/db');

function requireAdmin(req, res, next) {
    if (!req.session.user || req.session.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Admin access required.' });
    }
    next();
}

// Dashboard stats
router.get('/stats', requireAdmin, async (req, res) => {
    try {
        const [users] = await db.query('SELECT COUNT(*) as count FROM users');
        const [restaurants] = await db.query('SELECT COUNT(*) as count FROM restaurants');
        const [orders] = await db.query('SELECT COUNT(*) as count FROM orders');
        const [revenue] = await db.query("SELECT COALESCE(SUM(total_amount),0) as total FROM orders WHERE payment_status='paid'");
        const [recentOrders] = await db.query(`SELECT o.*, u.name as user_name, r.name as restaurant_name FROM orders o JOIN users u ON o.user_id = u.id JOIN restaurants r ON o.restaurant_id = r.id ORDER BY o.ordered_at DESC LIMIT 10`);
        const [ordersByStatus] = await db.query('SELECT status, COUNT(*) as count FROM orders GROUP BY status');
        res.json({ success: true, stats: { totalUsers: users[0].count, totalRestaurants: restaurants[0].count, totalOrders: orders[0].count, totalRevenue: revenue[0].total }, recentOrders, ordersByStatus });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Get all users
router.get('/users', requireAdmin, async (req, res) => {
    try {
        const [users] = await db.query('SELECT id, name, email, phone, role, created_at FROM users ORDER BY created_at DESC');
        res.json({ success: true, users });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Delete user (with confirmation required on frontend)
router.delete('/users/:id', requireAdmin, async (req, res) => {
    try {
        if (parseInt(req.params.id) === req.session.user.id) {
            return res.status(400).json({ success: false, message: 'Cannot delete your own account.' });
        }
        await db.query('DELETE FROM users WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: 'User deleted.' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Get all orders (admin)
router.get('/orders', requireAdmin, async (req, res) => {
    try {
        const [orders] = await db.query(`SELECT o.*, u.name as user_name, r.name as restaurant_name FROM orders o JOIN users u ON o.user_id = u.id JOIN restaurants r ON o.restaurant_id = r.id ORDER BY o.ordered_at DESC`);
        res.json({ success: true, orders });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Update order status
router.put('/orders/:id/status', requireAdmin, async (req, res) => {
    try {
        const { status } = req.body;
        await db.query('UPDATE orders SET status = ? WHERE id = ?', [status, req.params.id]);
        if (status === 'delivered') {
            await db.query('UPDATE orders SET delivered_at = NOW() WHERE id = ?', [req.params.id]);
        }
        res.json({ success: true, message: 'Order status updated.' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Get all restaurants (admin)
router.get('/restaurants', requireAdmin, async (req, res) => {
    try {
        const [restaurants] = await db.query('SELECT * FROM restaurants ORDER BY created_at DESC');
        res.json({ success: true, restaurants });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Delete restaurant
router.delete('/restaurants/:id', requireAdmin, async (req, res) => {
    try {
        await db.query('DELETE FROM restaurants WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: 'Restaurant deleted.' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;
