const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Middleware: require authenticated user
function requireAuth(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({ success: false, message: 'Please login first.' });
    }
    next();
}

// Middleware: require delivery agent role
function requireDelivery(req, res, next) {
    if (!req.session.user || req.session.user.role !== 'delivery') {
        return res.status(403).json({ success: false, message: 'Delivery agent access required.' });
    }
    next();
}

// ─── Delivery Agent: Update GPS location ───
router.post('/update-location', requireDelivery, async (req, res) => {
    try {
        const { latitude, longitude, order_id } = req.body;
        if (!latitude || !longitude) {
            return res.status(400).json({ success: false, message: 'Latitude and longitude are required.' });
        }

        const agentId = req.session.user.id;

        // Upsert the latest location for this delivery agent
        await db.query(
            `INSERT INTO delivery_tracking (delivery_agent_id, order_id, latitude, longitude, updated_at)
             VALUES (?, ?, ?, ?, NOW())
             ON DUPLICATE KEY UPDATE 
                latitude = VALUES(latitude), 
                longitude = VALUES(longitude), 
                order_id = VALUES(order_id),
                updated_at = NOW()`,
            [agentId, order_id || null, latitude, longitude]
        );

        res.json({ success: true, message: 'Location updated.' });
    } catch (error) {
        console.error('GPS update error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── Delivery Agent: Get own active location ───
router.get('/my-location', requireDelivery, async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT * FROM delivery_tracking WHERE delivery_agent_id = ?`,
            [req.session.user.id]
        );
        res.json({ success: true, location: rows[0] || null });
    } catch (error) {
        console.error('GPS fetch error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── Delivery Agent: Stop sharing location ───
router.post('/stop-sharing', requireDelivery, async (req, res) => {
    try {
        await db.query(
            `DELETE FROM delivery_tracking WHERE delivery_agent_id = ?`,
            [req.session.user.id]
        );
        res.json({ success: true, message: 'Location sharing stopped.' });
    } catch (error) {
        console.error('GPS stop error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── Customer: Track order delivery location ───
router.get('/track/:orderId', requireAuth, async (req, res) => {
    try {
        const orderId = req.params.orderId;

        // Fetch order with delivery agent info
        const [orders] = await db.query(
            `SELECT o.id, o.status, o.delivery_address, o.delivery_agent_id,
                    u.name as agent_name, u.phone as agent_phone,
                    r.name as restaurant_name, r.address as restaurant_address
             FROM orders o
             LEFT JOIN users u ON o.delivery_agent_id = u.id
             LEFT JOIN restaurants r ON o.restaurant_id = r.id
             WHERE o.id = ? AND o.user_id = ?`,
            [orderId, req.session.user.id]
        );

        if (orders.length === 0) {
            return res.status(404).json({ success: false, message: 'Order not found.' });
        }

        const order = orders[0];

        // Get agent's live GPS location if order is out for delivery
        let location = null;
        if (order.delivery_agent_id && order.status === 'out_for_delivery') {
            const [locs] = await db.query(
                `SELECT latitude, longitude, updated_at 
                 FROM delivery_tracking 
                 WHERE delivery_agent_id = ?`,
                [order.delivery_agent_id]
            );
            if (locs.length > 0) {
                location = locs[0];
            }
        }

        res.json({
            success: true,
            order: {
                id: order.id,
                status: order.status,
                delivery_address: order.delivery_address,
                restaurant_name: order.restaurant_name,
                restaurant_address: order.restaurant_address,
                agent_name: order.agent_name,
                agent_phone: order.agent_phone
            },
            location
        });
    } catch (error) {
        console.error('GPS track error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── Get tracking history for an order (delivery agent's path) ───
router.get('/history/:orderId', requireAuth, async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT latitude, longitude, updated_at 
             FROM delivery_tracking_history 
             WHERE order_id = ? 
             ORDER BY updated_at ASC`,
            [req.params.orderId]
        );
        res.json({ success: true, history: rows });
    } catch (error) {
        console.error('GPS history error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;
