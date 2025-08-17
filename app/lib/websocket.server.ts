import { Server } from "socket.io";
import type { Server as HTTPServer } from "http";
import jwt from "jsonwebtoken";
import { prisma } from "~/lib/db.server";

let io: Server;

export function initializeWebSocket(server: HTTPServer) {
  io = new Server(server, {
    cors: {
      origin: process.env.NODE_ENV === "production" ? false : "*",
      methods: ["GET", "POST"]
    }
  });

  // Authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error("Authentication error"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { userId: string; role: string };
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, email: true, firstName: true, lastName: true, role: true }
      });

      if (!user) {
        return next(new Error("User not found"));
      }

      socket.data.user = user;
      next();
    } catch (error) {
      next(new Error("Authentication error"));
    }
  });

  io.on("connection", (socket) => {
    console.log(`User ${socket.data.user.email} connected`);

    // Join user to their personal room
    socket.join(`user:${socket.data.user.id}`);

    // Handle joining chat rooms
    socket.on("join-chat", async (data: { orderId: string }) => {
      try {
        const { orderId } = data;
        
        // Verify user has access to this chat
        const order = await prisma.order.findUnique({
          where: { id: orderId },
          include: { buyer: true, seller: true }
        });

        if (!order) {
          socket.emit("error", { message: "Order not found" });
          return;
        }

        const userId = socket.data.user.id;
        if (order.buyerId !== userId && order.sellerId !== userId) {
          socket.emit("error", { message: "Access denied" });
          return;
        }

        // Join the chat room
        socket.join(`chat:${orderId}`);
        socket.emit("joined-chat", { orderId });

        // Load and send recent messages
        const messages = await prisma.message.findMany({
          where: { 
            chat: { orderId } 
          },
          include: {
            sender: {
              select: { id: true, firstName: true, lastName: true }
            }
          },
          orderBy: { createdAt: 'asc' },
          take: 50
        });

        socket.emit("chat-history", { messages });
      } catch (error) {
        console.error("Error joining chat:", error);
        socket.emit("error", { message: "Failed to join chat" });
      }
    });

    // Handle sending messages
    socket.on("send-message", async (data: {
      orderId: string;
      content: string;
      type?: "TEXT" | "IMAGE" | "DOCUMENT";
      fileUrl?: string;
      fileName?: string;
    }) => {
      try {
        const { orderId, content, type = "TEXT", fileUrl, fileName } = data;
        const senderId = socket.data.user.id;

        // Verify access to chat
        const order = await prisma.order.findUnique({
          where: { id: orderId },
          select: { buyerId: true, sellerId: true }
        });

        if (!order || (order.buyerId !== senderId && order.sellerId !== senderId)) {
          socket.emit("error", { message: "Access denied" });
          return;
        }

        // Get or create chat
        let chat = await prisma.chat.findUnique({
          where: { orderId }
        });

        if (!chat) {
          const receiverId = order.buyerId === senderId ? order.sellerId : order.buyerId;
          chat = await prisma.chat.create({
            data: {
              orderId,
              senderId,
              receiverId
            }
          });
        }

        // Create message
        const message = await prisma.message.create({
          data: {
            chatId: chat.id,
            senderId,
            content,
            type,
            fileUrl,
            fileName
          },
          include: {
            sender: {
              select: { id: true, firstName: true, lastName: true }
            }
          }
        });

        // Broadcast message to chat room
        io.to(`chat:${orderId}`).emit("new-message", { message });

        // Send notification to receiver if they're not in the chat room
        const receiverId = order.buyerId === senderId ? order.sellerId : order.buyerId;
        const receiverSockets = await io.in(`user:${receiverId}`).fetchSockets();
        const isReceiverInChat = receiverSockets.some(s => s.rooms.has(`chat:${orderId}`));
        
        if (!isReceiverInChat) {
          io.to(`user:${receiverId}`).emit("chat-notification", {
            orderId,
            message: {
              id: message.id,
              content: type === "TEXT" ? content : `Sent a ${type.toLowerCase()}`,
              sender: message.sender,
              createdAt: message.createdAt
            }
          });
        }
      } catch (error) {
        console.error("Error sending message:", error);
        socket.emit("error", { message: "Failed to send message" });
      }
    });

    // Handle marking messages as read
    socket.on("mark-read", async (data: { orderId: string }) => {
      try {
        const { orderId } = data;
        const userId = socket.data.user.id;

        // Update unread messages
        await prisma.message.updateMany({
          where: {
            chat: { orderId },
            senderId: { not: userId },
            isRead: false
          },
          data: { isRead: true }
        });

        // Notify other users in the chat
        socket.to(`chat:${orderId}`).emit("messages-read", { orderId, readBy: userId });
      } catch (error) {
        console.error("Error marking messages as read:", error);
      }
    });

    // Handle typing indicators
    socket.on("typing", (data: { orderId: string; isTyping: boolean }) => {
      const { orderId, isTyping } = data;
      socket.to(`chat:${orderId}`).emit("user-typing", {
        userId: socket.data.user.id,
        userName: `${socket.data.user.firstName} ${socket.data.user.lastName}`,
        isTyping
      });
    });

    // Handle leaving chat
    socket.on("leave-chat", (data: { orderId: string }) => {
      const { orderId } = data;
      socket.leave(`chat:${orderId}`);
      socket.emit("left-chat", { orderId });
    });

    // Handle disconnection
    socket.on("disconnect", () => {
      console.log(`User ${socket.data.user.email} disconnected`);
    });
  });

  return io;
}

export function getIO() {
  if (!io) {
    throw new Error("WebSocket server not initialized");
  }
  return io;
}

// Utility functions for sending notifications
export async function sendChatNotification(userId: string, notification: any) {
  if (io) {
    io.to(`user:${userId}`).emit("chat-notification", notification);
  }
}

export async function sendOrderUpdate(userId: string, orderUpdate: any) {
  if (io) {
    io.to(`user:${userId}`).emit("order-update", orderUpdate);
  }
}