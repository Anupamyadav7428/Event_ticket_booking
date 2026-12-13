const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorizeAdmin = require("../middleware/authorizeAdmin");
const {
  listUpcomingEvents,
  searchEvents,
  createEvent,
  updateEvent,
  deleteEvent,
} = require("../controllers/eventController");
const { bookTickets, addEventSeats } = require("../controllers/bookingController");

const router = express.Router();

router.use(authenticate);
router.get("/search", searchEvents);
router.get("/", listUpcomingEvents);
router.post("/:id/book", bookTickets);
router.post("/:id/add-seats", authorizeAdmin, addEventSeats);
router.post("/", authorizeAdmin, createEvent);
router.put("/:id", authorizeAdmin, updateEvent);
router.delete("/:id", authorizeAdmin, deleteEvent);

module.exports = router;
