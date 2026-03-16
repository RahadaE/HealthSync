require("dotenv").config();   // Loads .env file

const OpenAI = require("openai");  // Import OpenAI package

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY  // Read key from .env
});

// ===============================
// Import Required Modules
// ===============================
const express = require("express");
const path = require("path");
const sqlite3 = require("sqlite3").verbose();

const app = express();

// ===============================
// Connect to SQLite Database
// ===============================
const db = new sqlite3.Database("./database.db", (err) => {
    if (err) {
        console.error("Database connection error:", err.message);
    } else {
        console.log("Connected to SQLite database.");
    }
});

// ===============================
// Create Users Table
// ===============================
db.run(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        age INTEGER,
        gender TEXT,
        height REAL,
        weight REAL,
        phone TEXT UNIQUE,
        password TEXT,
        hypertension INTEGER DEFAULT 0,
        diabetes INTEGER DEFAULT 0,
        healthy INTEGER DEFAULT 0,
        bmi REAL DEFAULT 0,
        bmr REAL DEFAULT 0
    )
`);

// ===============================
// Create Progress Tracking Table
// ===============================
db.run(`
    CREATE TABLE IF NOT EXISTS progress (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_phone TEXT,
        date TEXT,
        calories_consumed REAL DEFAULT 0,
        calories_burned REAL DEFAULT 0,
        workout_duration INTEGER DEFAULT 0,
        FOREIGN KEY (user_phone) REFERENCES users(phone)
    )
`);

// ===============================
// Database Migration: Add BMI and BMR columns if they don't exist
// ===============================
db.all("PRAGMA table_info(users)", (err, columns) => {
    if (err) {
        console.error("Error checking table structure:", err.message);
        return;
    }

    const columnNames = columns.map(col => col.name);
    const hasBMI = columnNames.includes('bmi');
    const hasBMR = columnNames.includes('bmr');

    if (!hasBMI) {
        db.run("ALTER TABLE users ADD COLUMN bmi REAL DEFAULT 0", (err) => {
            if (err) {
                console.error("Error adding BMI column:", err.message);
            } else {
                console.log("BMI column added successfully.");
            }
        });
    }

    if (!hasBMR) {
        db.run("ALTER TABLE users ADD COLUMN bmr REAL DEFAULT 0", (err) => {
            if (err) {
                console.error("Error adding BMR column:", err.message);
            } else {
                console.log("BMR column added successfully.");
            }
        });
    }
    if (!columnNames.includes('health_progress_stage')) {
        db.run("ALTER TABLE users ADD COLUMN health_progress_stage INTEGER DEFAULT 0", (err) => {
            if (err) {
                console.error("Error adding health_progress_stage column:", err.message);
            } else {
                console.log("health_progress_stage column added (adaptive plans).");
            }
        });
    }
});

// ===============================
// Middleware
// ===============================
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static("public"));

// ===============================
// LOGIN ROUTES
// ===============================

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "login.html"));
});

app.get("/login", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "login.html"));
});

// Handle Login (Name + Password)
app.post("/login", (req, res) => {

    if (!req.body.name || !req.body.password) {
        return res.send("Please enter name and password.");
    }

    const name = req.body.name.trim();
    const password = req.body.password.trim();

    db.get(
        "SELECT * FROM users WHERE name = ? AND password = ?",
        [name, password],
        (err, row) => {

            if (err) {
                console.error(err.message);
                return res.send("Database error.");
            }

            if (row) {
                // Check if health condition is already set. If so, go to dashboard.
                if (row.hypertension === 1 || row.diabetes === 1 || row.healthy === 1) {
                    res.redirect("/dashboard?phone=" + row.phone);
                } else {
                    res.redirect("/condition?phone=" + row.phone);
                }
            } else {
                res.send("Invalid name or password.");
            }
        }
    );
});

// ===============================
// REGISTER ROUTES
// ===============================
app.get("/register", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "register.html"));
});

app.post("/register", (req, res) => {

    const name = req.body.name;
    const age = parseInt(req.body.age, 10);
    const gender = req.body.gender;
    const height = parseFloat(req.body.height);
    const weight = parseFloat(req.body.weight);
    const phone = (req.body.phone || "").trim();
    const password = req.body.password;

    // Basic server-side phone validation: must be exactly 10 digits
    if (!/^[0-9]{10}$/.test(phone)) {
        return res.send("Phone number must be exactly 10 digits (numbers only).");
    }

    // Validate that age, height, and weight are positive (no zero/negative values)
    if (!age || age <= 0 || !Number.isFinite(age)) {
        return res.send("Age must be a positive number.");
    }
    if (!height || height <= 0 || !Number.isFinite(height)) {
        return res.send("Height must be a positive number.");
    }
    if (!weight || weight <= 0 || !Number.isFinite(weight)) {
        return res.send("Weight must be a positive number.");
    }

    const sql = `
        INSERT INTO users (name, age, gender, height, weight, phone, password)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    db.run(sql, [name, age, gender, height, weight, phone, password], function (err) {

        if (err) {
            console.error(err.message);
            return res.send("User already exists or error occurred.");
        }

        res.redirect("/condition?phone=" + phone);
    });
});

// ===============================
// CONDITION ROUTES
// ===============================

app.get("/condition", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "condition.html"));
});

app.post("/condition", (req, res) => {

    const phone = req.body.phone;
    const hypertension = req.body.hypertension ? 1 : 0;
    const diabetes = req.body.diabetes ? 1 : 0;
    const healthy = req.body.healthy ? 1 : 0;

    db.run(
        `UPDATE users
         SET hypertension = ?, diabetes = ?, healthy = ?
         WHERE phone = ?`,
        [hypertension, diabetes, healthy, phone],
        function (err) {

            if (err) {
                console.error(err.message);
                return res.send("Database error.");
            }

            // Redirect to dashboard after saving condition
            res.redirect("/dashboard?phone=" + phone);
        }
    );
});

// ===============================
// Helper Functions
// ===============================

// Calculate BMI
function calculateBMI(weight, height) {
    // BMI = weight (kg) / height (m)^2
    const heightInMeters = height / 100;
    return (weight / (heightInMeters * heightInMeters)).toFixed(2);
}

