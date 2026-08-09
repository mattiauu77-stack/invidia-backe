import { Server, Socket } from "socket.io";
import jwt from "jsonwebtoken";

const onlineUsers = new Map<string, string>(); // userId -> socketId

export function setupSocket(io: Server) {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Auth required"));
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET || "dev-secret") as any;
      (socket as any).user = payload;
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket: Socket) => {
    const user = (socket as any).user;
    if (!user) return;

    onlineUsers.set(user.id, socket.id);
    socket.broadcast.emit("user:online", { userId: user.id });

    socket.on("join:conversation", (conversationId: string) => {
      socket.join(`conv:${conversationId}`);
    });

    socket.on("message:send", (data: { conversationId: string; content: string; type?: string }) => {
      const msg = {
        id: `msg-${Date.now()}`,
        conversationId: data.conversationId,
        senderId: user.id,
        content: data.content,
        type: data.type || "text",
        createdAt: new Date().toISOString()
      };
      io.to(`conv:${data.conversationId}`).emit("message:new", msg);
    });

    socket.on("typing:start", (conversationId: string) => {
      socket.to(`conv:${conversationId}`).emit("typing:start", { userId: user.id, conversationId });
    });

    socket.on("typing:stop", (conversationId: string) => {
      socket.to(`conv:${conversationId}`).emit("typing:stop", { userId: user.id, conversationId });
    });

    socket.on("disconnect", () => {
      onlineUsers.delete(user.id);
      socket.broadcast.emit("user:offline", { userId: user.id });
    });
  });
}
