import {
  registerUser,
  loginUser,
  getCurrentUser
} from "../services/auth.service.js";
import { env } from "../config/env.js";
import {
  rotateRefreshToken,
  revokeRefreshToken,
} from "../services/refresh-token.service.js";


export const register = async (req, res) => {
  const user = await registerUser(req.body);

  res.status(201).json({
    status: "success",
    message: "Account created successfully",
    data: {
      user,
    },
  });
};


export const login = async (req, res) => {
  const { user, accessToken, refreshToken } = await loginUser(req.body);

  res.cookie("accessToken", accessToken, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 15 * 60 * 1000,
  });

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/api/v1/auth",
  });

  res.status(200).json({
    status: "success",
    message: "Login successful",
    data: {
      user,
    },
  });
};


export const getMe = async (req, res) => {
  const user = await getCurrentUser(req.user.id);

  res.status(200).json({
    status: "success",
    data: {
      user,
    },
  });
};


export const logout = async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;

  if (refreshToken) {
    await revokeRefreshToken(refreshToken);
  }

  res.clearCookie("accessToken", {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1/auth",
  });

  res.status(200).json({
    status: "success",
    message: "Logged out successfully",
  });
};


export const refresh = async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;

  if (!refreshToken) {
    return res.status(401).json({
      status: "error",
      message: "Refresh token is required",
    });
  }

  const { accessToken, refreshToken: newRefreshToken } =
    await rotateRefreshToken(refreshToken);

  res.cookie("accessToken", accessToken, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 15 * 60 * 1000,
    path: "/",
  });

  res.cookie("refreshToken", newRefreshToken, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/api/v1/auth",
  });

  res.status(200).json({
    status: "success",
    message: "Tokens refreshed successfully",
  });
};