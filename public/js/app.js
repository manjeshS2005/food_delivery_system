// Shared utility functions for the Food Delivery System

const API = {
    async get(url) {
        const res = await fetch(url);
        return res.json();
    },
    async post(url, data) {
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        return res.json();
    },
    async put(url, data) {
        const res = await fetch(url, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        return res.json();
    },
    async delete(url) {
        const res = await fetch(url, { method: 'DELETE' });
        return res.json();
    }
};

// Toast notifications
function showToast(message, type = 'success') {
    let container = document.querySelector('.toast-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${icons[type] || ''}</span><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3000);
}

// Check authentication
async function checkAuth() {
    const data = await API.get('/api/auth/session');
    return data.success ? data.user : null;
}

// Update navbar based on auth
async function updateNav() {
    const user = await checkAuth();
    const navLinks = document.getElementById('nav-links');
    if (!navLinks) return;

    if (user) {
        let links = '';
        if (user.role === 'customer') {
            links = `
                <a href="/restaurants">🍽️ Restaurants</a>
                <a href="/ai-recommend">🤖 AI Suggest</a>
                <a href="/dashboard">📊 Dashboard</a>
                <a href="/orders">📦 Orders</a>
                <a href="/cart" class="cart-badge">🛒 Cart<span class="badge" id="cart-count">0</span></a>
                <a href="/profile">👤 ${user.name.split(' ')[0]}</a>`;
        } else if (user.role === 'restaurant') {
            links = `
                <a href="/restaurant-dashboard">🍽️ My Restaurant</a>
                <a href="/profile">👤 ${user.name.split(' ')[0]}</a>`;
        } else if (user.role === 'delivery') {
            links = `
                <a href="/delivery-dashboard">🚚 Deliveries</a>
                <a href="/profile">👤 ${user.name.split(' ')[0]}</a>`;
        }
        if (user.role === 'admin') links += `<a href="/admin">⚙️ Admin</a>`;
        links += `<button onclick="logout()" class="btn-accent">Logout</button>`;
        navLinks.innerHTML = links;
        updateCartCount();
    } else {
        navLinks.innerHTML = `
            <a href="/restaurants">🍽️ Restaurants</a>
            <a href="/login">Login</a>
            <a href="/register" class="btn-accent">Sign Up</a>`;
    }
}

async function updateCartCount() {
    try {
        const data = await API.get('/api/cart/count');
        const badge = document.getElementById('cart-count');
        if (badge) {
            badge.textContent = data.count || 0;
            badge.style.display = data.count > 0 ? 'flex' : 'none';
        }
    } catch (e) {}
}

async function logout() {
    await API.post('/api/auth/logout');
    showToast('Logged out successfully');
    setTimeout(() => window.location.href = '/', 500);
}

// Food emoji by category
function getFoodEmoji(category) {
    const emojis = {
        'Salads': '🥗', 'Bowls': '🥣', 'Smoothies': '🥤', 'Breakfast': '🍳',
        'Mains': '🍽️', 'Main Course': '🍛', 'Rice': '🍚', 'Breads': '🫓',
        'Pizza': '🍕', 'Pasta': '🍝', 'Sides': '🍟', 'Starters': '🥟',
        'Noodles': '🍜', 'Soups': '🍲', 'Shakes': '🥛', 'Beverages': '☕',
        'Fitness': '💪', 'Healthy': '🥬'
    };
    return emojis[category] || '🍴';
}

function getRestaurantEmoji(cuisine) {
    const emojis = {
        'Healthy': '🥬', 'Indian': '🍛', 'Italian': '🍕', 'Chinese': '🥡',
        'Fitness': '💪', 'South Indian': '🫘'
    };
    return emojis[cuisine] || '🍽️';
}

// Format currency
function formatPrice(price) {
    return `₹${parseFloat(price).toFixed(2)}`;
}

// Initialize navbar on page load
document.addEventListener('DOMContentLoaded', updateNav);
