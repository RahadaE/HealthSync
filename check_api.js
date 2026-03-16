const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.db');

const phone = '1234567891'; // From my previous check

db.all(
    "SELECT * FROM progress WHERE user_phone = ? ORDER BY date DESC LIMIT 7",
    [phone],
    (err, rows) => {
        if (err) {
            console.error(err);
            db.close();
            return;
        }

        console.log('--- RAW ROWS ---');
        console.log(rows);

        if (rows.length === 0) {
            console.log('No data');
        } else {
            const dates = rows.map(r => r.date).reverse();
            const caloriesConsumed = rows.map(r => r.calories_consumed || 0).reverse();
            const caloriesBurned = rows.map(r => r.calories_burned || 0).reverse();
            const netCalories = caloriesConsumed.map((c, i) => c - caloriesBurned[i]);

            const result = { dates, caloriesConsumed, caloriesBurned, netCalories };
            console.log('\n--- API RESULT ---');
            console.log(JSON.stringify(result, null, 2));
        }
        db.close();
    }
);