// Calculate Estimated Days to Healthy
function calculateEstimatedDaysToHealthy(user) {
    if (user.healthy === 1) return 0; // Already healthy

    let days = 30; // Base habit formation period

    // Age factor: +0.5 days per year over 30
    if (user.age > 30) {
        days += (user.age - 30) * 0.5;
    }

    // BMI factor
    const bmi = parseFloat(user.bmi || calculateBMI(user.weight, user.height));
    if (bmi > 25) {
        // Overweight/Obese: +2 days per BMI point over 25
        days += (bmi - 25) * 2;
    } else if (bmi < 18.5) {
        // Underweight: +2 days per BMI point under 18.5
        days += (18.5 - bmi) * 2;
    }

    // Condition factor
    if (user.diabetes === 1) days += 20;
    if (user.hypertension === 1) days += 15;

    return Math.round(days);
}

// Compute health progression stage: 0=Starting, 1=Improving, 2=Maintaining, 3=Healthy
// Based on days logged and workout consistency - drives adaptive meal/workout plans
function computeHealthProgressStage(daysLogged, totalWorkoutMinutes) {
    if (daysLogged < 7) return 0;           // Stage 0: Starting - strict plans
    if (daysLogged < 20) return 1;          // Stage 1: Improving - moderate
    if (daysLogged < 40) return 2;          // Stage 2: Maintaining - near healthy
    return 3;                                // Stage 3: Healthy - full variety
}

// Fetch and compute user's current progress stage from progress table
function getHealthProgressStage(phone, callback) {
    db.all(
        "SELECT workout_duration FROM progress WHERE user_phone = ?",
        [phone],
        (err, rows) => {
            if (err || !rows) return callback(0);
            const daysLogged = rows.length;
            const totalWorkoutMinutes = rows.reduce((s, r) => s + (r.workout_duration || 0), 0);
            const stage = computeHealthProgressStage(daysLogged, totalWorkoutMinutes);
            callback(stage);
        }
    );
}

// Recompute and update health_progress_stage for a user based on progress data
function updateHealthProgressStage(phone) {
    db.all(
        "SELECT date, workout_duration FROM progress WHERE user_phone = ? ORDER BY date ASC",
        [phone],
        (err, rows) => {
            if (err || !rows) return;
            const daysLogged = rows.length;
            const totalWorkoutMinutes = rows.reduce((sum, r) => sum + (r.workout_duration || 0), 0);
            const stage = computeHealthProgressStage(daysLogged, totalWorkoutMinutes);
            db.run(
                "UPDATE users SET health_progress_stage = ? WHERE phone = ?",
                [stage, phone],
                (updateErr) => {
                    if (updateErr) console.error("Error updating health_progress_stage:", updateErr.message);
                }
            );
        }
    );
}

// Calculate BMR (Basal Metabolic Rate) using Mifflin-St Jeor Equation
function calculateBMR(weight, height, age, gender) {
    // Men: BMR = 10 × weight(kg) + 6.25 × height(cm) - 5 × age(years) + 5
    // Women: BMR = 10 × weight(kg) + 6.25 × height(cm) - 5 × age(years) - 161
    let bmr = (10 * weight) + (6.25 * height) - (5 * age);
    if (gender.toLowerCase() === 'male') {
        bmr += 5;
    } else {
        bmr -= 161;
    }
    return Math.round(bmr);
}

// ===============================
// DASHBOARD ROUTES
// ===============================

app.get("/dashboard", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "dashboard.html"));
});

app.get("/meal-plan", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "meal-plan.html"));
});

app.get("/workout-plan", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "workout-plan.html"));
});

// API: Get user data with calculated BMI and BMR
app.get("/api/user/:phone", (req, res) => {
    const phone = req.params.phone;

    db.get("SELECT * FROM users WHERE phone = ?", [phone], (err, row) => {
        if (err) {
            console.error(err.message);
            return res.status(500).json({ error: "Database error" });
        }

        if (!row) {
            return res.status(404).json({ error: "User not found" });
        }

        // Calculate BMI and BMR
        const bmi = calculateBMI(row.weight, row.height);
        const bmr = calculateBMR(row.weight, row.height, row.age, row.gender);

        // Update database with calculated values
        db.run(
            "UPDATE users SET bmi = ?, bmr = ? WHERE phone = ?",
            [bmi, bmr, phone],
            (updateErr) => {
                if (updateErr) {
                    console.error(updateErr.message);
                }
            }
        );

        row.bmi = parseFloat(bmi);
        row.bmr = bmr;

        // Calculate Days to Healthy
        const totalEstimatedDays = calculateEstimatedDaysToHealthy(row);

        if (totalEstimatedDays === 0) {
            return res.json({
                ...row,
                daysToHealthy: 0
            });
        }

        // Count distinct logged days
        db.get(
            "SELECT COUNT(DISTINCT date) as daysLogged FROM progress WHERE user_phone = ?",
            [phone],
            (progressErr, progressRow) => {
                const daysLogged = progressRow ? progressRow.daysLogged : 0;
                const daysToHealthy = Math.max(0, totalEstimatedDays - daysLogged);

                res.json({
                    ...row,
                    daysToHealthy: daysToHealthy
                });
            }
        );
    });
});

