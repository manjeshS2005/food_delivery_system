const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Get menu items for a restaurant
router.get('/restaurant/:id', async (req, res) => {
    try {
        const { category, vegetarian } = req.query;
        let query = 'SELECT * FROM menu_items WHERE restaurant_id = ? AND is_available = TRUE';
        const params = [req.params.id];

        if (category && category !== 'all') {
            query += ' AND category = ?';
            params.push(category);
        }

        if (vegetarian === 'true') {
            query += ' AND is_vegetarian = TRUE';
        }

        query += ' ORDER BY category, name';

        const [items] = await db.query(query, params);

        // Get categories
        const [categories] = await db.query(
            'SELECT DISTINCT category FROM menu_items WHERE restaurant_id = ? AND is_available = TRUE',
            [req.params.id]
        );

        res.json({ success: true, items, categories: categories.map(c => c.category) });
    } catch (error) {
        console.error('Error fetching menu:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Get single menu item
router.get('/item/:id', async (req, res) => {
    try {
        const [items] = await db.query('SELECT * FROM menu_items WHERE id = ?', [req.params.id]);
        if (items.length === 0) {
            return res.status(404).json({ success: false, message: 'Item not found.' });
        }
        res.json({ success: true, item: items[0] });
    } catch (error) {
        console.error('Error fetching menu item:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Search menu items across all restaurants
router.get('/search', async (req, res) => {
    try {
        const { q } = req.query;
        if (!q) {
            return res.json({ success: true, items: [] });
        }

        const [items] = await db.query(
            `SELECT mi.*, r.name as restaurant_name FROM menu_items mi 
             JOIN restaurants r ON mi.restaurant_id = r.id 
             WHERE mi.is_available = TRUE AND (mi.name LIKE ? OR mi.description LIKE ? OR mi.category LIKE ?)
             ORDER BY mi.name`,
            [`%${q}%`, `%${q}%`, `%${q}%`]
        );

        res.json({ success: true, items });
    } catch (error) {
        console.error('Error searching menu:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;
