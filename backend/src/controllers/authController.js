const bcrypt = require("bcryptjs");
const User = require("../models/User");
const createAuthToken = require("../utils/createAuthToken");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_MAX_PASSWORD_BYTES = 72;

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

async function register(req, res, next) {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (name.length < 2 || name.length > 80 || email.length > 254 || !EMAIL_PATTERN.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Provide a valid name and email address.",
      });
    }

    if (password.length < 8 || Buffer.byteLength(password, "utf8") > BCRYPT_MAX_PASSWORD_BYTES) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters and no more than 72 UTF-8 bytes.",
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email is already registered.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = new User({
      name,
      email,
      password: hashedPassword,
      role: "user",
    });

    await user.save();
    const token = createAuthToken(user);

    return res.status(201).json({
      success: true,
      message: "Registration successful.",
      token,
      user: publicUser(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email is already registered.",
      });
    }
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!EMAIL_PATTERN.test(email) || email.length > 254 || !password ||
        Buffer.byteLength(password, "utf8") > BCRYPT_MAX_PASSWORD_BYTES) {
      return res.status(400).json({
        success: false,
        message: "A valid email and password are required.",
      });
    }

    const user = await User.findOne({ email }).select("+password");
    const passwordMatches = user ? await bcrypt.compare(password, user.password) : false;

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token: createAuthToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { register, login, publicUser };
