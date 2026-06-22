const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Auth middleware
function requireAuth(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({ success: false, message: 'Please login first.' });
    }
    next();
}

// Get cart items with nutrition totals
router.get('/', requireAuth, async (req, res) => {
    try {
        const [items] = await db.query(
            `SELECT c.id, c.quantity, mi.id as menu_item_id, mi.name, mi.price, mi.image, mi.calories, 
             mi.protein, mi.carbs, mi.fat, mi.restaurant_id, r.name as restaurant_name
             FROM cart c 
             JOIN menu_items mi ON c.menu_item_id = mi.id 
             JOIN restaurants r ON mi.restaurant_id = r.id
             WHERE c.user_id = ?
             ORDER BY c.created_at DESC`,
            [req.session.user.id]
        );

        // Calculate nutrition totals
        const totals = items.reduce((acc, item) => {
            acc.amount += item.price * item.quantity;
            acc.calories += item.calories * item.quantity;
            acc.protein += item.protein * item.quantity;
            acc.carbs += item.carbs * item.quantity;
            acc.fat += item.fat * item.quantity;
            return acc;
        }, { amount: 0, calories: 0, protein: 0, carbs: 0, fat: 0 });

        // Get user's daily targets
        const [user] = await db.query(
            'SELECT daily_calorie_target, daily_protein_target, daily_carb_target, daily_fat_target FROM users WHERE id = ?',
            [req.session.user.id]
        );

        res.json({ success: true, items, totals, targets: user[0] || {} });
    } catch (error) {
        console.error('Error fetching cart:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Add to cart
router.post('/add', requireAuth, async (req, res) => {
    try {
        const { menu_item_id, quantity } = req.body;

        // Check if item exists
        const [item] = await db.query('SELECT * FROM menu_items WHERE id = ? AND is_available = TRUE', [menu_item_id]);
        if (item.length === 0) {
            return res.status(404).json({ success: false, message: 'Item not available.' });
        }

        // Check if item already in cart
        const [existing] = await db.query(
            'SELECT * FROM cart WHERE user_id = ? AND menu_item_id = ?',
            [req.session.user.id, menu_item_id]
        );

        if (existing.length > 0) {
            // Update quantity
            await db.query(
                'UPDATE cart SET quantity = quantity + ? WHERE user_id = ? AND menu_item_id = ?',
                [quantity || 1, req.session.user.id, menu_item_id]
            );
        } else {
            // Insert new item
            await db.query(
                'INSERT INTO cart (user_id, menu_item_id, quantity) VALUES (?, ?, ?)',
                [req.session.user.id, menu_item_id, quantity || 1]
            );
        }

        // Get updated cart count
        const [count] = await db.query(
            'SELECT SUM(quantity) as total FROM cart WHERE user_id = ?',
            [req.session.user.id]
        );

        res.json({ success: true, message: 'Added to cart!', cartCount: count[0].total || 0 });
    } catch (error) {
        console.error('Error adding to cart:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Update cart item quantity
router.put('/update/:id', requireAuth, async (req, res) => {
    try {
        const { quantity } = req.body;

        if (quantity <= 0) {
            await db.query('DELETE FROM cart WHERE id = ? AND user_id = ?', [req.params.id, req.session.user.id]);
        } else {
            await db.query(
                'UPDATE cart SET quantity = ? WHERE id = ? AND user_id = ?',
                [quantity, req.params.id, req.session.user.id]
            );
        }

        res.json({ success: true, message: 'Cart updated.' });
    } catch (error) {
        console.error('Error updating cart:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Remove from cart
router.delete('/remove/:id', requireAuth, async (req, res) => {
    try {
        await db.query('DELETE FROM cart WHERE id = ? AND user_id = ?', [req.params.id, req.session.user.id]);
        res.json({ success: true, message: 'Item removed from cart.' });
    } catch (error) {
        console.error('Error removing from cart:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Clear cart
router.delete('/clear', requireAuth, async (req, res) => {
    try {
        await db.query('DELETE FROM cart WHERE user_id = ?', [req.session.user.id]);
        res.json({ success: true, message: 'Cart cleared.' });
    } catch (error) {
        console.error('Error clearing cart:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Get cart count
router.get('/count', requireAuth, async (req, res) => {
    try {
        const [count] = await db.query(
            'SELECT SUM(quantity) as total FROM cart WHERE user_id = ?',
            [req.session.user.id]
        );
        res.json({ success: true, count: count[0].total || 0 });
    } catch (error) {
        res.json({ success: true, count: 0 });
    }
});

module.exports = router;