// API: Get meal recommendations (adaptive - progresses toward healthy over time)
app.get("/api/meals/:phone", (req, res) => {
    const phone = req.params.phone;

    db.get("SELECT * FROM users WHERE phone = ?", [phone], (err, user) => {
        if (err || !user) {
            return res.status(500).json({ error: "User not found" });
        }

        getHealthProgressStage(phone, (stage) => {
            const bmr = calculateBMR(user.weight, user.height, user.age, user.gender);
            const tdee = Math.round(bmr * 1.5);
            const stageLabels = ["Starting", "Improving", "Maintaining", "Healthy"];
            const stageLabel = stageLabels[stage] || "Starting";

            let meals = [];
            let conditionLabel = "General";
            const hasDiabetes = user.diabetes === 1;
            const hasHypertension = user.hypertension === 1;

            // Stage 0=strict, 1=moderate, 2=near-healthy, 3=healthy (graduated)
            if (hasDiabetes && hasHypertension) {
                conditionLabel = "Diabetes & Hypertension";
                const plans = {
                    0: [ // Strict
                        { meal: "Breakfast", items: "Oatmeal (no sugar), Low-sodium yogurt, Whole grain toast", calories: Math.round(tdee * 0.25) },
                        { meal: "Lunch", items: "Grilled chicken salad (no salt), Quinoa, Steamed vegetables", calories: Math.round(tdee * 0.35) },
                        { meal: "Snack", items: "Apple with almond butter, Unsalted nuts", calories: Math.round(tdee * 0.10) },
                        { meal: "Dinner", items: "Baked fish (no salt), Brown rice, Herbs for flavor", calories: Math.round(tdee * 0.30) }
                    ],
                    1: [
                        { meal: "Breakfast", items: "Oatmeal with berries, Greek yogurt, Whole grain toast", calories: Math.round(tdee * 0.25) },
                        { meal: "Lunch", items: "Grilled chicken salad, Quinoa, Roasted vegetables, Light dressing", calories: Math.round(tdee * 0.35) },
                        { meal: "Snack", items: "Apple, Almond butter, Carrot sticks", calories: Math.round(tdee * 0.10) },
                        { meal: "Dinner", items: "Baked fish, Brown rice, Mixed vegetables, Lemon", calories: Math.round(tdee * 0.30) }
                    ],
                    2: [
                        { meal: "Breakfast", items: "Oatmeal, Greek yogurt, Berries, Whole grain toast", calories: Math.round(tdee * 0.25) },
                        { meal: "Lunch", items: "Chicken wrap, Quinoa bowl, Greens, Avocado", calories: Math.round(tdee * 0.35) },
                        { meal: "Snack", items: "Greek yogurt, Berries, Nuts", calories: Math.round(tdee * 0.10) },
                        { meal: "Dinner", items: "Salmon or chicken, Brown rice, Roasted vegetables", calories: Math.round(tdee * 0.30) }
                    ],
                    3: [ // Healthy - graduated
                        { meal: "Breakfast", items: "Scrambled eggs, Whole grain toast, Fresh fruit", calories: Math.round(tdee * 0.25) },
                        { meal: "Lunch", items: "Grilled chicken wrap, Mixed greens, Quinoa, Avocado", calories: Math.round(tdee * 0.35) },
                        { meal: "Snack", items: "Greek yogurt, Mixed berries", calories: Math.round(tdee * 0.10) },
                        { meal: "Dinner", items: "Salmon, Quinoa, Roasted vegetables", calories: Math.round(tdee * 0.30) }
                    ]
                };
                meals = plans[stage] || plans[0];
            } else if (hasDiabetes) {
                conditionLabel = "Diabetes";
                const plans = {
                    0: [
                        { meal: "Breakfast", items: "Oatmeal with berries, Greek yogurt, Whole grain toast (low glycemic)", calories: Math.round(tdee * 0.25) },
                        { meal: "Lunch", items: "Grilled chicken salad, Quinoa, Steamed vegetables", calories: Math.round(tdee * 0.35) },
                        { meal: "Snack", items: "Apple with almond butter, Nuts", calories: Math.round(tdee * 0.10) },
                        { meal: "Dinner", items: "Baked fish, Brown rice, Mixed vegetables", calories: Math.round(tdee * 0.30) }
                    ],
                    1: [
                        { meal: "Breakfast", items: "Oatmeal, Greek yogurt, Berries, Whole grain", calories: Math.round(tdee * 0.25) },
                        { meal: "Lunch", items: "Chicken salad, Quinoa, Roasted veggies, Olive oil", calories: Math.round(tdee * 0.35) },
                        { meal: "Snack", items: "Greek yogurt, Berries, Handful of nuts", calories: Math.round(tdee * 0.10) },
                        { meal: "Dinner", items: "Grilled chicken, Brown rice, Broccoli", calories: Math.round(tdee * 0.30) }
                    ],
                    2: [
                        { meal: "Breakfast", items: "Eggs, Whole grain toast, Fruit", calories: Math.round(tdee * 0.25) },
                        { meal: "Lunch", items: "Chicken wrap, Greens, Quinoa, Avocado", calories: Math.round(tdee * 0.35) },
                        { meal: "Snack", items: "Greek yogurt, Berries", calories: Math.round(tdee * 0.10) },
                        { meal: "Dinner", items: "Salmon or chicken, Quinoa, Vegetables", calories: Math.round(tdee * 0.30) }
                    ],
                    3: [
                        { meal: "Breakfast", items: "Scrambled eggs, Whole grain toast, Fresh fruit", calories: Math.round(tdee * 0.25) },
                        { meal: "Lunch", items: "Grilled chicken wrap, Mixed greens, Avocado", calories: Math.round(tdee * 0.35) },
                        { meal: "Snack", items: "Greek yogurt, Mixed berries", calories: Math.round(tdee * 0.10) },
                        { meal: "Dinner", items: "Salmon, Quinoa, Roasted vegetables", calories: Math.round(tdee * 0.30) }
                    ]
                };
                meals = plans[stage] || plans[0];
            } else if (hasHypertension) {
                conditionLabel = "Hypertension";
                const plans = {
                    0: [
                        { meal: "Breakfast", items: "Whole grain cereal, Low-fat milk, Banana, No added salt", calories: Math.round(tdee * 0.25) },
                        { meal: "Lunch", items: "Turkey sandwich (low sodium), Side salad, Herbs", calories: Math.round(tdee * 0.35) },
                        { meal: "Snack", items: "Carrot sticks, Hummus (low sodium)", calories: Math.round(tdee * 0.10) },
                        { meal: "Dinner", items: "Grilled chicken, Sweet potato, Broccoli, Lemon", calories: Math.round(tdee * 0.30) }
                    ],
                    1: [
                        { meal: "Breakfast", items: "Whole grain cereal, Milk, Banana, Berries", calories: Math.round(tdee * 0.25) },
                        { meal: "Lunch", items: "Turkey wrap, Salad, Olive oil dressing", calories: Math.round(tdee * 0.35) },
                        { meal: "Snack", items: "Hummus, Veggies, Whole grain crackers", calories: Math.round(tdee * 0.10) },
                        { meal: "Dinner", items: "Grilled chicken, Sweet potato, Greens", calories: Math.round(tdee * 0.30) }
                    ],
                    2: [
                        { meal: "Breakfast", items: "Eggs, Whole grain toast, Fruit", calories: Math.round(tdee * 0.25) },
                        { meal: "Lunch", items: "Chicken wrap, Greens, Avocado", calories: Math.round(tdee * 0.35) },
                        { meal: "Snack", items: "Greek yogurt, Berries", calories: Math.round(tdee * 0.10) },
                        { meal: "Dinner", items: "Salmon, Sweet potato, Roasted vegetables", calories: Math.round(tdee * 0.30) }
                    ],
                    3: [
                        { meal: "Breakfast", items: "Scrambled eggs, Whole grain toast, Fresh fruit", calories: Math.round(tdee * 0.25) },
                        { meal: "Lunch", items: "Grilled chicken wrap, Mixed greens, Avocado", calories: Math.round(tdee * 0.35) },
                        { meal: "Snack", items: "Greek yogurt, Mixed berries", calories: Math.round(tdee * 0.10) },
                        { meal: "Dinner", items: "Salmon, Quinoa, Roasted vegetables", calories: Math.round(tdee * 0.30) }
                    ]
                };
                meals = plans[stage] || plans[0];
            } else {
                conditionLabel = "Healthy";
                meals = [
                    { meal: "Breakfast", items: "Scrambled eggs, Whole grain toast, Fresh fruit", calories: Math.round(tdee * 0.25) },
                    { meal: "Lunch", items: "Grilled chicken wrap, Mixed greens, Avocado", calories: Math.round(tdee * 0.35) },
                    { meal: "Snack", items: "Greek yogurt, Mixed berries", calories: Math.round(tdee * 0.10) },
                    { meal: "Dinner", items: "Salmon, Quinoa, Roasted vegetables", calories: Math.round(tdee * 0.30) }
                ];
            }

            res.json({ meals, totalCalories: tdee, bmr, conditionLabel, progressStage: stage, stageLabel });
        });
    });
});

