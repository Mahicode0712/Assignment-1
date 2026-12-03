require("dotenv").config();

const http = require("node:http");
const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const crypto = require("node:crypto");
const store = require("./store/store");
const appEvents = require("./events");
const authRoutes = require("./routes/authRoute");
const notesRoutes = require("./routes/notesRoute");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 4000;

app.use(express.json());

app.get("/", (req, res) => {
    res.json({ message: "Secure Connect and Communication API is running" });
});

app.use("/api/auth", authRoutes);
app.use("/api/notes", notesRoutes);

app.use((req, res) => {
    res.status(404).json({ message: "Route not found" });
});

app.use((err, req, res, next) => {
    console.error(err);
    res.status(err.statusCode || 500).json({
        message: err.message || "Internal server error"
    });
});

io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) {
        return next(new Error("Authentication token is required"));
    }
    try {
        socket.user = jwt.verify(
            token,
            process.env.JWT_SECRET || "development-only-secret"
        );
        next();
    } catch (error) {
        next(new Error("Invalid or expired token"));
    }
});

io.on("connection", (socket) => {
    console.log(`[SOCKET] ${socket.user.name} connected: ${socket.id}`);
    socket.join(`user:${socket.user.id}`);

    socket.on("chat:message", (payload) => {
        const text = typeof payload === "string" ? payload : payload && payload.text;
        if (!text || !text.trim()) {
            socket.emit("chat:error", { message: "Message cannot be empty" });
            return;
        }

        const message = {
            id: crypto.randomUUID(),
            senderId: socket.user.id,
            senderName: socket.user.name,
            text: text.trim(),
            timestamp: new Date().toISOString()
        };
        appEvents.emit("chat.message", message);
        io.emit("chat:message", message);
    });

    socket.on("disconnect", () => {
        console.log(`[SOCKET] ${socket.user.name} disconnected`);
    });
});

async function seedAdmin() {
    if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
        return;
    }

    const users = store.getUsers();
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
    if (!users.some((user) => user.email === email)) {
        users.push({
            id: crypto.randomUUID(),
            name: process.env.ADMIN_NAME || "Admin",
            email,
            passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 10),
            role: "admin",
            createdAt: new Date().toISOString()
        });
        store.saveUsers(users);
        console.log(`[BOOTSTRAP] Admin account ready: ${email}`);
    }
}

seedAdmin()
    .then(() => {
        server.listen(PORT, () => {
            console.log(`Server is running on http://localhost:${PORT}`);
        });
    })
    .catch((error) => {
        console.error("Startup failed:", error.message);
        process.exit(1);
    });
