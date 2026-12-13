const Booking = require("../models/Booking");
const Event = require("../models/Event");

async function bookTickets(req, res, next) {
  try {
    const { tickets } = req.body;

    if (typeof tickets !== "number" || !Number.isInteger(tickets) || tickets < 1) {
      return res.status(400).json({
        success: false,
        message: "Tickets must be a whole number of at least 1.",
      });
    }

    const now = new Date();
    // The conditional update makes seat reservation atomic and prevents overselling.
    const event = await Event.findOneAndUpdate(
      {
        _id: req.params.id,
        date: { $gt: now },
        seatsAvailable: { $gte: tickets },
      },
      { $inc: { seatsAvailable: -tickets } },
      { new: true }
    );

    if (!event) {
      const existingEvent = await Event.findById(req.params.id);
      if (!existingEvent) {
        return res.status(404).json({ success: false, message: "Event not found." });
      }
      if (new Date(existingEvent.date) <= now) {
        return res.status(400).json({ success: false, message: "This event has already started and cannot be booked." });
      }
      return res.status(409).json({ success: false, message: "Not enough seats are available for this booking." });
    }

    const booking = new Booking({
      user: req.user._id,
      event: event._id,
      tickets,
      ticketPriceAtBooking: event.ticketPrice,
      totalPrice: event.ticketPrice * tickets,
      status: "confirmed",
      bookedAt: now,
    });

    try {
      await booking.save();
    } catch (error) {
      // Compensate the seat reservation if the booking document cannot be persisted.
      await Event.updateOne(
        { _id: event._id },
        { $inc: { seatsAvailable: tickets } }
      );
      throw error;
    }

    return res.status(201).json({
      success: true,
      message: "Tickets booked successfully.",
      booking,
    });
  } catch (error) {
    return next(error);
  }
}

async function listMyBookings(req, res, next) {
  try {
    const bookingQuery = Booking.find({ user: req.user._id });
    const bookings = typeof bookingQuery.populate === "function"
      ? await bookingQuery.populate("event").sort({ bookedAt: -1 })
      : await bookingQuery;
    return res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    return next(error);
  }
}

function sameId(left, right) {
  if (!left || !right) return false;
  return left.toString() === right.toString();
}

async function cancelBooking(req, res, next) {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }

    if (!sameId(booking.user, req.user._id)) {
      return res.status(403).json({ success: false, message: "You can only cancel your own bookings." });
    }

    if (booking.status !== "confirmed") {
      return res.status(409).json({ success: false, message: "This booking has already been cancelled." });
    }

    const eventId = booking.event && booking.event._id ? booking.event._id : booking.event;
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ success: false, message: "The event associated with this booking no longer exists." });
    }

    if (new Date(event.date) <= new Date()) {
      return res.status(400).json({ success: false, message: "A booking cannot be cancelled after the event has started." });
    }

    // Conditional status transition ensures two concurrent cancellation requests cannot both restore seats.
    const cancelledBooking = await Booking.findOneAndUpdate(
      { _id: booking._id, user: req.user._id, status: "confirmed" },
      { $set: { status: "cancelled", cancelledAt: new Date() } },
      { new: true }
    );

    if (!cancelledBooking) {
      return res.status(409).json({ success: false, message: "This booking has already been cancelled." });
    }

    try {
      const seatUpdate = await Event.updateOne(
        { _id: eventId },
        { $inc: { seatsAvailable: booking.tickets } }
      );
      if (seatUpdate.matchedCount === 0) {
        throw new Error("The event could not be found while restoring seats.");
      }
    } catch (error) {
      // Revert the status transition if restoring seats fails, so a retry remains possible.
      await Booking.findOneAndUpdate(
        { _id: booking._id, user: req.user._id, status: "cancelled" },
        { $set: { status: "confirmed", cancelledAt: null } },
        { new: true }
      );
      throw error;
    }

    return res.status(200).json({
      success: true,
      message: "Booking cancelled and seats restored successfully.",
      booking: cancelledBooking,
    });
  } catch (error) {
    return next(error);
  }
}

async function addEventSeats(req, res, next) {
  try {
    const { seats } = req.body;
    if (typeof seats !== "number" || !Number.isInteger(seats) || seats < 1) {
      return res.status(400).json({
        success: false,
        message: "Seats must be a positive whole number.",
      });
    }

    const event = await Event.findByIdAndUpdate(
      req.params.id,
      { $inc: { seatsAvailable: seats } },
      { new: true, runValidators: true }
    );

    if (!event) {
      return res.status(404).json({ success: false, message: "Event not found." });
    }

    return res.status(200).json({
      success: true,
      message: "Event seats added successfully.",
      event,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { bookTickets, listMyBookings, cancelBooking, addEventSeats };
