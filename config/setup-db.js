const mysql = require('mysql2/promise');
require('dotenv').config();

async function setupDatabase() {
    // Connect without database first to create it
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || ''
    });

    const dbName = process.env.DB_NAME || 'food_delivery_db';

    console.log('🍔 Setting up Food Delivery System Database...\n');

    // Create database
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
    await connection.query(`USE \`${dbName}\``);
    console.log(`✅ Database "${dbName}" created/verified.`);

    // Users table
    await connection.query(`
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            email VARCHAR(100) UNIQUE NOT NULL,
            phone VARCHAR(15),
            password VARCHAR(255) NOT NULL,
            role ENUM('customer', 'restaurant', 'delivery', 'admin') DEFAULT 'customer',
            age INT,
            weight DECIMAL(5,2),
            height DECIMAL(5,2),
            activity_level ENUM('sedentary', 'light', 'moderate', 'active', 'very_active') DEFAULT 'moderate',
            fitness_goal ENUM('lose_weight', 'maintain', 'gain_weight', 'muscle_gain') DEFAULT 'maintain',
            medical_condition VARCHAR(255),
            daily_calorie_target INT,
            daily_protein_target INT,
            daily_carb_target INT,
            daily_fat_target INT,
            bmi DECIMAL(4,1),
            avatar VARCHAR(255),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    `);
    console.log('✅ Users table created.');

    // Restaurants table
    await connection.query(`
        CREATE TABLE IF NOT EXISTS restaurants (
            id INT AUTO_INCREMENT PRIMARY KEY,
            owner_id INT,
            name VARCHAR(150) NOT NULL,
            description TEXT,
            cuisine_type VARCHAR(100),
            address VARCHAR(255),
            phone VARCHAR(15),
            rating DECIMAL(2,1) DEFAULT 0.0,
            image VARCHAR(255),
            is_active BOOLEAN DEFAULT TRUE,
            opening_time TIME DEFAULT '09:00:00',
            closing_time TIME DEFAULT '22:00:00',
            delivery_time VARCHAR(50) DEFAULT '30-45 min',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL
        )
    `);
    console.log('✅ Restaurants table created.');

    // Menu items table
    await connection.query(`
        CREATE TABLE IF NOT EXISTS menu_items (
            id INT AUTO_INCREMENT PRIMARY KEY,
            restaurant_id INT NOT NULL,
            name VARCHAR(150) NOT NULL,
            description TEXT,
            price DECIMAL(8,2) NOT NULL,
            category VARCHAR(50),
            image VARCHAR(255),
            calories INT DEFAULT 0,
            protein DECIMAL(5,1) DEFAULT 0,
            carbs DECIMAL(5,1) DEFAULT 0,
            fat DECIMAL(5,1) DEFAULT 0,
            fiber DECIMAL(5,1) DEFAULT 0,
            is_vegetarian BOOLEAN DEFAULT FALSE,
            is_vegan BOOLEAN DEFAULT FALSE,
            is_available BOOLEAN DEFAULT TRUE,
            mood_tags VARCHAR(255),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
        )
    `);
    console.log('✅ Menu items table created.');

    // Orders table
    await connection.query(`
        CREATE TABLE IF NOT EXISTS orders (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            restaurant_id INT NOT NULL,
            delivery_agent_id INT,
            total_amount DECIMAL(10,2) NOT NULL,
            total_calories INT DEFAULT 0,
            total_protein DECIMAL(6,1) DEFAULT 0,
            total_carbs DECIMAL(6,1) DEFAULT 0,
            total_fat DECIMAL(6,1) DEFAULT 0,
            status ENUM('pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled') DEFAULT 'pending',
            payment_method ENUM('cash', 'card', 'upi') DEFAULT 'cash',
            payment_status ENUM('pending', 'paid', 'failed', 'refunded') DEFAULT 'pending',
            delivery_address TEXT,
            special_instructions TEXT,
            ordered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            delivered_at TIMESTAMP NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
            FOREIGN KEY (delivery_agent_id) REFERENCES users(id) ON DELETE SET NULL
        )
    `);
    console.log('✅ Orders table created.');

    // Order items table
    await connection.query(`
        CREATE TABLE IF NOT EXISTS order_items (
            id INT AUTO_INCREMENT PRIMARY KEY,
            order_id INT NOT NULL,
            menu_item_id INT NOT NULL,
            quantity INT DEFAULT 1,
            price DECIMAL(8,2) NOT NULL,
            calories INT DEFAULT 0,
            protein DECIMAL(5,1) DEFAULT 0,
            carbs DECIMAL(5,1) DEFAULT 0,
            fat DECIMAL(5,1) DEFAULT 0,
            FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
            FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE
        )
    `);
    console.log('✅ Order items table created.');

    // Reviews table
    await connection.query(`
        CREATE TABLE IF NOT EXISTS reviews (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            restaurant_id INT NOT NULL,
            order_id INT,
            rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
            comment TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
            FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
        )
    `);
    console.log('✅ Reviews table created.');

    // Cart table
    await connection.query(`
        CREATE TABLE IF NOT EXISTS cart (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            menu_item_id INT NOT NULL,
            quantity INT DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE
        )
    `);
    console.log('✅ Cart table created.');

    // Daily intake tracking
    await connection.query(`
        CREATE TABLE IF NOT EXISTS daily_intake (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            date DATE NOT NULL,
            total_calories INT DEFAULT 0,
            total_protein DECIMAL(6,1) DEFAULT 0,
            total_carbs DECIMAL(6,1) DEFAULT 0,
            total_fat DECIMAL(6,1) DEFAULT 0,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            UNIQUE KEY unique_user_date (user_id, date)
        )
    `);
    console.log('✅ Daily intake table created.');

    // Delivery GPS tracking (live position - one row per agent)
    await connection.query(`
        CREATE TABLE IF NOT EXISTS delivery_tracking (
            id INT AUTO_INCREMENT PRIMARY KEY,
            delivery_agent_id INT NOT NULL,
            order_id INT,
            latitude DECIMAL(10,8) NOT NULL,
            longitude DECIMAL(11,8) NOT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (delivery_agent_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL,
            UNIQUE KEY unique_agent (delivery_agent_id)
        )
    `);
    console.log('✅ Delivery tracking table created.');

    // Delivery GPS history (breadcrumb trail for completed orders)
    await connection.query(`
        CREATE TABLE IF NOT EXISTS delivery_tracking_history (
            id INT AUTO_INCREMENT PRIMARY KEY,
            delivery_agent_id INT NOT NULL,
            order_id INT,
            latitude DECIMAL(10,8) NOT NULL,
            longitude DECIMAL(11,8) NOT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (delivery_agent_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
        )
    `);
    console.log('✅ Delivery tracking history table created.');

    // Insert sample data
    console.log('\n🔄 Inserting sample data...\n');

    // Create admin user (password: admin123)
    const bcrypt = require('bcryptjs');
    const adminPass = await bcrypt.hash('admin123', 10);
    const customerPass = await bcrypt.hash('user123', 10);
    const restaurantPass = await bcrypt.hash('rest123', 10);
    const deliveryPass = await bcrypt.hash('delivery123', 10);

    // Check if admin exists
    const [existing] = await connection.query(`SELECT id FROM users WHERE email = 'admin@fooddelivery.com'`);
    if (existing.length === 0) {
        // Admin
        await connection.query(`
            INSERT INTO users (name, email, phone, password, role) 
            VALUES ('Admin User', 'admin@fooddelivery.com', '9876543210', ?, 'admin')
        `, [adminPass]);

        // Sample customers
        await connection.query(`
            INSERT INTO users (name, email, phone, password, role, age, weight, height, activity_level, fitness_goal, daily_calorie_target, daily_protein_target, daily_carb_target, daily_fat_target, bmi) 
            VALUES 
            ('Manjesh S', 'manjesh@email.com', '9876543211', ?, 'customer', 22, 70.00, 175.00, 'moderate', 'maintain', 2200, 120, 275, 73, 22.9),
            ('Rohith Reddy', 'rohith@email.com', '9876543212', ?, 'customer', 21, 65.00, 170.00, 'active', 'muscle_gain', 2800, 160, 350, 78, 22.5),
            ('Priya Sharma', 'priya@email.com', '9876543213', ?, 'customer', 23, 55.00, 160.00, 'light', 'lose_weight', 1600, 90, 200, 53, 21.5)
        `, [customerPass, customerPass, customerPass]);

        // Restaurant owner
        await connection.query(`
            INSERT INTO users (name, email, phone, password, role)
            VALUES ('Restaurant Owner', 'owner@email.com', '9876543214', ?, 'restaurant')
        `, [restaurantPass]);

        // Delivery agent
        await connection.query(`
            INSERT INTO users (name, email, phone, password, role)
            VALUES ('Delivery Agent', 'delivery@email.com', '9876543215', ?, 'delivery')
        `, [deliveryPass]);

        console.log('✅ Sample users created.');

        // Sample restaurants
        await connection.query(`
            INSERT INTO restaurants (owner_id, name, description, cuisine_type, address, phone, rating, image, delivery_time) VALUES
            (5, 'Green Bowl Kitchen', 'Fresh, healthy meals with complete nutrition info. Perfect for fitness enthusiasts.', 'Healthy', '123 Health Street, Bangalore', '9988776655', 4.5, '/images/restaurants/green-bowl.jpg', '25-35 min'),
            (5, 'Spice Paradise', 'Authentic Indian cuisine with rich flavors and traditional recipes.', 'Indian', '456 Spice Road, Bangalore', '9988776656', 4.3, '/images/restaurants/spice-paradise.jpg', '30-40 min'),
            (5, 'Pizza Planet', 'Hand-tossed pizzas with premium toppings and fresh ingredients.', 'Italian', '789 Pizza Lane, Bangalore', '9988776657', 4.2, '/images/restaurants/pizza-planet.jpg', '35-45 min'),
            (5, 'Dragon Wok', 'Authentic Chinese and Asian cuisine with bold flavors.', 'Chinese', '321 Dragon Street, Bangalore', '9988776658', 4.4, '/images/restaurants/dragon-wok.jpg', '20-30 min'),
            (5, 'Protein Power House', 'High-protein meals designed for gym goers and athletes.', 'Fitness', '654 Gym Road, Bangalore', '9988776659', 4.6, '/images/restaurants/protein-house.jpg', '25-35 min'),
            (5, 'South Spice', 'Traditional South Indian breakfast and meals at their best.', 'South Indian', '987 Temple Road, Bangalore', '9988776660', 4.7, '/images/restaurants/south-spice.jpg', '20-30 min')
        `);
        console.log('✅ Sample restaurants created.');

        // Sample menu items with nutrition data
        await connection.query(`
            INSERT INTO menu_items (restaurant_id, name, description, price, category, calories, protein, carbs, fat, fiber, is_vegetarian, mood_tags) VALUES
            -- Green Bowl Kitchen
            (1, 'Grilled Chicken Salad', 'Fresh greens with grilled chicken breast, cherry tomatoes, and light vinaigrette', 249.00, 'Salads', 320, 35.0, 15.0, 12.0, 5.0, FALSE, 'energetic,focused'),
            (1, 'Quinoa Buddha Bowl', 'Nutrient-packed quinoa with roasted vegetables and tahini dressing', 299.00, 'Bowls', 450, 18.0, 55.0, 16.0, 8.0, TRUE, 'calm,happy'),
            (1, 'Protein Smoothie Bowl', 'Blended berries with whey protein, granola, and chia seeds', 199.00, 'Smoothies', 380, 28.0, 45.0, 8.0, 6.0, TRUE, 'energetic,happy'),
            (1, 'Avocado Toast with Eggs', 'Multigrain toast topped with smashed avocado and poached eggs', 229.00, 'Breakfast', 420, 22.0, 35.0, 22.0, 7.0, TRUE, 'calm,focused'),
            (1, 'Grilled Fish with Veggies', 'Herb-marinated grilled fish with steamed seasonal vegetables', 349.00, 'Mains', 380, 40.0, 20.0, 14.0, 4.0, FALSE, 'focused,calm'),

            -- Spice Paradise
            (2, 'Butter Chicken', 'Creamy tomato-based curry with tender chicken pieces', 299.00, 'Main Course', 490, 32.0, 18.0, 28.0, 2.0, FALSE, 'comfort,happy'),
            (2, 'Paneer Tikka Masala', 'Smoky paneer cubes in rich spiced gravy', 269.00, 'Main Course', 420, 20.0, 22.0, 26.0, 3.0, TRUE, 'comfort,happy'),
            (2, 'Dal Makhani', 'Slow-cooked black lentils in buttery tomato gravy', 199.00, 'Main Course', 350, 16.0, 42.0, 12.0, 8.0, TRUE, 'comfort,calm'),
            (2, 'Chicken Biryani', 'Aromatic basmati rice layered with spiced chicken', 329.00, 'Rice', 650, 35.0, 75.0, 18.0, 3.0, FALSE, 'happy,energetic'),
            (2, 'Garlic Naan', 'Soft tandoor-baked bread with garlic butter', 59.00, 'Breads', 260, 7.0, 42.0, 6.0, 2.0, TRUE, 'comfort'),

            -- Pizza Planet
            (3, 'Margherita Pizza', 'Classic pizza with fresh mozzarella, tomato sauce, and basil', 299.00, 'Pizza', 550, 22.0, 65.0, 20.0, 3.0, TRUE, 'happy,comfort'),
            (3, 'Chicken BBQ Pizza', 'BBQ chicken, red onions, and mozzarella on thin crust', 399.00, 'Pizza', 680, 35.0, 70.0, 25.0, 2.0, FALSE, 'happy,energetic'),
            (3, 'Veggie Supreme', 'Loaded with bell peppers, olives, mushrooms, and corn', 349.00, 'Pizza', 480, 18.0, 58.0, 18.0, 5.0, TRUE, 'happy,calm'),
            (3, 'Garlic Bread', 'Crispy garlic bread with herbs and cheese', 149.00, 'Sides', 320, 8.0, 40.0, 14.0, 2.0, TRUE, 'comfort'),
            (3, 'Pasta Alfredo', 'Creamy white sauce pasta with mushrooms and herbs', 279.00, 'Pasta', 520, 16.0, 55.0, 24.0, 3.0, TRUE, 'comfort,calm'),

            -- Dragon Wok
            (4, 'Chicken Fried Rice', 'Wok-tossed rice with chicken, eggs, and vegetables', 229.00, 'Rice', 520, 25.0, 62.0, 16.0, 3.0, FALSE, 'happy,energetic'),
            (4, 'Veg Manchurian', 'Crispy vegetable balls in tangy Indo-Chinese sauce', 199.00, 'Starters', 380, 8.0, 45.0, 18.0, 4.0, TRUE, 'happy'),
            (4, 'Chicken Noodles', 'Stir-fried noodles with chicken and mixed vegetables', 249.00, 'Noodles', 480, 28.0, 55.0, 14.0, 3.0, FALSE, 'energetic,happy'),
            (4, 'Spring Rolls (6 pcs)', 'Crispy rolls stuffed with vegetables', 179.00, 'Starters', 290, 6.0, 35.0, 14.0, 3.0, TRUE, 'happy'),
            (4, 'Sweet Corn Soup', 'Warm and comforting sweet corn soup', 129.00, 'Soups', 150, 4.0, 22.0, 4.0, 2.0, TRUE, 'calm,comfort'),

            -- Protein Power House
            (5, 'Chicken Breast Meal', 'Grilled chicken breast with brown rice and steamed broccoli', 349.00, 'Mains', 450, 48.0, 38.0, 8.0, 5.0, FALSE, 'energetic,focused'),
            (5, 'Egg White Omelette', '6 egg whites with spinach, mushrooms, and peppers', 199.00, 'Breakfast', 220, 30.0, 8.0, 5.0, 2.0, TRUE, 'energetic,focused'),
            (5, 'Whey Protein Shake', 'Double chocolate whey protein shake with banana', 179.00, 'Shakes', 280, 35.0, 28.0, 4.0, 2.0, TRUE, 'energetic'),
            (5, 'Tuna Salad Bowl', 'High-protein tuna with mixed greens and olive oil', 299.00, 'Bowls', 350, 42.0, 12.0, 14.0, 4.0, FALSE, 'focused,calm'),
            (5, 'Paneer Protein Bowl', 'Cottage cheese with chickpeas, quinoa, and vegetables', 279.00, 'Bowls', 420, 32.0, 40.0, 16.0, 7.0, TRUE, 'energetic,focused'),

            -- South Spice
            (6, 'Masala Dosa', 'Crispy rice crepe with spiced potato filling and chutneys', 129.00, 'Breakfast', 350, 8.0, 52.0, 12.0, 4.0, TRUE, 'happy,comfort'),
            (6, 'Idli Sambar (4 pcs)', 'Soft steamed rice cakes with lentil stew', 99.00, 'Breakfast', 280, 10.0, 48.0, 4.0, 5.0, TRUE, 'calm,comfort'),
            (6, 'Curd Rice', 'Cooling yogurt rice with tempering', 109.00, 'Rice', 250, 8.0, 40.0, 6.0, 2.0, TRUE, 'calm'),
            (6, 'Filter Coffee', 'Traditional South Indian filter coffee', 49.00, 'Beverages', 80, 2.0, 10.0, 3.0, 0.0, TRUE, 'energetic,focused'),
            (6, 'Medu Vada (3 pcs)', 'Crispy lentil donuts with sambar and chutney', 89.00, 'Breakfast', 310, 12.0, 38.0, 12.0, 4.0, TRUE, 'happy,comfort')
        `);
        console.log('✅ Sample menu items created with nutrition data.');

    } else {
        console.log('ℹ️  Sample data already exists, skipping...');
    }

    console.log('\n🎉 Database setup complete!');
    console.log('\n📋 Login Credentials:');
    console.log('   Admin:      admin@fooddelivery.com / admin123');
    console.log('   Customer:   manjesh@email.com / user123');
    console.log('   Restaurant: owner@email.com / rest123');
    console.log('   Delivery:   delivery@email.com / delivery123');

    await connection.end();
    process.exit(0);
}

setupDatabase().catch(err => {
    console.error('❌ Database setup failed:', err.message);
    console.log('\n⚠️  Make sure MySQL is running and credentials in .env are correct.');
    process.exit(1);
});
