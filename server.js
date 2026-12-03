
require("dotenv").config();

const connectDatabase = require("./db");
const FanHooper = require("./models/FanHooper");

const express = require("express");
const cors = require("cors");
const path = require("path");
const Joi = require("joi");
const mongoose = require("mongoose");
const multer = require("multer");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname, "public")));

// Image upload folder
const uploadDirectory = path.join(__dirname, "public", "uploads");

fs.mkdirSync(uploadDirectory, { recursive: true });

// Multer image upload configuration
const imageTypes = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp"
};

const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, uploadDirectory);
    },

    filename: (req, file, callback) => {
        const filename =
            crypto.randomUUID() + imageTypes[file.mimetype];

        callback(null, filename);
    }
});

const upload = multer({
    storage: storage,

    limits: {
        fileSize: 5 * 1024 * 1024
    },

    fileFilter: (req, file, callback) => {
        if (imageTypes[file.mimetype]) {
            callback(null, true);
        } else {
            callback(new Error("Only JPG, PNG and WEBP images are allowed."));
        }
    }
});

// Remove unused uploaded images
const removeImage = (image) => {
    if (image && image.startsWith("uploads/")) {
        const filename = path.basename(image);

        fs.unlink(
            path.join(uploadDirectory, filename),
            () => {}
        );
    }
};

// NBA player data
const players = [
    {
        _id: 1,
        name: "ANTHONY EDWARDS",
        team: "MINNESOTA TIMBERWOLVES",
        position: "SG",
        image: "images/anthony.png"
    },
    {
        _id: 2,
        name: "VICTOR WEMBANYAMA",
        team: "SAN ANTONIO SPURS",
        position: "C",
        image: "images/victorw.png"
    },
    {
        _id: 3,
        name: "SHAI GILGEOUS-ALEXANDER",
        team: "OKLAHOMA CITY THUNDER",
        position: "PG/SG",
        image: "images/sga.png"
    },
    {
        _id: 4,
        name: "NIKOLA JOKIC",
        team: "DENVER NUGGETS",
        position: "C",
        image: "images/jokic.png"
    },
    {
        _id: 5,
        name: "LUKA DONCIC",
        team: "LOS ANGELES LAKERS",
        position: "PG",
        image: "images/luka.png"
    },
    {
        _id: 6,
        name: "JALEN BRUNSON",
        team: "NEW YORK KNICKS",
        position: "PG",
        image: "images/Brunson.png"
    },
    {
        _id: 7,
        name: "GIANNIS ANTETOKOUNMPO",
        team: "MILWAUKEE BUCKS",
        position: "PF",
        image: "images/giannis.png"
    },
    {
        _id: 8,
        name: "STEPHEN CURRY",
        team: "GOLDEN STATE WARRIORS",
        position: "PG",
        image: "images/curry.png"
    }
];

// Joi validation
const hooperSchema = Joi.object({
    name: Joi.string().trim().min(2).max(30).required(),

    position: Joi.string()
        .valid("PG", "SG", "SF", "PF", "C")
        .required(),

    playstyle: Joi.string()
        .valid(
            "Playmaker",
            "Sharpshooter",
            "Slasher",
            "Defender",
            "All-Around"
        )
        .required(),

    team: Joi.string().trim().min(2).max(50).required()
}).required();

// GET all NBA players
app.get("/api/players", (req, res) => {
    res.json(players);
});

// GET all fan hoopers from MongoDB
app.get("/api/fanhoopers", async (req, res) => {
    try {
        const fanHoopers = await FanHooper.find();

        res.json(fanHoopers);
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to load fan hoopers."
        });
    }
});

// POST - Add a fan hooper to MongoDB
app.post(
    "/api/fanhoopers",
    upload.single("image"),
    async (req, res) => {

        const image = req.file
            ? `uploads/${req.file.filename}`
            : null;

        const { error, value } = hooperSchema.validate(
            req.body,
            { abortEarly: false }
        );

        if (error) {
            removeImage(image);

            return res.status(400).json({
                success: false,
                message: "Invalid player information.",
                errors: error.details.map(
                    (detail) => detail.message
                )
            });
        }

        if (!image) {
            return res.status(400).json({
                success: false,
                message: "Please upload a player picture."
            });
        }

        try {
            const newHooper = new FanHooper({
                ...value,
                image: image
            });

            const savedHooper = await newHooper.save();

            return res.status(201).json({
                success: true,
                message: "Fan hooper added successfully!",
                hooper: savedHooper
            });

        } catch (error) {
            removeImage(image);

            return res.status(500).json({
                success: false,
                message: "Unable to save fan hooper."
            });
        }
    }
);

// PUT - Edit a fan hooper in MongoDB
app.put(
    "/api/fanhoopers/:id",
    upload.single("image"),
    async (req, res) => {

        const newImage = req.file
            ? `uploads/${req.file.filename}`
            : null;

        if (!mongoose.isValidObjectId(req.params.id)) {
            removeImage(newImage);

            return res.status(400).json({
                success: false,
                message: "Invalid fan hooper ID."
            });
        }

        const { error, value } = hooperSchema.validate(
            req.body,
            { abortEarly: false }
        );

        if (error) {
            removeImage(newImage);

            return res.status(400).json({
                success: false,
                message: "Invalid player information.",
                errors: error.details.map(
                    (detail) => detail.message
                )
            });
        }

        try {
            const hooper = await FanHooper.findById(req.params.id);

            if (!hooper) {
                removeImage(newImage);

                return res.status(404).json({
                    success: false,
                    message: "Fan hooper not found."
                });
            }

            const oldImage = hooper.image;

            hooper.name = value.name;
            hooper.position = value.position;
            hooper.playstyle = value.playstyle;
            hooper.team = value.team;

            if (newImage) {
                hooper.image = newImage;
            }

            const updatedHooper = await hooper.save();

            if (newImage) {
                removeImage(oldImage);
            }

            return res.status(200).json({
                success: true,
                message: "Fan hooper updated successfully!",
                hooper: updatedHooper
            });

        } catch (error) {
            removeImage(newImage);

            return res.status(500).json({
                success: false,
                message: "Unable to update fan hooper."
            });
        }
    }
);

// DELETE - Remove a fan hooper from MongoDB
app.delete("/api/fanhoopers/:id", async (req, res) => {

    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid fan hooper ID."
        });
    }

    try {
        const deletedHooper = await FanHooper.findByIdAndDelete(
            req.params.id
        );

        if (!deletedHooper) {
            return res.status(404).json({
                success: false,
                message: "Fan hooper not found."
            });
        }

        removeImage(deletedHooper.image);

        return res.status(200).json({
            success: true,
            message: "Fan hooper deleted successfully!",
            hooper: deletedHooper
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to delete fan hooper."
        });
    }
});

// Handle upload errors
app.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        return res.status(400).json({
            success: false,
            message: error.code === "LIMIT_FILE_SIZE"
                ? "Picture must be smaller than 5 MB."
                : error.message
        });
    }

    return res.status(400).json({
        success: false,
        message: error.message
    });
});

// Connect to MongoDB before starting the server
connectDatabase()
    .then(() => {
        app.listen(PORT, "0.0.0.0", () => {
            console.log(`Server running on port ${PORT}`);
        });
    })
    .catch((error) => {
        console.error("MongoDB connection failed:", error);
        process.exit(1);
    });
