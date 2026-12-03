const express = require("express");
const crypto = require("node:crypto");
const store = require("../store/store");
const appEvents = require("../events");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate);

router.get("/", (req, res) => {
    let notes = store.getNotes();
    if (req.user.role !== "admin") {
        notes = notes.filter((note) => note.ownerId === req.user.id);
    }
    res.json({ count: notes.length, notes });
});

router.post("/", (req, res) => {
    const { title, content } = req.body;
    if (!title || !content) {
        return res.status(400).json({ message: "Title and content are required" });
    }

    const note = {
        id: crypto.randomUUID(),
        title: title.trim(),
        content: content.trim(),
        ownerId: req.user.id,
        ownerName: req.user.name,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    const notes = store.getNotes();
    notes.push(note);
    store.saveNotes(notes);
    appEvents.emit("note.created", note);
    res.status(201).json({ message: "Note created", note });
});

router.get("/:id", (req, res) => {
    const note = store.getNotes().find((item) => item.id === req.params.id);
    if (!note) {
        return res.status(404).json({ message: "Note not found" });
    }
    if (req.user.role !== "admin" && note.ownerId !== req.user.id) {
        return res.status(403).json({ message: "You do not have permission" });
    }
    res.json({ note });
});

router.put("/:id", (req, res) => {
    const notes = store.getNotes();
    const note = notes.find((item) => item.id === req.params.id);
    if (!note) {
        return res.status(404).json({ message: "Note not found" });
    }
    if (req.user.role !== "admin" && note.ownerId !== req.user.id) {
        return res.status(403).json({ message: "You do not have permission" });
    }

    if (req.body.title !== undefined) {
        if (!req.body.title.trim()) {
            return res.status(400).json({ message: "Title cannot be empty" });
        }
        note.title = req.body.title.trim();
    }
    if (req.body.content !== undefined) {
        if (!req.body.content.trim()) {
            return res.status(400).json({ message: "Content cannot be empty" });
        }
        note.content = req.body.content.trim();
    }
    note.updatedAt = new Date().toISOString();
    store.saveNotes(notes);
    appEvents.emit("note.updated", note);
    res.json({ message: "Note updated", note });
});

router.delete("/:id", (req, res) => {
    const notes = store.getNotes();
    const note = notes.find((item) => item.id === req.params.id);
    if (!note) {
        return res.status(404).json({ message: "Note not found" });
    }
    if (req.user.role !== "admin" && note.ownerId !== req.user.id) {
        return res.status(403).json({ message: "You do not have permission" });
    }

    store.saveNotes(notes.filter((item) => item.id !== req.params.id));
    appEvents.emit("note.deleted", req.params.id);
    res.json({ message: "Note deleted", id: req.params.id });
});

module.exports = router;