// API: Get workout plan (adaptive - progresses toward full fitness over time)
app.get("/api/workouts/:phone", (req, res) => {
    const phone = req.params.phone;

    db.get("SELECT * FROM users WHERE phone = ?", [phone], (err, user) => {
        if (err || !user) {
            return res.status(500).json({ error: "User not found" });
        }

        getHealthProgressStage(phone, (stage) => {
            const bmi = parseFloat(calculateBMI(user.weight, user.height));
            const stageLabels = ["Starting", "Improving", "Maintaining", "Healthy"];
            const stageLabel = stageLabels[stage] || "Starting";

            let workouts = [];
            let conditionLabel = "General";
            const hasDiabetes = user.diabetes === 1;
            const hasHypertension = user.hypertension === 1;

            // Stage 0=gentle, 1=moderate, 2=active, 3=full (graduated)
            if (hasDiabetes && hasHypertension) {
                conditionLabel = "Diabetes & Hypertension";
                const plans = {
                    0: [
                        { day: "Monday", type: "Walking", exercises: "Brisk walk (steady), 20 min", duration: 25, calories: 80 },
                        { day: "Tuesday", type: "Light Strength", exercises: "Resistance bands, Bodyweight, No straining", duration: 20, calories: 60 },
                        { day: "Wednesday", type: "Cardio", exercises: "Cycling or swimming (steady)", duration: 25, calories: 90 },
                        { day: "Thursday", type: "Rest", exercises: "Light stretching, Deep breathing", duration: 15, calories: 20 },
                        { day: "Friday", type: "Yoga", exercises: "Gentle yoga, Stretching", duration: 25, calories: 70 },
                        { day: "Saturday", type: "Walking", exercises: "Moderate walk", duration: 25, calories: 80 },
                        { day: "Sunday", type: "Active Rest", exercises: "Light stretching, Leisure walk", duration: 20, calories: 40 }
                    ],
                    1: [
                        { day: "Monday", type: "Walking", exercises: "Brisk walk 25 min", duration: 28, calories: 100 },
                        { day: "Tuesday", type: "Light Strength", exercises: "Light weights, Bands, Bodyweight", duration: 25, calories: 80 },
                        { day: "Wednesday", type: "Cardio", exercises: "Cycling, Elliptical (steady)", duration: 28, calories: 110 },
                        { day: "Thursday", type: "Yoga", exercises: "Yoga flow, Stretching", duration: 25, calories: 70 },
                        { day: "Friday", type: "Cardio", exercises: "Walking, Light jog intervals", duration: 28, calories: 110 },
                        { day: "Saturday", type: "Low Impact", exercises: "Pilates, Light resistance", duration: 25, calories: 80 },
                        { day: "Sunday", type: "Active Rest", exercises: "Light walk, Stretching", duration: 22, calories: 50 }
                    ],
                    2: [
                        { day: "Monday", type: "Cardio", exercises: "Brisk walking, Light jogging", duration: 32, calories: 130 },
                        { day: "Tuesday", type: "Strength Training", exercises: "Light weights, High reps, Core", duration: 28, calories: 100 },
                        { day: "Wednesday", type: "Cardio", exercises: "Cycling, Swimming", duration: 32, calories: 130 },
                        { day: "Thursday", type: "Yoga", exercises: "Yoga, Breathing exercises", duration: 28, calories: 90 },
                        { day: "Friday", type: "Cardio", exercises: "Walking, Jogging (moderate)", duration: 32, calories: 130 },
                        { day: "Saturday", type: "Low Impact", exercises: "Pilates, Resistance", duration: 28, calories: 100 },
                        { day: "Sunday", type: "Rest", exercises: "Light walk, Stretching", duration: 25, calories: 60 }
                    ],
                    3: [
                        { day: "Monday", type: "Cardio", exercises: "Walking, Jogging, Elliptical", duration: 35, calories: 160 },
                        { day: "Tuesday", type: "Strength Training", exercises: "Weights, Bodyweight, Core", duration: 30, calories: 120 },
                        { day: "Wednesday", type: "Cardio", exercises: "Cycling, Swimming, Steady pace", duration: 35, calories: 160 },
                        { day: "Thursday", type: "Yoga", exercises: "Yoga flow, Stretching", duration: 30, calories: 100 },
                        { day: "Friday", type: "Cardio", exercises: "Walking, Jogging, Treadmill", duration: 35, calories: 160 },
                        { day: "Saturday", type: "Strength Training", exercises: "Full body, Resistance", duration: 30, calories: 120 },
                        { day: "Sunday", type: "Active Rest", exercises: "Light walk, Stretching", duration: 25, calories: 70 }
                    ]
                };
                workouts = plans[stage] || plans[0];
            } else if (hasDiabetes) {
                conditionLabel = "Diabetes";
                const plans = {
                    0: [
                        { day: "Monday", type: "Cardio", exercises: "Brisk walking, Steady cycling", duration: 28, calories: 120 },
                        { day: "Tuesday", type: "Light Strength", exercises: "Resistance bands, Bodyweight", duration: 22, calories: 80 },
                        { day: "Wednesday", type: "Cardio", exercises: "Swimming, Elliptical (steady)", duration: 28, calories: 120 },
                        { day: "Thursday", type: "Rest", exercises: "Light stretching", duration: 15, calories: 25 },
                        { day: "Friday", type: "Cardio", exercises: "Walking, Light jogging", duration: 28, calories: 120 },
                        { day: "Saturday", type: "Yoga", exercises: "Yoga flow, Stretching", duration: 25, calories: 70 },
                        { day: "Sunday", type: "Active Rest", exercises: "Light walk, Stretching", duration: 20, calories: 45 }
                    ],
                    1: [
                        { day: "Monday", type: "Cardio", exercises: "Brisk walking, Cycling", duration: 32, calories: 150 },
                        { day: "Tuesday", type: "Strength Training", exercises: "Light weights, Bands, Bodyweight", duration: 26, calories: 100 },
                        { day: "Wednesday", type: "Cardio", exercises: "Swimming, Elliptical", duration: 32, calories: 150 },
                        { day: "Thursday", type: "Yoga", exercises: "Yoga flow, Stretching", duration: 28, calories: 85 },
                        { day: "Friday", type: "Cardio", exercises: "Walking, Jogging (moderate)", duration: 32, calories: 150 },
                        { day: "Saturday", type: "Strength Training", exercises: "Bodyweight, Core", duration: 26, calories: 100 },
                        { day: "Sunday", type: "Active Rest", exercises: "Light walk, Stretching", duration: 22, calories: 55 }
                    ],
                    2: [
                        { day: "Monday", type: "Cardio", exercises: "Running, Cycling", duration: 35, calories: 180 },
                        { day: "Tuesday", type: "Strength Training", exercises: "Weight training, Core", duration: 30, calories: 120 },
                        { day: "Wednesday", type: "Cardio", exercises: "Swimming, Elliptical", duration: 35, calories: 180 },
                        { day: "Thursday", type: "Yoga", exercises: "Yoga flow, Stretching", duration: 30, calories: 95 },
                        { day: "Friday", type: "Strength Training", exercises: "Full body, Light weights", duration: 30, calories: 120 },
                        { day: "Saturday", type: "Cardio", exercises: "Cycling, Walking intervals", duration: 35, calories: 180 },
                        { day: "Sunday", type: "Rest", exercises: "Light walk", duration: 25, calories: 65 }
                    ],
                    3: [
                        { day: "Monday", type: "Cardio", exercises: "Running, Jump rope", duration: 35, calories: 200 },
                        { day: "Tuesday", type: "Strength Training", exercises: "Weight training, Core", duration: 35, calories: 180 },
                        { day: "Wednesday", type: "Cardio", exercises: "Cycling, Swimming", duration: 35, calories: 200 },
                        { day: "Thursday", type: "Yoga", exercises: "Yoga flow, Stretching", duration: 30, calories: 100 },
                        { day: "Friday", type: "Strength Training", exercises: "Full body workout", duration: 35, calories: 180 },
                        { day: "Saturday", type: "Cardio", exercises: "Cycling, Swimming", duration: 35, calories: 200 },
                        { day: "Sunday", type: "Rest", exercises: "Light walk", duration: 25, calories: 60 }
                    ]
                };
                workouts = plans[stage] || plans[0];
            } else if (hasHypertension) {
                conditionLabel = "Hypertension";
                const plans = {
                    0: [
                        { day: "Monday", type: "Cardio", exercises: "Walking, Light jogging, Elliptical", duration: 28, calories: 110 },
                        { day: "Tuesday", type: "Light Strength", exercises: "Light weights, High reps, Breathe continuously", duration: 22, calories: 75 },
                        { day: "Wednesday", type: "Cardio", exercises: "Cycling, Swimming", duration: 28, calories: 110 },
                        { day: "Thursday", type: "Yoga", exercises: "Yoga, Breathing exercises", duration: 28, calories: 80 },
                        { day: "Friday", type: "Cardio", exercises: "Walking, Treadmill (moderate)", duration: 28, calories: 110 },
                        { day: "Saturday", type: "Low Impact", exercises: "Pilates, Light resistance", duration: 25, calories: 75 },
                        { day: "Sunday", type: "Rest", exercises: "Light walk, Stretching", duration: 20, calories: 45 }
                    ],
                    1: [
                        { day: "Monday", type: "Cardio", exercises: "Walking, Jogging, Elliptical", duration: 32, calories: 135 },
                        { day: "Tuesday", type: "Light Strength", exercises: "Light weights, Bands, Breathe steadily", duration: 26, calories: 95 },
                        { day: "Wednesday", type: "Cardio", exercises: "Cycling, Swimming", duration: 32, calories: 135 },
                        { day: "Thursday", type: "Yoga", exercises: "Yoga, Stretching, Breathing", duration: 30, calories: 95 },
                        { day: "Friday", type: "Cardio", exercises: "Walking, Treadmill", duration: 32, calories: 135 },
                        { day: "Saturday", type: "Low Impact", exercises: "Pilates, Resistance", duration: 28, calories: 95 },
                        { day: "Sunday", type: "Rest", exercises: "Light walk, Stretching", duration: 22, calories: 55 }
                    ],
                    2: [
                        { day: "Monday", type: "Cardio", exercises: "Walking, Jogging, Elliptical", duration: 35, calories: 155 },
                        { day: "Tuesday", type: "Strength Training", exercises: "Light weights, High reps, Core", duration: 30, calories: 115 },
                        { day: "Wednesday", type: "Cardio", exercises: "Cycling, Swimming", duration: 35, calories: 155 },
                        { day: "Thursday", type: "Yoga", exercises: "Yoga flow, Breathing", duration: 30, calories: 100 },
                        { day: "Friday", type: "Cardio", exercises: "Walking, Treadmill, Jogging", duration: 35, calories: 155 },
                        { day: "Saturday", type: "Strength Training", exercises: "Bodyweight, Resistance", duration: 30, calories: 115 },
                        { day: "Sunday", type: "Rest", exercises: "Light walk", duration: 25, calories: 65 }
                    ],
                    3: [
                        { day: "Monday", type: "Cardio", exercises: "Walking, Jogging, Elliptical", duration: 38, calories: 175 },
                        { day: "Tuesday", type: "Strength Training", exercises: "Weight training, Core", duration: 32, calories: 140 },
                        { day: "Wednesday", type: "Cardio", exercises: "Cycling, Swimming", duration: 38, calories: 175 },
                        { day: "Thursday", type: "Yoga", exercises: "Yoga flow, Stretching", duration: 32, calories: 110 },
                        { day: "Friday", type: "Strength Training", exercises: "Full body, Light-moderate weights", duration: 32, calories: 140 },
                        { day: "Saturday", type: "Cardio", exercises: "Cycling, Swimming", duration: 38, calories: 175 },
                        { day: "Sunday", type: "Rest", exercises: "Light walk, Stretching", duration: 25, calories: 70 }
                    ]
                };
                workouts = plans[stage] || plans[0];
            } else {
                conditionLabel = "Healthy";
                if (bmi < 18.5) {
                    workouts = [
                        { day: "Monday", type: "Strength Training", exercises: "Push-ups, Squats, Lunges, Planks", duration: 30, calories: 150 },
                        { day: "Tuesday", type: "Cardio", exercises: "Walking, Jogging", duration: 20, calories: 120 },
                        { day: "Wednesday", type: "Strength Training", exercises: "Dumbbell exercises, Bodyweight", duration: 30, calories: 150 },
                        { day: "Thursday", type: "Rest", exercises: "Light stretching", duration: 15, calories: 30 },
                        { day: "Friday", type: "Full Body", exercises: "Circuit training", duration: 35, calories: 180 },
                        { day: "Saturday", type: "Cardio", exercises: "Cycling or Swimming", duration: 25, calories: 140 },
                        { day: "Sunday", type: "Rest", exercises: "Yoga or stretching", duration: 20, calories: 40 }
                    ];
                } else if (bmi >= 18.5 && bmi < 25) {
                    workouts = [
                        { day: "Monday", type: "Cardio", exercises: "Running, Jump rope", duration: 30, calories: 200 },
                        { day: "Tuesday", type: "Strength Training", exercises: "Weight training, Core", duration: 35, calories: 180 },
                        { day: "Wednesday", type: "HIIT", exercises: "High-intensity interval training", duration: 25, calories: 220 },
                        { day: "Thursday", type: "Yoga", exercises: "Yoga flow, Stretching", duration: 30, calories: 100 },
                        { day: "Friday", type: "Strength Training", exercises: "Full body workout", duration: 35, calories: 180 },
                        { day: "Saturday", type: "Cardio", exercises: "Cycling, Swimming", duration: 30, calories: 200 },
                        { day: "Sunday", type: "Rest", exercises: "Light walk", duration: 20, calories: 60 }
                    ];
                } else {
                    workouts = [
                        { day: "Monday", type: "Cardio", exercises: "Walking, Jogging, Elliptical", duration: 40, calories: 250 },
                        { day: "Tuesday", type: "Strength Training", exercises: "Light weights, Bodyweight", duration: 30, calories: 150 },
                        { day: "Wednesday", type: "Cardio", exercises: "Cycling, Swimming", duration: 40, calories: 250 },
                        { day: "Thursday", type: "Low Impact", exercises: "Yoga, Pilates", duration: 30, calories: 120 },
                        { day: "Friday", type: "Cardio", exercises: "Walking, Treadmill", duration: 40, calories: 250 },
                        { day: "Saturday", type: "Strength Training", exercises: "Resistance training", duration: 30, calories: 150 },
                        { day: "Sunday", type: "Active Rest", exercises: "Light walk, Stretching", duration: 25, calories: 80 }
                    ];
                }
            }

            res.json({ workouts, bmi: bmi.toFixed(2), conditionLabel, progressStage: stage, stageLabel });
        });
    });
});

