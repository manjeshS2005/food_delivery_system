const express = require('express');
const router = express.Router();
const db = require('../config/db');
const bcrypt = require('bcryptjs');

function requireAuth(req, res, next) {
    if (!req.session.user) return res.status(401).json({ success: false, message: 'Please login first.' });
    next();
}

// Get user profile
router.get('/profile', requireAuth, async (req, res) => {
    try {
        const [users] = await db.query('SELECT id, name, email, phone, role, age, weight, height, activity_level, fitness_goal, medical_condition, daily_calorie_target, daily_protein_target, daily_carb_target, daily_fat_target, bmi, created_at FROM users WHERE id = ?', [req.session.user.id]);
        if (users.length === 0) return res.status(404).json({ success: false, message: 'User not found.' });
        res.json({ success: true, user: users[0] });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Update profile
router.put('/profile', requireAuth, async (req, res) => {
    try {
        const { name, phone, age, weight, height, activity_level, fitness_goal, medical_condition } = req.body;
        // Calculate BMI and nutrition targets
        let bmi = null, dailyCal = null, dailyProtein = null, dailyCarb = null, dailyFat = null;
        if (weight && height) {
            const heightM = height / 100;
            bmi = parseFloat((weight / (heightM * heightM)).toFixed(1));
            // Mifflin-St Jeor for BMR
            let bmr = 10 * weight + 6.25 * height - 5 * (age || 25);
            bmr += 5; // male default, simplified
            const activityMultipliers = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 };
            dailyCal = Math.round(bmr * (activityMultipliers[activity_level] || 1.55));
            if (fitness_goal === 'lose_weight') dailyCal -= 500;
            else if (fitness_goal === 'gain_weight') dailyCal += 500;
            else if (fitness_goal === 'muscle_gain') dailyCal += 300;
            dailyProtein = Math.round(weight * (fitness_goal === 'muscle_gain' ? 2.2 : 1.6));
            dailyFat = Math.round((dailyCal * 0.25) / 9);
            dailyCarb = Math.round((dailyCal - dailyProtein * 4 - dailyFat * 9) / 4);
        }
        await db.query(
            `UPDATE users SET name=?, phone=?, age=?, weight=?, height=?, activity_level=?, fitness_goal=?, medical_condition=?, bmi=?, daily_calorie_target=?, daily_protein_target=?, daily_carb_target=?, daily_fat_target=? WHERE id=?`,
            [name, phone, age, weight, height, activity_level, fitness_goal, medical_condition, bmi, dailyCal, dailyProtein, dailyCarb, dailyFat, req.session.user.id]
        );
        req.session.user.name = name;
        res.json({ success: true, message: 'Profile updated!', bmi, dailyCal, dailyProtein, dailyCarb, dailyFat });
    } catch (error) {
        console.error('Profile update error:', error);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Change password
router.put('/password', requireAuth, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const [users] = await db.query('SELECT password FROM users WHERE id = ?', [req.session.user.id]);
        const isMatch = await bcrypt.compare(currentPassword, users[0].password);
        if (!isMatch) return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
        const hashed = await bcrypt.hash(newPassword, 10);
        await db.query('UPDATE users SET password = ? WHERE id = ?', [hashed, req.session.user.id]);
        res.json({ success: true, message: 'Password changed!' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Get health dashboard data
router.get('/dashboard', requireAuth, async (req, res) => {
    try {
        const [user] = await db.query('SELECT daily_calorie_target, daily_protein_target, daily_carb_target, daily_fat_target, bmi FROM users WHERE id = ?', [req.session.user.id]);
        const today = new Date().toISOString().split('T')[0];
        const [todayIntake] = await db.query('SELECT * FROM daily_intake WHERE user_id = ? AND date = ?', [req.session.user.id, today]);
        // Last 7 days
        const [weeklyIntake] = await db.query('SELECT * FROM daily_intake WHERE user_id = ? AND date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) ORDER BY date ASC', [req.session.user.id]);
        // Recent orders
        const [recentOrders] = await db.query('SELECT o.*, r.name as restaurant_name FROM orders o JOIN restaurants r ON o.restaurant_id = r.id WHERE o.user_id = ? ORDER BY o.ordered_at DESC LIMIT 5', [req.session.user.id]);
        res.json({ success: true, targets: user[0] || {}, todayIntake: todayIntake[0] || { total_calories: 0, total_protein: 0, total_carbs: 0, total_fat: 0 }, weeklyIntake, recentOrders });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;
