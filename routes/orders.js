const express = require('express');
const router = express.Router();
const db = require('../config/db');

function requireAuth(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({ success: false, message: 'Please login first.' });
    }
    next();
}

// Place order
router.post('/place', requireAuth, async (req, res) => {
    try {
        const { payment_method, delivery_address, special_instructions } = req.body;
        const [cartItems] = await db.query(
            `SELECT c.*, mi.price, mi.calories, mi.protein, mi.carbs, mi.fat, mi.restaurant_id 
             FROM cart c JOIN menu_items mi ON c.menu_item_id = mi.id WHERE c.user_id = ?`,
            [req.session.user.id]
        );
        if (cartItems.length === 0) {
            return res.status(400).json({ success: false, message: 'Cart is empty.' });
        }
        const restaurantGroups = {};
        cartItems.forEach(item => {
            if (!restaurantGroups[item.restaurant_id]) restaurantGroups[item.restaurant_id] = [];
            restaurantGroups[item.restaurant_id].push(item);
        });
        const orderIds = [];
        for (const [restaurantId, items] of Object.entries(restaurantGroups)) {
            const totals = items.reduce((acc, item) => {
                acc.amount += item.price * item.quantity;
                acc.calories += item.calories * item.quantity;
                acc.protein += item.protein * item.quantity;
                acc.carbs += item.carbs * item.quantity;
                acc.fat += item.fat * item.quantity;
                return acc;
            }, { amount: 0, calories: 0, protein: 0, carbs: 0, fat: 0 });
            const [order] = await db.query(
                `INSERT INTO orders (user_id, restaurant_id, total_amount, total_calories, total_protein, total_carbs, total_fat, 
                 payment_method, payment_status, delivery_address, special_instructions) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?)`,
                [req.session.user.id, restaurantId, totals.amount, totals.calories, totals.protein, totals.carbs, totals.fat,
                 payment_method || 'cash', delivery_address, special_instructions]
            );
            for (const item of items) {
                await db.query(
                    `INSERT INTO order_items (order_id, menu_item_id, quantity, price, calories, protein, carbs, fat) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [order.insertId, item.menu_item_id, item.quantity, item.price, item.calories, item.protein, item.carbs, item.fat]
                );
            }
            const today = new Date().toISOString().split('T')[0];
            await db.query(
                `INSERT INTO daily_intake (user_id, date, total_calories, total_protein, total_carbs, total_fat) 
                 VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE 
                 total_calories = total_calories + VALUES(total_calories), total_protein = total_protein + VALUES(total_protein),
                 total_carbs = total_carbs + VALUES(total_carbs), total_fat = total_fat + VALUES(total_fat)`,
                [req.session.user.id, today, totals.calories, totals.protein, totals.carbs, totals.fat]
            );
            orderIds.push(order.insertId);
        }
        await db.query('DELETE FROM cart WHERE user_id = ?', [req.session.user.id]);
        res.json({ success: true, message: 'Order placed successfully!', orderIds });
    } catch (error) {
        console.error('Error placing order:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Get user orders
router.get('/', requireAuth, async (req, res) => {
    try {
        const [orders] = await db.query(
            `SELECT o.*, r.name as restaurant_name FROM orders o JOIN restaurants r ON o.restaurant_id = r.id WHERE o.user_id = ? ORDER BY o.ordered_at DESC`,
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
        console.error('Error fetching orders:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Get single order
router.get('/:id', requireAuth, async (req, res) => {
    try {
        const [orders] = await db.query(
            `SELECT o.*, r.name as restaurant_name FROM orders o JOIN restaurants r ON o.restaurant_id = r.id WHERE o.id = ? AND o.user_id = ?`,
            [req.params.id, req.session.user.id]
        );
        if (orders.length === 0) return res.status(404).json({ success: false, message: 'Order not found.' });
        const [items] = await db.query(
            `SELECT oi.*, mi.name FROM order_items oi JOIN menu_items mi ON oi.menu_item_id = mi.id WHERE oi.order_id = ?`,
            [req.params.id]
        );
        orders[0].items = items;
        res.json({ success: true, order: orders[0] });
    } catch (error) {
        console.error('Error fetching order:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Cancel order
router.put('/:id/cancel', requireAuth, async (req, res) => {
    try {
        const [orders] = await db.query("SELECT * FROM orders WHERE id = ? AND user_id = ? AND status = 'pending'", [req.params.id, req.session.user.id]);
        if (orders.length === 0) return res.status(400).json({ success: false, message: 'Order cannot be cancelled.' });
        await db.query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [req.params.id]);
        res.json({ success: true, message: 'Order cancelled.' });
    } catch (error) {
        console.error('Error cancelling order:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;