// API: Get progress data for chart - consistent format for ALL accounts
app.get("/api/progress/:phone", (req, res) => {
    const phone = req.params.phone;

    db.all(
        "SELECT date, calories_consumed, calories_burned FROM progress WHERE user_phone = ? ORDER BY date ASC",
        [phone],
        (err, rows) => {
            if (err) {
                return res.status(500).json({ dates: [], caloriesConsumed: [], caloriesBurned: [], netCalories: [] });
            }

            // If no data, return empty arrays (same format for all accounts)
            if (!rows || rows.length === 0) {
                return res.json({
                    dates: [],
                    caloriesConsumed: [],
                    caloriesBurned: [],
                    netCalories: []
                });
            }

            // Take last 7 days (most recent) and ensure chronological order (oldest first) for chart
            const sorted = rows
                .map(r => ({
                    date: String(r.date || '').trim(),
                    calories_consumed: parseFloat(r.calories_consumed) || 0,
                    calories_burned: parseFloat(r.calories_burned) || 0
                }))
                .filter(r => r.date)
                .sort((a, b) => a.date.localeCompare(b.date));
            const last7 = sorted.slice(-7);

            const dates = last7.map(r => r.date);
            const caloriesConsumed = last7.map(r => r.calories_consumed);
            const caloriesBurned = last7.map(r => r.calories_burned);
            const netCalories = caloriesConsumed.map((c, i) => c - caloriesBurned[i]);

            res.json({ dates, caloriesConsumed, caloriesBurned, netCalories });
        }
    );
});

