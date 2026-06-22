const express = require('express');
const router = express.Router();
const db = require('../config/db');

function requireDelivery(req, res, next) {
    if (!req.session.user || req.session.user.role !== 'delivery') {
        return res.status(403).json({ success: false, message: 'Delivery agent access required.' });
    }
    next();
}

// Get assigned orders for delivery agent
router.get('/orders', requireDelivery, async (req, res) => {
    try {
        const [orders] = await db.query(
            `SELECT o.*, u.name as customer_name, u.phone as customer_phone, 
             r.name as restaurant_name, r.address as restaurant_address
             FROM orders o 
             JOIN users u ON o.user_id = u.id 
             JOIN restaurants r ON o.restaurant_id = r.id
             WHERE o.delivery_agent_id = ? OR (o.delivery_agent_id IS NULL AND o.status IN ('confirmed', 'preparing'))
             ORDER BY o.ordered_at DESC`,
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
        console.error('Delivery orders error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Accept an order for delivery
router.put('/orders/:id/accept', requireDelivery, async (req, res) => {
    try {
        const [orders] = await db.query(
            "SELECT * FROM orders WHERE id = ? AND (delivery_agent_id IS NULL OR delivery_agent_id = ?)",
            [req.params.id, req.session.user.id]
        );
        if (orders.length === 0) return res.status(400).json({ success: false, message: 'Order not available.' });
        await db.query("UPDATE orders SET delivery_agent_id = ?, status = 'out_for_delivery' WHERE id = ?",
            [req.session.user.id, req.params.id]);
        res.json({ success: true, message: 'Order accepted for delivery!' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Mark order as delivered
router.put('/orders/:id/deliver', requireDelivery, async (req, res) => {
    try {
        const [orders] = await db.query(
            "SELECT * FROM orders WHERE id = ? AND delivery_agent_id = ?",
            [req.params.id, req.session.user.id]
        );
        if (orders.length === 0) return res.status(400).json({ success: false, message: 'Order not found.' });
        await db.query("UPDATE orders SET status = 'delivered', delivered_at = NOW() WHERE id = ?", [req.params.id]);
        res.json({ success: true, message: 'Order marked as delivered!' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Delivery agent stats
router.get('/stats', requireDelivery, async (req, res) => {
    try {
        const [total] = await db.query("SELECT COUNT(*) as count FROM orders WHERE delivery_agent_id = ?", [req.session.user.id]);
        const [delivered] = await db.query("SELECT COUNT(*) as count FROM orders WHERE delivery_agent_id = ? AND status = 'delivered'", [req.session.user.id]);
        const [active] = await db.query("SELECT COUNT(*) as count FROM orders WHERE delivery_agent_id = ? AND status = 'out_for_delivery'", [req.session.user.id]);
        const [pending] = await db.query("SELECT COUNT(*) as count FROM orders WHERE delivery_agent_id IS NULL AND status IN ('confirmed', 'preparing')");
        res.json({ success: true, stats: { total: total[0].count, delivered: delivered[0].count, active: active[0].count, pending: pending[0].count } });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;
