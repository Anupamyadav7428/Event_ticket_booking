const express = require("express");
const authenticate = require("../middleware/authenticate");
const { listMyBookings, cancelBooking } = require("../controllers/bookingController");

const router = express.Router();

router.use(authenticate);
router.get("/me", listMyBookings);
router.post("/:id/cancel", cancelBooking);

module.exports = router;
