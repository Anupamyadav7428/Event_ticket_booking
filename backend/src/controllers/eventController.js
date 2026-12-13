const Event = require("../models/Event");
const Booking = require("../models/Booking");

const ALLOWED_CATEGORIES = new Set(["concert", "conference", "sports", "theatre", "other"]);
const EDITABLE_FIELDS = ["eventCode", "name", "venue", "category", "date", "ticketPrice", "seatsAvailable"];

function parseEventPayload(payload, { partial = false } = {}) {
  const data = {};
  const errors = [];

  for (const field of EDITABLE_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(payload, field)) continue;
    data[field] = payload[field];
  }

  if (!partial) {
    for (const field of ["eventCode", "name", "venue", "category", "date", "ticketPrice", "seatsAvailable"]) {
      if (data[field] === undefined || data[field] === null || data[field] === "") {
        errors.push(`${field} is required.`);
      }
    }
  }

  if (data.eventCode !== undefined) {
    if (typeof data.eventCode !== "string" || data.eventCode.trim().length < 3 || data.eventCode.trim().length > 30) {
      errors.push("Event code must contain between 3 and 30 characters.");
    } else {
      data.eventCode = data.eventCode.trim().toUpperCase();
    }
  }

  for (const field of ["name", "venue"]) {
    if (data[field] !== undefined) {
      const maxLength = field === "name" ? 120 : 160;
      if (typeof data[field] !== "string" ||
          data[field].trim().length < 2 ||
          data[field].trim().length > maxLength) {
        errors.push(`${field} must contain between 2 and ${maxLength} characters.`);
      } else {
        data[field] = data[field].trim();
      }
    }
  }

  if (data.category !== undefined) {
    if (typeof data.category !== "string" || !ALLOWED_CATEGORIES.has(data.category.trim().toLowerCase())) {
      errors.push("Category must be concert, conference, sports, theatre, or other.");
    } else {
      data.category = data.category.trim().toLowerCase();
    }
  }

  if (data.date !== undefined) {
    const date = new Date(data.date);
    if (Number.isNaN(date.getTime())) {
      errors.push("Event date must be a valid date and time.");
    } else {
      data.date = date;
    }
  }

  if (data.ticketPrice !== undefined) {
    const price = Number(data.ticketPrice);
    if (!Number.isFinite(price) || price < 0) {
      errors.push("Ticket price must be a non-negative number.");
    } else {
      data.ticketPrice = price;
    }
  }

  if (data.seatsAvailable !== undefined) {
    const seats = Number(data.seatsAvailable);
    if (!Number.isInteger(seats) || seats < 0) {
      errors.push("Available seats must be a non-negative whole number.");
    } else {
      data.seatsAvailable = seats;
    }
  }

  return { data, errors };
}

function sendValidationError(res, errors) {
  return res.status(400).json({
    success: false,
    message: "Event validation failed.",
    errors,
  });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function listUpcomingEvents(_req, res, next) {
  try {
    const events = await Event.find({ date: { $gt: new Date() } }).sort({ date: 1 });
    return res.status(200).json({ success: true, count: events.length, events });
  } catch (error) {
    return next(error);
  }
}

async function searchEvents(req, res, next) {
  try {
    const query = { date: { $gt: new Date() } };
    const { q, category, startDate, endDate, minPrice, maxPrice } = req.query;

    if (q) {
      if (typeof q !== "string" || q.trim().length > 100) {
        return res.status(400).json({ success: false, message: "Search text must be 100 characters or fewer." });
      }
      const pattern = new RegExp(escapeRegex(q.trim()), "i");
      query.$or = [
        { name: pattern },
        { venue: pattern },
        { category: pattern },
        { eventCode: pattern },
      ];
    }

    if (category) {
      const normalized = String(category).trim().toLowerCase();
      if (!ALLOWED_CATEGORIES.has(normalized)) {
        return res.status(400).json({ success: false, message: "Invalid event category." });
      }
      query.category = normalized;
    }

    if (startDate || endDate) {
      const range = { ...query.date };
      if (startDate) {
        const start = new Date(startDate);
        if (Number.isNaN(start.getTime())) {
          return res.status(400).json({ success: false, message: "startDate must be a valid date." });
        }
        range.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        if (Number.isNaN(end.getTime())) {
          return res.status(400).json({ success: false, message: "endDate must be a valid date." });
        }
        end.setHours(23, 59, 59, 999);
        range.$lte = end;
      }
      if (range.$gte && range.$lte && range.$gte > range.$lte) {
        return res.status(400).json({ success: false, message: "startDate cannot be after endDate." });
      }
      query.date = range;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      const price = {};
      if (minPrice !== undefined) {
        price.$gte = Number(minPrice);
        if (!Number.isFinite(price.$gte) || price.$gte < 0) {
          return res.status(400).json({ success: false, message: "minPrice must be a non-negative number." });
        }
      }
      if (maxPrice !== undefined) {
        price.$lte = Number(maxPrice);
        if (!Number.isFinite(price.$lte) || price.$lte < 0) {
          return res.status(400).json({ success: false, message: "maxPrice must be a non-negative number." });
        }
      }
      if (price.$gte !== undefined && price.$lte !== undefined && price.$gte > price.$lte) {
        return res.status(400).json({ success: false, message: "minPrice cannot exceed maxPrice." });
      }
      query.ticketPrice = price;
    }

    const events = await Event.find(query).sort({ date: 1 });
    return res.status(200).json({ success: true, count: events.length, events });
  } catch (error) {
    return next(error);
  }
}

async function createEvent(req, res, next) {
  try {
    const { data, errors } = parseEventPayload(req.body);
    if (errors.length) return sendValidationError(res, errors);

    const existing = await Event.findOne({ eventCode: data.eventCode });
    if (existing) {
      return res.status(409).json({ success: false, message: "An event with this event code already exists." });
    }

    const event = new Event({ ...data, createdBy: req.user._id });
    await event.save();
    return res.status(201).json({ success: true, message: "Event created successfully.", event });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "An event with this event code already exists." });
    }
    return next(error);
  }
}

async function updateEvent(req, res, next) {
  try {
    const { data, errors } = parseEventPayload(req.body, { partial: true });
    if (errors.length) return sendValidationError(res, errors);
    if (Object.keys(data).length === 0) {
      return res.status(400).json({ success: false, message: "Provide at least one editable event field." });
    }

    const current = await Event.findById(req.params.id);
    if (!current) return res.status(404).json({ success: false, message: "Event not found." });

    if (data.eventCode && data.eventCode !== current.eventCode) {
      const duplicate = await Event.findOne({ eventCode: data.eventCode, _id: { $ne: req.params.id } });
      if (duplicate) {
        return res.status(409).json({ success: false, message: "An event with this event code already exists." });
      }
    }

    const event = await Event.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
    return res.status(200).json({ success: true, message: "Event updated successfully.", event });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "An event with this event code already exists." });
    }
    return next(error);
  }
}

async function deleteEvent(req, res, next) {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: "Event not found." });

    const existingBooking = await Booking.findOne({ event: event._id });
    if (existingBooking) {
      return res.status(409).json({
        success: false,
        message: "An event with existing bookings cannot be deleted.",
      });
    }

    const deletedEvent = await Event.findByIdAndDelete(req.params.id);
    if (!deletedEvent) return res.status(404).json({ success: false, message: "Event not found." });
    return res.status(200).json({ success: true, message: "Event deleted successfully." });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listUpcomingEvents,
  searchEvents,
  createEvent,
  updateEvent,
  deleteEvent,
  parseEventPayload,
};
