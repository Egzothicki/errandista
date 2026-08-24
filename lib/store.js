// Tiny JSON-file store. Deliberately dependency-free for the MVP:
// single process, low write volume, atomic rename on save.
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let db = { errands: [] };

function load() {
  try {
    db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    if (!Array.isArray(db.errands)) db.errands = [];
  } catch {
    db = { errands: [] };
  }
}

let saveTimer = null;
function save() {
  // debounce bursts; atomic write via temp file + rename
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
    fs.renameSync(tmp, DB_FILE);
  }, 50);
}

load();

module.exports = { db, save };
