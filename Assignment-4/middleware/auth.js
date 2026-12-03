const jwt = require("jsonwebtoken");

function authenticate(req, res, next) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Authentication token is required" });
    }

    try {
        const token = header.slice(7);
        req.user = jwt.verify(token, process.env.JWT_SECRET || "development-only-secret");
        next();
    } catch (error) {
        return res.status(401).json({ message: "Invalid or expired token" });
    }
}

function authorize(...roles) {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ message: "You do not have permission" });
        }
        next();
    };
}

module.exports = { authenticate, authorize };
