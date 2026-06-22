const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Get all restaurants
router.get('/', async (req, res) => {
    try {
        const { search, cuisine } = req.query;
        let query = 'SELECT * FROM restaurants WHERE is_active = TRUE';
        const params = [];

        if (search) {
            query += ' AND (name LIKE ? OR cuisine_type LIKE ? OR description LIKE ?)';
            const searchTerm = `%${search}%`;
            params.push(searchTerm, searchTerm, searchTerm);
        }

        if (cuisine && cuisine !== 'all') {
            query += ' AND cuisine_type = ?';
            params.push(cuisine);
        }

        query += ' ORDER BY rating DESC';

        const [restaurants] = await db.query(query, params);
        res.json({ success: true, restaurants });
    } catch (error) {
        console.error('Error fetching restaurants:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Get single restaurant
router.get('/:id', async (req, res) => {
    try {
        const [restaurants] = await db.query('SELECT * FROM restaurants WHERE id = ?', [req.params.id]);
        if (restaurants.length === 0) {
            return res.status(404).json({ success: false, message: 'Restaurant not found.' });
        }

        // Get average rating
        const [ratings] = await db.query(
            'SELECT AVG(rating) as avg_rating, COUNT(*) as count FROM reviews WHERE restaurant_id = ?',
            [req.params.id]
        );

        const restaurant = restaurants[0];
        restaurant.avg_rating = ratings[0].avg_rating || restaurant.rating;
        restaurant.review_count = ratings[0].count;

        res.json({ success: true, restaurant });
    } catch (error) {
        console.error('Error fetching restaurant:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Get restaurant reviews
router.get('/:id/reviews', async (req, res) => {
    try {
        const [reviews] = await db.query(
            `SELECT r.*, u.name as user_name FROM reviews r 
             JOIN users u ON r.user_id = u.id 
             WHERE r.restaurant_id = ? ORDER BY r.created_at DESC`,
            [req.params.id]
        );
        res.json({ success: true, reviews });
    } catch (error) {
        console.error('Error fetching reviews:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Add review
router.post('/:id/reviews', async (req, res) => {
    try {
        if (!req.session.user) {
            return res.status(401).json({ success: false, message: 'Please login first.' });
        }

        const { rating, comment } = req.body;
        await db.query(
            'INSERT INTO reviews (user_id, restaurant_id, rating, comment) VALUES (?, ?, ?, ?)',
            [req.session.user.id, req.params.id, rating, comment]
        );

        // Update restaurant average rating
        const [avg] = await db.query(
            'SELECT AVG(rating) as avg_rating FROM reviews WHERE restaurant_id = ?',
            [req.params.id]
        );
        await db.query('UPDATE restaurants SET rating = ? WHERE id = ?', [avg[0].avg_rating, req.params.id]);

        res.json({ success: true, message: 'Review added successfully!' });
    } catch (error) {
        console.error('Error adding review:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;
