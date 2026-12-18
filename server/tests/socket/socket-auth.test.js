
import {
  beforeEach,
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createServer } from "node:http";
import jwt from "jsonwebtoken";
import { io as createClient } from "socket.io-client";

import { env } from "../../src/config/env.js";
import { initializeSocketServer } from "../../src/socket/socket.server.js";
import { isSessionActive } from "../../src/services/refresh-token.service.js";
import User from "../../src/models/user.js";

// Mock session validation.
vi.mock("../../src/services/refresh-token.service.js", () => ({
  isSessionActive: vi.fn(),
}));

const USER_ID = "507f1f77bcf86cd799439011";
const SESSION_ID = "507f1f77bcf86cd799439012";

describe("Socket.IO authentication", () => {
  let httpServer;
  let socketServer;
  let serverUrl;
  let clients;

  const createAccessToken = ({ expiresIn = "15m" } = {}) => {
    return jwt.sign(
      { sid: SESSION_ID },
      env.JWT_SECRET,
      {
        subject: USER_ID,
        issuer: "nexus-crm",
        audience: "nexus-crm-client",
        expiresIn,
      }
    );
  };

  const connectClient = (cookie) => {
    return new Promise((resolve) => {
      const options = {
        transports: ["websocket"],
        reconnection: false,
        timeout: 2000,
      };

      if (cookie) {
        options.extraHeaders = {
          Cookie: cookie,
        };
      }

      const client = createClient(serverUrl, options);

      clients.add(client);

      client.once("connect", () => {
        resolve({
          connected: true,
          client,
        });
      });

      client.once("connect_error", (error) => {
        resolve({
          connected: false,
          error,
          client,
        });
      });
    });
  };

  beforeEach(async () => {
    clients = new Set();

    vi.clearAllMocks();

    // Mock a valid active session.
    isSessionActive.mockResolvedValue(true);

    // Mock an existing active user.
    vi.spyOn(User, "findById").mockReturnValue({
      select: vi.fn().mockResolvedValue({
        isActive: true,
      }),
    });

    // Create a temporary HTTP server.
    httpServer = createServer();

    // Attach Socket.IO to the temporary server.
    socketServer = initializeSocketServer(httpServer);

    await new Promise((resolve) => {
      httpServer.listen(0, "127.0.0.1", resolve);
    });

    serverUrl = `http://127.0.0.1:${httpServer.address().port}`;
  });

  afterEach(async () => {
    // Disconnect all test clients.
    for (const client of clients) {
      client.disconnect();
    }

    clients.clear();

    // Close Socket.IO and the HTTP server.
    if (socketServer) {
      await new Promise((resolve) => {
        socketServer.close(resolve);
      });
    } else if (httpServer?.listening) {
      await new Promise((resolve) => {
        httpServer.close(resolve);
      });
    }

    vi.restoreAllMocks();
  });

 it("should allow a connection with a valid access token", async () => {
  const token = createAccessToken();

  const result = await connectClient(`access_token=${token}`);

  console.log("Connection result:", result);
  console.log("Session validation calls:", isSessionActive.mock.calls);
  console.log("User lookup calls:", User.findById.mock.calls);

  expect(result.connected).toBe(true);

  expect(isSessionActive).toHaveBeenCalledWith(
    USER_ID,
    SESSION_ID
  );

  expect(User.findById).toHaveBeenCalledWith(USER_ID);
});

  it("should reject a connection without an access token", async () => {
    const result = await connectClient();

    

    expect(result.connected).toBe(false);
    expect(result.error.message).toBe("Unauthorized");

    expect(isSessionActive).not.toHaveBeenCalled();
  });

  it("should reject an invalid access token", async () => {
    const result = await connectClient(
      "access_token=invalid-token"
    );

    expect(result.connected).toBe(false);
    expect(result.error.message).toBe("Unauthorized");
  });

  it("should reject an expired access token", async () => {
    const token = createAccessToken({ expiresIn: -1 });

    const result = await connectClient(`access_token=${token}`);

    expect(result.connected).toBe(false);
    expect(result.error.message).toBe("Unauthorized");
  });

  it("should reject a connection with a revoked session", async () => {
    isSessionActive.mockResolvedValue(false);

    const token = createAccessToken();

    const result = await connectClient(`access_token=${token}`);

    expect(result.connected).toBe(false);
    expect(result.error.message).toBe("Unauthorized");

    expect(User.findById).not.toHaveBeenCalled();
  });

  it("should reject a connection from an inactive user", async () => {
    vi.spyOn(User, "findById").mockReturnValue({
      select: vi.fn().mockResolvedValue({
        isActive: false,
      }),
    });

    const token = createAccessToken();

    const result = await connectClient(`access_token=${token}`);

    expect(result.connected).toBe(false);
    expect(result.error.message).toBe("Unauthorized");
  });

  it("should reject a connection when the user does not exist", async () => {
    vi.spyOn(User, "findById").mockReturnValue({
      select: vi.fn().mockResolvedValue(null),
    });

    const token = createAccessToken();

    const result = await connectClient(`access_token=${token}`);

    expect(result.connected).toBe(false);
    expect(result.error.message).toBe("Unauthorized");
  });
});
