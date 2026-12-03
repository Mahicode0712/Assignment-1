const { EventEmitter } = require("node:events");

const appEvents = new EventEmitter();

appEvents.on("user.signup", (user) => {
    console.log(`[EVENT] New user registered: ${user.email}`);
});

appEvents.on("note.created", (note) => {
    console.log(`[EVENT] Note created: ${note.id}`);
});

appEvents.on("note.updated", (note) => {
    console.log(`[EVENT] Note updated: ${note.id}`);
});

appEvents.on("note.deleted", (noteId) => {
    console.log(`[EVENT] Note deleted: ${noteId}`);
});

appEvents.on("chat.message", (message) => {
    console.log(`[EVENT] Chat message from ${message.senderName}: ${message.text}`);
});

module.exports = appEvents;
