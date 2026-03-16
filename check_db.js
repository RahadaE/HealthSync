const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.db');

db.all("SELECT id, name, phone FROM users WHERE name = 'minnu'", [], (err, uRows) => {
    if (err) return console.error(err);
    uRows.forEach(u => {
        console.log(`USER: id=${u.id}, name=${u.name}, phone=${u.phone}`);
        db.all("SELECT id, user_phone, date, calories_consumed, calories_burned FROM progress WHERE user_phone = ?", [u.phone], (err, pRows) => {
            if (err) return console.error(err);
            console.log(`PROGRESS COUNT: ${pRows.length}`);
            pRows.forEach(p => {
                console.log(`  PROGRESS: id=${p.id}, date=${p.date}, phone=${p.user_phone}, in=${p.calories_consumed}, out=${p.calories_burned}`);
            });
            if (uRows.indexOf(u) === uRows.length - 1) db.close();
        });
    });
    if (uRows.length === 0) {
        console.log("No user minnu found");
        db.close();
    }
});
