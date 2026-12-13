const express = require("express");
const { register, login, publicUser } = require("../controllers/authController");
const authenticate = require("../middleware/authenticate");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", authenticate, (req, res) => {
  res.status(200).json({
    success: true,
    user: publicUser(req.user),
  });
});

module.exports = router;
