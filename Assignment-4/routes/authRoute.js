const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("node:crypto");
const store = require("../store/store");
const appEvents = require("../events");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();

function publicUser(user) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt
    };
}

router.post("/signup", async (req, res, next) => {
    try {
        const name = req.body.name || req.body.Name;
        const email = req.body.email || req.body.Email;
        const password = req.body.password || req.body.Password;
        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            !name.trim() ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({ message: "Name, email, and password are required" });
        }
        if (password.length < 6) {
            return res.status(400).json({ message: "Password must be at least 6 characters" });
        }

        const users = store.getUsers();
        const normalizedEmail = email.trim().toLowerCase();
        if (users.some((user) => user.email === normalizedEmail)) {
            return res.status(409).json({ message: "Email is already registered" });
        }

        const user = {
            id: crypto.randomUUID(),
            name: name.trim(),
            email: normalizedEmail,
            passwordHash: await bcrypt.hash(password, 10),
            role: "user",
            createdAt: new Date().toISOString()
        };
        users.push(user);
        store.saveUsers(users);
        appEvents.emit("user.signup", publicUser(user));

        res.status(201).json({
            message: "Signup successful",
            user: publicUser(user)
        });
    } catch (error) {
        next(error);
    }
});

router.post("/login", async (req, res, next) => {
    try {
        const email = req.body.email || req.body.Email;
        const password = req.body.password || req.body.Password;
        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({ message: "Email and password are required" });
        }

        const user = store.getUsers().find(
            (item) => item.email === email.trim().toLowerCase()
        );
        if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role, name: user.name },
            process.env.JWT_SECRET || "development-only-secret",
            { expiresIn: process.env.JWT_EXPIRES_IN || "1h" }
        );

        res.json({
            message: "Login successful",
            token,
            user: publicUser(user)
        });
    } catch (error) {
        next(error);
    }
});

router.get("/profile", authenticate, (req, res) => {
    const user = store.getUsers().find((item) => item.id === req.user.id);
    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }
    res.json({ user: publicUser(user) });
});

router.get("/users", authenticate, authorize("admin"), (req, res) => {
    const users = store.getUsers().map(publicUser);
    res.json({ count: users.length, users });
});

router.patch("/users/:id/role", authenticate, authorize("admin"), (req, res) => {
    const { role } = req.body;
    if (!["user", "admin"].includes(role)) {
        return res.status(400).json({ message: "Role must be user or admin" });
    }

    const users = store.getUsers();
    const user = users.find((item) => item.id === req.params.id);
    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    user.role = role;
    store.saveUsers(users);
    res.json({ message: "User role updated", user: publicUser(user) });
});

module.exports = router;