// API: Save progress data (also updates adaptive plan stage)
app.post("/api/progress", (req, res) => {
    const { phone, date, caloriesConsumed, caloriesBurned, workoutDuration, updateType } = req.body;

    // First, check if a record for this user and date exists
    db.get(
        "SELECT * FROM progress WHERE user_phone = ? AND date = ?",
        [phone, date],
        (err, row) => {
            if (err) {
                console.error(err.message);
                return res.status(500).json({ error: "Failed to check progress" });
            }

            if (row) {
                // Determine what to update based on updateType
                let query = "";
                let params = [];

                if (updateType === 'meal') {
                    query = "UPDATE progress SET calories_consumed = ? WHERE id = ?";
                    params = [caloriesConsumed || 0, row.id];
                } else if (updateType === 'workout') {
                    query = "UPDATE progress SET calories_burned = ?, workout_duration = ? WHERE id = ?";
                    params = [caloriesBurned || 0, workoutDuration || 0, row.id];
                } else {
                    // Fallback to original dashboard behavior
                    query = "UPDATE progress SET calories_consumed = ?, calories_burned = ?, workout_duration = ? WHERE id = ?";
                    params = [caloriesConsumed || 0, caloriesBurned || 0, workoutDuration || 0, row.id];
                }

                db.run(query, params, function (updateErr) {
                    if (updateErr) {
                        console.error(updateErr.message);
                        return res.status(500).json({ error: "Failed to update progress" });
                    }
                    if (phone) updateHealthProgressStage(phone);
                    res.json({ success: true, id: row.id, action: 'updated' });
                });
            } else {
                // If it doesn't exist, insert a new row
                db.run(
                    `INSERT INTO progress (user_phone, date, calories_consumed, calories_burned, workout_duration)
                     VALUES (?, ?, ?, ?, ?)`,
                    [phone, date, caloriesConsumed || 0, caloriesBurned || 0, workoutDuration || 0],
                    function (insertErr) {
                        if (insertErr) {
                            console.error(insertErr.message);
                            return res.status(500).json({ error: "Failed to save progress" });
                        }
                        if (phone) updateHealthProgressStage(phone);
                        res.json({ success: true, id: this.lastID, action: 'inserted' });
                    }
                );
            }
        }
    );
});

