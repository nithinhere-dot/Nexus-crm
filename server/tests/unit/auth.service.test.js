import { beforeEach, describe, expect, it, vi } from "vitest";

import User from "../../src/models/user.js";
import {
  getCurrentUser,
  loginUser,
  registerUser,
} from "../../src/services/auth.service.js";
import { verifyPassword } from "../../src/services/password.service.js";
import { createRefreshToken } from "../../src/services/refresh-token.service.js";
import { generateAccessToken } from "../../src/services/token.service.js";

vi.mock("../../src/models/user.js", () => ({
  default: {
    findOne: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock("../../src/services/password.service.js", () => ({
  verifyPassword: vi.fn(),
}));

vi.mock("../../src/services/refresh-token.service.js", () => ({
  createRefreshToken: vi.fn(),
}));

vi.mock("../../src/services/token.service.js", () => ({
  generateAccessToken: vi.fn(),
}));

const registrationInput = {
  name: "Asha",
  email: "asha@example.com",
  password: "Secret@123",
};

describe("registerUser", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("registers a new user and returns the public user fields", async () => {
    const createdUser = {
      _id: "user-1",
      name: registrationInput.name,
      email: registrationInput.email,
      password: "hashed-password",
      isEmailVerified: false,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    };
    User.findOne.mockResolvedValue(null);
    User.create.mockResolvedValue(createdUser);

    const result = await registerUser(registrationInput);

    expect(User.findOne).toHaveBeenCalledWith({
      email: registrationInput.email,
    });
    expect(User.create).toHaveBeenCalledWith(registrationInput);
    expect(result).toEqual({
      id: createdUser._id,
      name: createdUser.name,
      email: createdUser.email,
      isEmailVerified: false,
      createdAt: createdUser.createdAt,
    });
    expect(result).not.toHaveProperty("password");
  });

  it("throws 409 when the email is already registered", async () => {
    User.findOne.mockResolvedValue({
      _id: "existing-user",
      email: registrationInput.email,
    });

    await expect(registerUser(registrationInput)).rejects.toMatchObject({
      statusCode: 409,
      message: "Email is already registered",
    });
    expect(User.create).not.toHaveBeenCalled();
  });

  it("propagates User.create failures", async () => {
    const createError = new Error("Database unavailable");
    User.findOne.mockResolvedValue(null);
    User.create.mockRejectedValue(createError);

    await expect(registerUser(registrationInput)).rejects.toBe(createError);
  });
});

describe("loginUser", () => {
  const loginInput = {
    email: "asha@example.com",
    password: "Secret@123",
  };

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("logs in an active user and returns access and refresh tokens", async () => {
    const user = {
      _id: "user-1",
      name: "Asha",
      email: loginInput.email,
      password: "hashed-password",
      isActive: true,
      isEmailVerified: true,
    };
    const select = vi.fn().mockResolvedValue(user);
    User.findOne.mockReturnValue({ select });
    verifyPassword.mockResolvedValue(true);
    createRefreshToken.mockResolvedValue({
      token: "refresh-token",
      familyId: "family-1",
    });
    generateAccessToken.mockReturnValue("access-token");

    const result = await loginUser(loginInput);

    expect(User.findOne).toHaveBeenCalledWith({ email: loginInput.email });
    expect(select).toHaveBeenCalledWith("+password");
    expect(verifyPassword).toHaveBeenCalledWith(
      user.password,
      loginInput.password
    );
    expect(createRefreshToken).toHaveBeenCalledWith(user._id);
    expect(generateAccessToken).toHaveBeenCalledWith(user._id, "family-1");
    expect(result).toEqual({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        isEmailVerified: true,
      },
      accessToken: "access-token",
      refreshToken: "refresh-token",
    });
  });

  it("throws 401 when the user does not exist", async () => {
    const select = vi.fn().mockResolvedValue(null);
    User.findOne.mockReturnValue({ select });

    await expect(loginUser(loginInput)).rejects.toMatchObject({
      statusCode: 401,
      message: "Invalid email or password",
    });
    expect(verifyPassword).not.toHaveBeenCalled();
    expect(createRefreshToken).not.toHaveBeenCalled();
  });

  it("throws 401 when the password is invalid", async () => {
    const user = {
      _id: "user-1",
      password: "hashed-password",
      isActive: true,
    };
    const select = vi.fn().mockResolvedValue(user);
    User.findOne.mockReturnValue({ select });
    verifyPassword.mockResolvedValue(false);

    await expect(loginUser(loginInput)).rejects.toMatchObject({
      statusCode: 401,
      message: "Invalid email or password",
    });
    expect(createRefreshToken).not.toHaveBeenCalled();
  });

  it("throws 401 when the user account is inactive", async () => {
    const user = {
      _id: "user-1",
      password: "hashed-password",
      isActive: false,
    };
    const select = vi.fn().mockResolvedValue(user);
    User.findOne.mockReturnValue({ select });
    verifyPassword.mockResolvedValue(true);

    await expect(loginUser(loginInput)).rejects.toMatchObject({
      statusCode: 401,
      message: "Invalid email or password",
    });
    expect(createRefreshToken).not.toHaveBeenCalled();
  });

  it("does not generate an access token when refresh-token creation fails", async () => {
    const user = {
      _id: "user-1",
      password: "hashed-password",
      isActive: true,
    };
    const select = vi.fn().mockResolvedValue(user);
    const refreshError = new Error("Refresh token storage failed");
    User.findOne.mockReturnValue({ select });
    verifyPassword.mockResolvedValue(true);
    createRefreshToken.mockRejectedValue(refreshError);

    await expect(loginUser(loginInput)).rejects.toBe(refreshError);
    expect(generateAccessToken).not.toHaveBeenCalled();
  });
});

describe("getCurrentUser", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns the public fields for an active user", async () => {
    const user = {
      _id: "user-1",
      name: "Asha",
      email: "asha@example.com",
      isActive: true,
      isEmailVerified: true,
    };
    User.findById.mockResolvedValue(user);

    await expect(getCurrentUser("user-1")).resolves.toEqual({
      id: user._id,
      name: user.name,
      email: user.email,
      isEmailVerified: true,
    });
    expect(User.findById).toHaveBeenCalledWith("user-1");
  });

  it("throws 401 when the user does not exist", async () => {
    User.findById.mockResolvedValue(null);

    await expect(getCurrentUser("missing-user")).rejects.toMatchObject({
      statusCode: 401,
      message: "User account not found or inactive",
    });
  });

  it("throws 401 when the user account is inactive", async () => {
    User.findById.mockResolvedValue({
      _id: "user-1",
      isActive: false,
    });

    await expect(getCurrentUser("user-1")).rejects.toMatchObject({
      statusCode: 401,
      message: "User account not found or inactive",
    });
  });
});
