const express = require('express');
const router = express.Router();
const db = require('../config/db');

function requireRestaurant(req, res, next) {
    if (!req.session.user || req.session.user.role !== 'restaurant') {
        return res.status(403).json({ success: false, message: 'Restaurant owner access required.' });
    }
    next();
}

// Get restaurant owner's restaurants
router.get('/my-restaurants', requireRestaurant, async (req, res) => {
    try {
        const [restaurants] = await db.query('SELECT * FROM restaurants WHERE owner_id = ?', [req.session.user.id]);
        res.json({ success: true, restaurants });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Get incoming orders for owner's restaurants
router.get('/orders', requireRestaurant, async (req, res) => {
    try {
        const [orders] = await db.query(
            `SELECT o.*, u.name as customer_name, u.phone as customer_phone, r.name as restaurant_name
             FROM orders o JOIN users u ON o.user_id = u.id JOIN restaurants r ON o.restaurant_id = r.id
             WHERE r.owner_id = ? ORDER BY o.ordered_at DESC`,
            [req.session.user.id]
        );
        for (let order of orders) {
            const [items] = await db.query(
                `SELECT oi.*, mi.name FROM order_items oi JOIN menu_items mi ON oi.menu_item_id = mi.id WHERE oi.order_id = ?`,
                [order.id]
            );
            order.items = items;
        }
        res.json({ success: true, orders });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Update order status (confirm, preparing)
router.put('/orders/:id/status', requireRestaurant, async (req, res) => {
    try {
        const { status } = req.body;
        const allowed = ['confirmed', 'preparing', 'cancelled'];
        if (!allowed.includes(status)) return res.status(400).json({ success: false, message: 'Invalid status.' });
        await db.query('UPDATE orders SET status = ? WHERE id = ?', [status, req.params.id]);
        res.json({ success: true, message: 'Order status updated!' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Get menu items for owner's restaurant
router.get('/menu/:restaurantId', requireRestaurant, async (req, res) => {
    try {
        const [items] = await db.query(
            'SELECT * FROM menu_items WHERE restaurant_id = ? ORDER BY category, name',
            [req.params.restaurantId]
        );
        res.json({ success: true, items });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Add menu item
router.post('/menu', requireRestaurant, async (req, res) => {
    try {
        const { restaurant_id, name, description, price, category, calories, protein, carbs, fat, fiber, is_vegetarian, mood_tags } = req.body;
        const [result] = await db.query(
            `INSERT INTO menu_items (restaurant_id, name, description, price, category, calories, protein, carbs, fat, fiber, is_vegetarian, mood_tags)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [restaurant_id, name, description, price, category, calories || 0, protein || 0, carbs || 0, fat || 0, fiber || 0, is_vegetarian || false, mood_tags || '']
        );
        res.json({ success: true, message: 'Menu item added!', id: result.insertId });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Update menu item
router.put('/menu/:id', requireRestaurant, async (req, res) => {
    try {
        const { name, description, price, category, calories, protein, carbs, fat, fiber, is_vegetarian, is_available, mood_tags } = req.body;
        await db.query(
            `UPDATE menu_items SET name=?, description=?, price=?, category=?, calories=?, protein=?, carbs=?, fat=?, fiber=?, is_vegetarian=?, is_available=?, mood_tags=? WHERE id=?`,
            [name, description, price, category, calories, protein, carbs, fat, fiber, is_vegetarian, is_available, mood_tags, req.params.id]
        );
        res.json({ success: true, message: 'Menu item updated!' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Delete menu item
router.delete('/menu/:id', requireRestaurant, async (req, res) => {
    try {
        await db.query('DELETE FROM menu_items WHERE id = ?', [req.params.id]);
        res.json({ success: true, message: 'Menu item deleted.' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Restaurant stats
router.get('/stats', requireRestaurant, async (req, res) => {
    try {
        const [restaurants] = await db.query('SELECT id FROM restaurants WHERE owner_id = ?', [req.session.user.id]);
        const rIds = restaurants.map(r => r.id);
        if (rIds.length === 0) return res.json({ success: true, stats: { totalOrders: 0, revenue: 0, menuItems: 0, avgRating: 0 } });
        const placeholders = rIds.map(() => '?').join(',');
        const [orders] = await db.query(`SELECT COUNT(*) as count FROM orders WHERE restaurant_id IN (${placeholders})`, rIds);
        const [revenue] = await db.query(`SELECT COALESCE(SUM(total_amount),0) as total FROM orders WHERE restaurant_id IN (${placeholders}) AND payment_status='paid'`, rIds);
        const [items] = await db.query(`SELECT COUNT(*) as count FROM menu_items WHERE restaurant_id IN (${placeholders})`, rIds);
        const [rating] = await db.query(`SELECT COALESCE(AVG(rating),0) as avg FROM reviews WHERE restaurant_id IN (${placeholders})`, rIds);
        res.json({ success: true, stats: { totalOrders: orders[0].count, revenue: revenue[0].total, menuItems: items[0].count, avgRating: parseFloat(rating[0].avg).toFixed(1) } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;
