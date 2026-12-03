
const mongoose = require("mongoose");

const fanHooperSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 30
    },

    position: {
        type: String,
        required: true,
        enum: ["PG", "SG", "SF", "PF", "C"]
    },

    playstyle: {
        type: String,
        required: true,
        enum: [
            "Playmaker",
            "Sharpshooter",
            "Slasher",
            "Defender",
            "All-Around"
        ]
    },

    team: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 50
    },

    image: {
        type: String,
        required: true
    }
});

const FanHooper = mongoose.model("FanHooper", fanHooperSchema);

module.exports = FanHooper;
