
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
import Membership from "../../src/models/Membership.js";

vi.mock("../../src/services/refresh-token.service.js", () => ({
  isSessionActive: vi.fn(),
}));

vi.mock("../../src/models/user.js", () => ({
  default: {
    findById: vi.fn(),
  },
}));

vi.mock("../../src/models/Membership.js", () => ({
  default: {
    findOne: vi.fn(),
  },
}));

const USER_ID = "507f1f77bcf86cd799439011";
const SESSION_ID = "507f1f77bcf86cd799439012";
const ORGANIZATION_ID = "507f1f77bcf86cd799439013";
const OTHER_ORGANIZATION_ID = "507f1f77bcf86cd799439014";

describe("Socket.IO organization rooms", () => {
  let httpServer;
  let socketServer;
  let serverUrl;
  let clients;

  const createAccessToken = () => {
    return jwt.sign(
      { sid: SESSION_ID },
      env.JWT_SECRET,
      {
        subject: USER_ID,
        issuer: "nexus-crm",
        audience: "nexus-crm-client",
        expiresIn: "15m",
      }
    );
  };

  const connectClient = () => {
    return new Promise((resolve, reject) => {
      const client = createClient(serverUrl, {
        transports: ["websocket"],
        reconnection: false,
        timeout: 2000,
        extraHeaders: {
          Cookie: `access_token=${createAccessToken()}`,
        },
      });

      clients.add(client);

      client.once("connect", () => resolve(client));
      client.once("connect_error", reject);
    });
  };

  const joinOrganization = (client, organizationId) => {
    return new Promise((resolve) => {
      client.emit("organization:join", organizationId, resolve);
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

    Membership.findOne.mockResolvedValue({
      _id: "507f1f77bcf86cd799439015",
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

  it("should allow an active member to join an organization room", async () => {
    const client = await connectClient();

    const result = await joinOrganization(
      client,
      ORGANIZATION_ID
    );

    expect(result.success).toBe(true);

    expect(Membership.findOne).toHaveBeenCalledWith({
      user: USER_ID,
      organization: ORGANIZATION_ID,
      status: "active",
    });

    const room = `organization:${ORGANIZATION_ID}`;

    expect(
      socketServer.sockets.adapter.rooms.get(room)?.has(client.id)
    ).toBe(true);
  });

  it("should reject an invalid organization ID", async () => {
    const client = await connectClient();

    const result = await joinOrganization(
      client,
      "invalid-id"
    );

    expect(result.success).toBe(false);
    expect(result.message).toBe("Invalid organization ID");

    expect(Membership.findOne).not.toHaveBeenCalled();
  });

  it("should reject a user without organization membership", async () => {
    Membership.findOne.mockResolvedValue(null);

    const client = await connectClient();

    const result = await joinOrganization(
      client,
      ORGANIZATION_ID
    );

    expect(result.success).toBe(false);
    expect(result.message).toBe("Membership not found");

    const room = `organization:${ORGANIZATION_ID}`;

    expect(
      socketServer.sockets.adapter.rooms.get(room)?.has(client.id)
    ).not.toBe(true);
  });

  it("should reject a user with suspended membership", async () => {
    // The handler searches only for active memberships.
    Membership.findOne.mockResolvedValue(null);

    const client = await connectClient();

    const result = await joinOrganization(
      client,
      ORGANIZATION_ID
    );

    expect(result.success).toBe(false);

    expect(Membership.findOne).toHaveBeenCalledWith({
      user: USER_ID,
      organization: ORGANIZATION_ID,
      status: "active",
    });
  });

  it("should prevent a user from joining another organization's room", async () => {
    Membership.findOne.mockResolvedValue(null);

    const client = await connectClient();

    const result = await joinOrganization(
      client,
      OTHER_ORGANIZATION_ID
    );

    expect(result.success).toBe(false);

    const room = `organization:${OTHER_ORGANIZATION_ID}`;

    expect(
      socketServer.sockets.adapter.rooms.get(room)?.has(client.id)
    ).not.toBe(true);
  });

  it("should not crash when the client does not provide an acknowledgement callback", async () => {
    const client = await connectClient();

    client.emit("organization:join", ORGANIZATION_ID);

    // Allow the server to process the event.
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(client.connected).toBe(true);

    const room = `organization:${ORGANIZATION_ID}`;

    expect(
      socketServer.sockets.adapter.rooms.get(room)?.has(client.id)
    ).toBe(true);
  });
});