// ===============================
// AI Health Chatbot API
// ===============================
// Fallback responses when OpenAI API is not available
function getFallbackChatResponse(message) {
    const msg = message.toLowerCase().trim();
    if (/hi|hello|hey/.test(msg)) {
        return "Hello! I'm HealthSync AI. I can help with general health, nutrition, and fitness questions. What would you like to know?";
    }
    if (/(how\s*to\s*gain\s*weight|gain\s*weight|put\s*on\s*weight|weight\s*gain)/.test(msg)) {
        return "To gain weight in a healthy way: aim for a small calorie surplus (about 250–500 kcal/day), eat more often (3 meals + 2–3 snacks), choose calorie-dense nutritious foods (nuts, peanut butter, olive oil, avocado, milk/curd, eggs, rice, potatoes), and add strength training 3–4 days/week to build muscle. Prioritize protein (about 1.6–2.2 g/kg/day) and sleep 7–9 hours. If you’re losing weight unintentionally or have medical conditions, consult a doctor/dietitian.";
    }
    if (/(how\s*to\s*lose\s*weight|lose\s*weight|weight\s*loss|burn\s*fat|reduce\s*weight)/.test(msg)) {
        return "For healthy weight loss: target a modest calorie deficit (about 300–500 kcal/day), eat high-protein and high-fiber foods (dal/beans, eggs, chicken/fish/paneer, vegetables, fruits, whole grains), limit sugary drinks/ultra-processed snacks, and do regular activity (150+ min/week cardio + 2–3 days strength training). Track progress weekly, not daily. If you have diabetes/hypertension or take medicines, confirm plans with your doctor.";
    }
    if (/(suggest\s*a\s*weekly\s*meal\s*plan|weekly\s*meal\s*plan|7\s*day\s*meal\s*plan|meal\s*plan\s*for\s*a\s*week)/.test(msg)) {
        return "Sample weekly meal plan (general):\n\nMon: B: oats + milk + banana | L: rice/roti + dal + veg + curd | D: grilled paneer/chicken + salad + roti\nTue: B: eggs/paneer bhurji + toast | L: quinoa/khichdi + salad | D: fish/chana curry + brown rice\nWed: B: poha/upma + peanuts | L: roti + rajma/chole + veg | D: veggie stir-fry + tofu/paneer\nThu: B: smoothie (milk/curd + fruit + nuts) | L: chicken/paneer wrap + salad | D: dal + sabzi + roti\nFri: B: idli/dosa + sambar | L: biryani-style veg + raita (portion-controlled) | D: soup + grilled protein\nSat: B: yogurt + fruit + nuts | L: roti + dal + veg | D: homemade bowl (rice + protein + veg)\nSun: B: omelet + fruit | L: family meal—keep half plate veggies | D: light dinner (khichdi/salad + protein)\n\nTell me your goal (gain/lose/maintain), diet type (veg/non-veg), and any diabetes/hypertension to personalize.";
    }
    if (/(normal\s*bmi|healthy\s*bmi|ideal\s*bmi)/.test(msg)) {
        return "For most adults, a “normal/healthy” BMI is **18.5 to 24.9**. Under 18.5 is underweight, 25–29.9 is overweight, and 30+ is obese. BMI doesn’t account for muscle mass, so athletes may look ‘high’ despite being healthy. For personalized advice, consult a clinician.";
    }
    if (/(normal\s*bmr|healthy\s*bmr|ideal\s*bmr)/.test(msg)) {
        return "There isn’t one “normal” BMR number — it varies a lot by age, sex, height, and weight. As a rough range, many adults fall around **1200–2000 kcal/day** at rest, but your personal BMR can be higher or lower. Your dashboard calculates your BMR and estimated daily needs (TDEE).";
    }
    if (/(normal\s*hypertension|normal\s*blood\s*pressure|ideal\s*blood\s*pressure|normal\s*bp)/.test(msg)) {
        return "Typical adult blood pressure categories: **Normal:** <120 / <80 mmHg. **Elevated:** 120–129 and <80. **Hypertension stage 1:** 130–139 or 80–89. **Stage 2:** ≥140 or ≥90. A single reading isn’t a diagnosis—use proper technique and follow your doctor’s guidance.";
    }
    if (/(normal\s*diabetic\s*level|normal\s*diabetes\s*level|normal\s*blood\s*sugar|normal\s*glucose|sugar\s*level\s*normal)/.test(msg)) {
        return "Common blood sugar reference ranges (adults): **Fasting:** 70–99 mg/dL (3.9–5.5 mmol/L). **2 hours after meals:** usually <140 mg/dL (<7.8 mmol/L). **HbA1c:** <5.7% is normal; 5.7–6.4% prediabetes; ≥6.5% diabetes. Targets can differ if you already have diabetes—confirm with your doctor.";
    }
    if (/bmi|weight|body mass/.test(msg)) {
        return "BMI (Body Mass Index) is a measure of body fat based on height and weight. A BMI under 18.5 is underweight, 18.5-25 is normal, 25-30 is overweight, and over 30 is obese. Your dashboard shows your personalized BMI. For accurate advice, consult a healthcare provider.";
    }
    if (/bmr|calories|metabolism|burn/.test(msg)) {
        return "BMR (Basal Metabolic Rate) is the calories your body burns at rest. It depends on age, gender, height, and weight. Your dashboard displays your BMR and TDEE. Eating below TDEE helps weight loss; above helps weight gain. Always speak to a doctor before major diet changes.";
    }
    if (/diabetes|sugar|blood glucose/.test(msg)) {
        return "For diabetes management: eat balanced meals, limit simple carbs, choose whole grains, and maintain regular meal times. Exercise helps control blood sugar. This is general info only - please follow your doctor's specific advice for your condition.";
    }
    if (/hypertension|blood pressure|bp/.test(msg)) {
        return "For healthy blood pressure: reduce sodium, eat more fruits and vegetables, stay active, limit alcohol, and manage stress. DASH diet is often recommended. Always take prescribed medications and see your doctor regularly.";
    }
    if (/workout|exercise|fitness|gym/.test(msg)) {
        return "Check your Workout Plan for a weekly schedule tailored to your profile. Aim for at least 150 min of moderate activity per week. Mix cardio, strength, and flexibility. Start slow if you're new - consistency matters more than intensity.";
    }
    if (/meal|diet|food|nutrition|eat/.test(msg)) {
        return "Your Meal Plan has personalized recommendations based on your health profile. Focus on whole foods, plenty of vegetables, lean protein, and stay hydrated. For specific dietary needs, a registered dietitian can help.";
    }
    if (/help|what can you do/.test(msg)) {
        return "I can answer general questions about health, nutrition, fitness, BMI, BMR, diabetes, hypertension, and lifestyle. I cannot diagnose, prescribe, or handle emergencies - always see a doctor for that. What would you like to know?";
    }
    return "I can help with general health, nutrition, and fitness topics like BMI, BMR, diabetes, hypertension, workouts, and meal plans. Ask me something specific, or check your dashboard for your personalized Meal Plan and Workout Plan. For medical advice, please consult a doctor.";
}

