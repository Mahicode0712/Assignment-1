const express = require("express");
const Product = require("../models/Product");
const { validateObjectId, validateStockChange } = require("../middleware/validate");

const router = express.Router();

router.get("/", async (req, res, next) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
        const filter = {};

        if (req.query.category) {
            filter.category = new RegExp(`^${req.query.category}$`, "i");
        }
        if (req.query.supplier) {
            filter.supplier = new RegExp(`^${req.query.supplier}$`, "i");
        }
        if (req.query.search) {
            const search = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.$or = [
                { name: new RegExp(search, "i") },
                { sku: new RegExp(search, "i") }
            ];
        }

        if (req.query.minPrice !== undefined || req.query.maxPrice !== undefined) {
            filter.price = {};
            if (req.query.minPrice !== undefined) {
                filter.price.$gte = Number(req.query.minPrice);
            }
            if (req.query.maxPrice !== undefined) {
                filter.price.$lte = Number(req.query.maxPrice);
            }
            if (Number.isNaN(filter.price.$gte) || Number.isNaN(filter.price.$lte)) {
                return res.status(400).json({ message: "Price filters must be numbers" });
            }
        }

        let sort = { createdAt: -1 };
        if (req.query.sort) {
            const [field, direction] = req.query.sort.replace(/^\-/, "").split(":");
            const allowedFields = ["name", "price", "quantity", "createdAt"];
            if (allowedFields.includes(field)) {
                const descending = req.query.sort.startsWith("-") || direction === "desc";
                sort = { [field]: descending ? -1 : 1 };
            }
        }

        const totalItems = await Product.countDocuments(filter);
        const products = await Product.find(filter)
            .sort(sort)
            .skip((page - 1) * limit)
            .limit(limit);

        res.json({
            totalItems,
            totalPages: Math.ceil(totalItems / limit),
            currentPage: page,
            pageSize: limit,
            products
        });
    } catch (err) {
        next(err);
    }
});

router.post("/", async (req, res, next) => {
    try {
        const product = await Product.create(req.body);
        res.status(201).json({
            message: "Product created successfully",
            product
        });
    } catch (err) {
        next(err);
    }
});

router.get("/low-stock", async (req, res, next) => {
    try {
        const products = await Product.find({
            $expr: { $lte: ["$quantity", "$reorderLevel"] }
        }).sort({ quantity: 1 });
        res.json({ count: products.length, lowStockProducts: products });
    } catch (err) {
        next(err);
    }
});

router.get("/summary", async (req, res, next) => {
    try {
        const summary = await Product.aggregate([
            {
                $group: {
                    _id: "$category",
                    totalItems: { $sum: 1 },
                    totalQuantity: { $sum: "$quantity" },
                    totalStockValue: {
                        $sum: { $multiply: ["$price", "$quantity"] }
                    },
                    avgPrice: { $avg: "$price" }
                }
            },
            {
                $project: {
                    _id: 0,
                    category: "$_id",
                    totalItems: 1,
                    totalQuantity: 1,
                    totalStockValue: { $round: ["$totalStockValue", 2] },
                    avgPrice: { $round: ["$avgPrice", 2] }
                }
            },
            { $sort: { category: 1 } }
        ]);

        res.json({ categories: summary.length, summary });
    } catch (err) {
        next(err);
    }
});

router.get("/:id", validateObjectId, async (req, res, next) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }
        res.json(product);
    } catch (err) {
        next(err);
    }
});

router.put("/:id", validateObjectId, async (req, res, next) => {
    try {
        const product = await Product.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }
        res.json({ message: "Product updated successfully", product });
    } catch (err) {
        next(err);
    }
});

router.patch("/:id/stock", validateObjectId, validateStockChange, async (req, res, next) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        const newQuantity = product.quantity + req.body.change;
        if (newQuantity < 0) {
            return res.status(400).json({
                message: "Insufficient stock",
                availableQuantity: product.quantity
            });
        }

        product.quantity = newQuantity;
        await product.save();
        res.json({ message: "Stock updated successfully", product });
    } catch (err) {
        next(err);
    }
});

router.delete("/:id", validateObjectId, async (req, res, next) => {
    try {
        const product = await Product.findByIdAndDelete(req.params.id);
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }
        res.json({ message: "Product deleted successfully", product });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
