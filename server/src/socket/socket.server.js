
import { Server } from "socket.io";
import { env } from "../config/env.js";
import { authenticateSocket } from "./socket.middleware.js";
import logger from "../config/logger.js";
import { registerSocketHandlers } from "./socket.handlers.js";

let io;

export const initializeSocketServer = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

io.use(authenticateSocket);

io.on("connection", async (socket) => {
  logger.info(
    {userId:socket.data.user.id,socketId:socket.id},"Socket connected"
  )
  await socket.join(`user:${socket.data.user.id}`)

  registerSocketHandlers(socket)

});

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error("Socket.IO has not been initialized");
  }

  return io;
};
