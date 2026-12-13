const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
  {
    eventCode: {
      type: String,
      required: [true, "Event code is required."],
      unique: true,
      trim: true,
      uppercase: true,
      minlength: 3,
      maxlength: 30,
    },
    name: {
      type: String,
      required: [true, "Event name is required."],
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    venue: {
      type: String,
      required: [true, "Venue is required."],
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    category: {
      type: String,
      required: [true, "Event category is required."],
      enum: ["concert", "conference", "sports", "theatre", "other"],
      lowercase: true,
      trim: true,
    },
    date: {
      type: Date,
      required: [true, "Event date and time are required."],
    },
    ticketPrice: {
      type: Number,
      required: [true, "Ticket price is required."],
      min: [0, "Ticket price cannot be negative."],
    },
    seatsAvailable: {
      type: Number,
      required: [true, "Available seats are required."],
      min: [0, "Available seats cannot be negative."],
      validate: {
        validator: Number.isInteger,
        message: "Available seats must be a whole number.",
      },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Event || mongoose.model("Event", eventSchema);
