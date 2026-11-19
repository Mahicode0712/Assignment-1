const mongoose = require("mongoose");

const validateObjectId = (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid product ID" });
    }
    next();
};

const validateStockChange = (req, res, next) => {
    if (
        typeof req.body.change !== "number" ||
        !Number.isInteger(req.body.change) ||
        req.body.change === 0
    ) {
        return res.status(400).json({
            message: "change must be a non-zero whole number"
        });
    }
    next();
};

module.exports = { validateObjectId, validateStockChange };
