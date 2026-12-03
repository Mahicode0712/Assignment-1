const fs = require("fs");
const path = require("path");

const dataDir = path.join(__dirname, "..", "data");
const usersFile = path.join(dataDir, "users.json");
const notesFile = path.join(dataDir, "notes.json");

fs.mkdirSync(dataDir, { recursive: true });

function read(file) {
    if (!fs.existsSync(file)) {
        fs.writeFileSync(file, "[]", "utf8");
    }
    return JSON.parse(fs.readFileSync(file, "utf8"));
}

function write(file, value) {
    fs.writeFileSync(file, JSON.stringify(value, null, 2), "utf8");
}

const store = {
    getUsers: () => read(usersFile),
    saveUsers: (users) => write(usersFile, users),
    getNotes: () => read(notesFile),
    saveNotes: (notes) => write(notesFile, notes)
};

module.exports = store;