app.post("/api/chat", async (req, res) => {
    const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
    const { message, history = [] } = req.body || {};

    if (!message || typeof message !== "string") {
        return res.status(400).json({ error: "Message is required." });
    }

    // Use fallback when no API key - chatbot works without OpenAI
    if (!OPENAI_API_KEY) {
        console.log("Chat: Using fallback (OPENAI_API_KEY not set)");
        const reply = getFallbackChatResponse(message);
        return res.json({ reply });
    }

    // Build conversation for the AI model
    const messages = [
        {
            role: "system",
            content:
                "You are HealthSync AI, a friendly preventive health assistant. " +
                "Answer in simple, clear language. You can explain general health, nutrition, " +
                "fitness, BMI, BMR, diabetes, hypertension, and healthy lifestyle changes. " +
                "You must NOT give emergency advice, must NOT prescribe medicines, and must NOT " +
                "replace a real doctor. Always remind users to see a qualified doctor for " +
                "diagnosis, prescriptions, or urgent symptoms like chest pain, trouble breathing, " +
                "severe pain, or anything that feels like an emergency."
        },
        ...history
            .filter(
                (m) =>
                    m &&
                    typeof m.content === "string" &&
                    (m.role === "user" || m.role === "assistant")
            )
            .map((m) => ({ role: m.role, content: m.content })),
        { role: "user", content: message }
    ];

    try {
        const apiRes = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${OPENAI_API_KEY}`
            },
            body: JSON.stringify({
                model: "gpt-4o-mini",
                messages,
                max_tokens: 400,
                temperature: 0.4
            })
        });

        if (!apiRes.ok) {
            const errorText = await apiRes.text();
            console.error("OpenAI API error:", apiRes.status, errorText);
            // Use fallback on API error instead of failing
            const reply = getFallbackChatResponse(message);
            return res.json({ reply });
        }

        const data = await apiRes.json();
        const reply =
            data?.choices?.[0]?.message?.content?.trim() ||
            getFallbackChatResponse(message);

        return res.json({ reply });
    } catch (err) {
        console.error("Chatbot error:", err);
        // Use fallback on network/server errors
        const reply = getFallbackChatResponse(message);
        return res.json({ reply });
    }
});

// ===============================
// Start Server
// ===============================
app.listen(3000, () => {
    console.log("HealthSync running at:");
    console.log("http://localhost:3000/");
});
