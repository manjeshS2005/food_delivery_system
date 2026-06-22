const express = require('express');
const router = express.Router();
const db = require('../config/db');

function requireAuth(req, res, next) {
    if (!req.session.user) return res.status(401).json({ success: false, message: 'Please login first.' });
    next();
}

// AI food recommendations based on mood, calories, protein, deficiencies
router.post('/recommend', requireAuth, async (req, res) => {
    try {
        const { mood, max_calories, min_protein, dietary_preference, deficiency } = req.body;

        // Get user's profile for personalized recommendations
        const [users] = await db.query('SELECT * FROM users WHERE id = ?', [req.session.user.id]);
        const user = users[0];

        let query = `SELECT mi.*, r.name as restaurant_name, r.rating as restaurant_rating, r.delivery_time
                     FROM menu_items mi JOIN restaurants r ON mi.restaurant_id = r.id 
                     WHERE mi.is_available = TRUE`;
        const params = [];

        // Filter by mood tags
        if (mood && mood !== 'any') {
            query += ' AND mi.mood_tags LIKE ?';
            params.push(`%${mood}%`);
        }

        // Filter by calorie limit
        if (max_calories) {
            query += ' AND mi.calories <= ?';
            params.push(parseInt(max_calories));
        }

        // Filter by protein minimum
        if (min_protein) {
            query += ' AND mi.protein >= ?';
            params.push(parseFloat(min_protein));
        }

        // Dietary preference
        if (dietary_preference === 'vegetarian') {
            query += ' AND mi.is_vegetarian = TRUE';
        } else if (dietary_preference === 'vegan') {
            query += ' AND mi.is_vegan = TRUE';
        }

        query += ' ORDER BY r.rating DESC, mi.protein DESC LIMIT 12';

        const [items] = await db.query(query, params);

        // Generate AI-style analysis for each item
        const recommendations = items.map(item => {
            let score = 50; // base score
            let reasons = [];

            // Mood match
            if (mood && item.mood_tags && item.mood_tags.includes(mood)) {
                score += 20;
                reasons.push(`Great for ${mood} mood`);
            }

            // Calorie efficiency
            if (user.daily_calorie_target) {
                const calPercent = (item.calories / user.daily_calorie_target) * 100;
                if (calPercent <= 25) {
                    score += 15;
                    reasons.push('Low calorie option');
                }
            }

            // Protein content
            if (item.protein >= 30) {
                score += 15;
                reasons.push('High protein');
            } else if (item.protein >= 20) {
                score += 10;
                reasons.push('Good protein');
            }

            // Fiber content
            if (item.fiber >= 5) {
                score += 10;
                reasons.push('Rich in fiber');
            }

            // Deficiency-based recommendations
            if (deficiency === 'protein' && item.protein >= 25) {
                score += 20;
                reasons.push('Addresses protein deficiency');
            } else if (deficiency === 'fiber' && item.fiber >= 5) {
                score += 20;
                reasons.push('Addresses fiber deficiency');
            } else if (deficiency === 'low_calorie' && item.calories <= 350) {
                score += 20;
                reasons.push('Low calorie for weight management');
            }

            // Restaurant rating bonus
            score += item.restaurant_rating * 2;

            return {
                ...item,
                ai_score: Math.min(score, 100),
                reasons
            };
        });

        // Sort by AI score
        recommendations.sort((a, b) => b.ai_score - a.ai_score);

        res.json({ success: true, recommendations, userTargets: {
            daily_calorie_target: user.daily_calorie_target,
            daily_protein_target: user.daily_protein_target,
            bmi: user.bmi,
            fitness_goal: user.fitness_goal
        }});
    } catch (error) {
        console.error('AI recommendation error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Get nutrition analysis for cart
router.get('/analyze-cart', requireAuth, async (req, res) => {
    try {
        const [user] = await db.query('SELECT daily_calorie_target, daily_protein_target, daily_carb_target, daily_fat_target, bmi, fitness_goal FROM users WHERE id = ?', [req.session.user.id]);
        const [cartItems] = await db.query(
            `SELECT c.quantity, mi.calories, mi.protein, mi.carbs, mi.fat, mi.fiber, mi.name FROM cart c JOIN menu_items mi ON c.menu_item_id = mi.id WHERE c.user_id = ?`,
            [req.session.user.id]
        );

        const totals = cartItems.reduce((acc, item) => {
            acc.calories += item.calories * item.quantity;
            acc.protein += item.protein * item.quantity;
            acc.carbs += item.carbs * item.quantity;
            acc.fat += item.fat * item.quantity;
            return acc;
        }, { calories: 0, protein: 0, carbs: 0, fat: 0 });

        const targets = user[0] || {};
        const warnings = [];
        const tips = [];

        if (targets.daily_calorie_target && totals.calories > targets.daily_calorie_target * 0.5) {
            warnings.push(`This meal is ${Math.round((totals.calories / targets.daily_calorie_target) * 100)}% of your daily calorie target`);
        }
        if (targets.daily_protein_target && totals.protein < targets.daily_protein_target * 0.2) {
            tips.push('Consider adding a protein-rich item to meet your daily protein goal');
        }
        if (targets.fitness_goal === 'lose_weight' && totals.calories > 600) {
            warnings.push('This meal exceeds recommended calorie intake for weight loss');
        }
        if (targets.fitness_goal === 'muscle_gain' && totals.protein < 30) {
            tips.push('For muscle gain, aim for at least 30g protein per meal');
        }

        res.json({ success: true, totals, targets, warnings, tips });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;
