/* =====================================
   SAFETEXT 8.0
   BACKEND SERVER
===================================== */

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const { analyzeWithLocalEngine } = require("./aiService");

const app = express();
const PORT = process.env.PORT || 3000;

// 1. Security
app.use(helmet());

app.use(cors({
    origin: [
        "http://127.0.0.1:5500",
        "http://localhost:5500"
    ],
    methods: ["GET", "POST"],
    allowedHeaders: ["Content-Type"]
}));

app.use(express.json({ limit: "100kb" }));

// 2. Request limit
const analyzeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
        success: false,
        error: "Too many requests. Please try again later."
    }
});

// 3. Backend status
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "SafeText Backend is running.",
        version: "8.0",
        engine: "Advanced Local Detection Engine",
        status: "Active"
    });
});

// 4. Message analysis API
app.post("/api/analyze", analyzeLimiter, (req, res) => {
    try {
        const message = req.body.message;

        const messageType =
            req.body.messageType ||
            req.body.type ||
            "auto";

        if (
            typeof message !== "string" ||
            !message.trim()
        ) {
            return res.status(400).json({
                success: false,
                error: "Please enter a message to analyze."
            });
        }

        if (message.length > 10000) {
            return res.status(400).json({
                success: false,
                error: "Message exceeds the 10,000 character limit."
            });
        }

        // Use the advanced engine from aiService.js
        const analysis = analyzeWithLocalEngine(
            message,
            messageType
        );

        return res.status(200).json({
            success: true,
            ...analysis
        });

    } catch (error) {
        console.error("Analysis Error:", error);

        return res.status(500).json({
            success: false,
            error: "Unable to analyze the message."
        });
    }
});

// 5. Error handler
app.use((err, req, res, next) => {
    console.error("Server Error:", err.message);

    res.status(500).json({
        success: false,
        error: "Internal server error."
    });
});

// 6. Start server
app.listen(PORT, () => {
    console.log("--------------------------------");
    console.log("       SAFETEXT BACKEND 8.0");
    console.log("--------------------------------");
    console.log("Server running on port " + PORT);
    console.log("Local URL: http://localhost:" + PORT);
    console.log("API: http://localhost:" + PORT + "/api/analyze");
    console.log("Engine: Advanced Local Detection Engine");
    console.log("AI Model: Not Connected");
    console.log("--------------------------------");
});