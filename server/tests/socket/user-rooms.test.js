
import {
  afterEach,
  beforeEach,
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

vi.mock("../../src/services/refresh-token.service.js", () => ({
  isSessionActive: vi.fn(),
}));

vi.mock("../../src/models/user.js", () => ({
  default: {
    findById: vi.fn(),
  },
}));

const USER_ID = "507f1f77bcf86cd799439011";
const SESSION_ID = "507f1f77bcf86cd799439012";

describe("Socket.IO user rooms", () => {
  let httpServer;
  let socketServer;
  let serverUrl;
  let clients;

  const createAccessToken = (userId = USER_ID) => {
    return jwt.sign(
      { sid: SESSION_ID },
      env.JWT_SECRET,
      {
        subject: userId,
        issuer: "nexus-crm",
        audience: "nexus-crm-client",
        expiresIn: "15m",
      }
    );
  };

  const connectClient = (userId = USER_ID) => {
    return new Promise((resolve, reject) => {
      const client = createClient(serverUrl, {
        transports: ["websocket"],
        reconnection: false,
        timeout: 2000,
        extraHeaders: {
          Cookie: `access_token=${createAccessToken(userId)}`,
        },
      });

      clients.add(client);

      client.once("connect", () => resolve(client));
      client.once("connect_error", reject);
    });
  };

  beforeEach(async () => {
    clients = new Set();

    vi.clearAllMocks();

    isSessionActive.mockResolvedValue(true);

    User.findById.mockReturnValue({
      select: vi.fn().mockResolvedValue({
        isActive: true,
      }),
    });

    httpServer = createServer();
    socketServer = initializeSocketServer(httpServer);

    await new Promise((resolve) => {
      httpServer.listen(0, "127.0.0.1", resolve);
    });

    serverUrl = `http://127.0.0.1:${httpServer.address().port}`;
  });

  afterEach(async () => {
    for (const client of clients) {
      client.disconnect();
    }

    clients.clear();

    if (socketServer) {
      await new Promise((resolve) => {
        socketServer.close(resolve);
      });
    }

    vi.restoreAllMocks();
  });

  it("should automatically join the authenticated user's room", async () => {
    const client = await connectClient();

    const room = `user:${USER_ID}`;

    expect(
      socketServer.sockets.adapter.rooms.get(room)?.has(client.id)
    ).toBe(true);
  });

  it("should join different user rooms for different authenticated users", async () => {
    const anotherUserId = "507f1f77bcf86cd799439013";

    const firstClient = await connectClient(USER_ID);
    const secondClient = await connectClient(anotherUserId);

    expect(
      socketServer.sockets.adapter.rooms
        .get(`user:${USER_ID}`)
        ?.has(firstClient.id)
    ).toBe(true);

    expect(
      socketServer.sockets.adapter.rooms
        .get(`user:${anotherUserId}`)
        ?.has(secondClient.id)
    ).toBe(true);

    expect(
      socketServer.sockets.adapter.rooms
        .get(`user:${USER_ID}`)
        ?.has(secondClient.id)
    ).not.toBe(true);
  });

  it("should not join a user room when authentication fails", async () => {
    isSessionActive.mockResolvedValue(false);

    const client = createClient(serverUrl, {
      transports: ["websocket"],
      reconnection: false,
      timeout: 2000,
      extraHeaders: {
        Cookie: `access_token=${createAccessToken()}`,
      },
    });

    clients.add(client);

    const error = await new Promise((resolve) => {
      client.once("connect_error", resolve);
    });

    expect(error.message).toBe("Unauthorized");

    expect(
      socketServer.sockets.adapter.rooms.get(`user:${USER_ID}`)
    ).toBeUndefined();
  });

  it("should allow multiple connections from the same user in the same room", async () => {
    const firstClient = await connectClient();
    const secondClient = await connectClient();

    const room = `user:${USER_ID}`;

    expect(
      socketServer.sockets.adapter.rooms.get(room)?.size
    ).toBe(2);

    expect(
      socketServer.sockets.adapter.rooms.get(room)?.has(firstClient.id)
    ).toBe(true);

    expect(
      socketServer.sockets.adapter.rooms.get(room)?.has(secondClient.id)
    ).toBe(true);
  });

  it("should remove a disconnected socket from the user room", async () => {
  const client = await connectClient();

  const room = `user:${USER_ID}`;

  expect(
    socketServer.sockets.adapter.rooms.get(room)?.has(client.id)
  ).toBe(true);

  const serverSocket = socketServer.sockets.sockets.get(client.id);

  const disconnected = new Promise((resolve) => {
    serverSocket.once("disconnect", resolve);
  });

  client.disconnect();

  await disconnected;

  expect(
    socketServer.sockets.adapter.rooms.has(room)
  ).toBe(false);
});
});
