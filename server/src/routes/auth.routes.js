import { Router } from "express";

import validate from "../middleware/validate.middleware.js";
import {
  registerSchema,
  loginSchema,
} from "../validators/auth.validator.js";

import {
  register,
  login,
  getMe,
  logout,
  refresh,
} from "../controllers/auth.controller.js";

import authenticate from "../middleware/auth.middleware.js";

const router = Router();

router.post(
  "/register",
  validate(registerSchema),
  register
);

router.post(
  "/login",
  validate(loginSchema),
  login
);

router.get("/protected", authenticate, (req, res) => {
  res.status(200).json({
    status: "success",
    message: "You are authenticated",
    userId: req.user.id,
  });
});

router.post("/refresh", refresh);

router.get("/me", authenticate, getMe);

router.post("/logout", logout);

export default router;