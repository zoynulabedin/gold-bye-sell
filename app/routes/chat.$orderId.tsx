import type { Route } from './+types/chat.$orderId';
import { useLoaderData, useParams } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { requireUser } from "~/lib/auth.server";
import { prisma } from "~/lib/db.server";
import { io, Socket } from "socket.io-client";

interface Message {
  id: string;
  content: string;
  type: "TEXT" | "IMAGE" | "DOCUMENT";
  fileUrl?: string;
  fileName?: string;
  createdAt: string;
  isRead: boolean;
  sender: {
    id: string;
    firstName: string;
    lastName: string;
  };
}

interface ChatData {
  order: {
    id: string;
    orderNumber: string;
    buyer: { id: string; firstName: string; lastName: string };
    seller: { id: string; firstName: string; lastName: string };
    product: { title: string; images: string[] };
    totalAmount: number;
    status: string;
  };
  currentUser: {
    id: string;
    firstName: string;
    lastName: string;
    role: string;
  };
  messages: Message[];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireUser(request);
  const { orderId } = params;

  if (!orderId) {
    throw new Response("Order ID required", { status: 400 });
  }

  // Get order details
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      buyer: { select: { id: true, firstName: true, lastName: true } },
      seller: { select: { id: true, firstName: true, lastName: true } },
      product: { select: { title: true, images: true } }
    }
  });

  if (!order) {
    throw new Response("Order not found", { status: 404 });
  }

  // Check if user has access to this chat
  if (order.buyerId !== user.id && order.sellerId !== user.id) {
    throw new Response("Access denied", { status: 403 });
  }

  // Get chat messages
  const chat = await prisma.chat.findUnique({
    where: { orderId },
    include: {
      messages: {
        include: {
          sender: { select: { id: true, firstName: true, lastName: true } }
        },
        orderBy: { createdAt: 'asc' }
      }
    }
  });

  const messages = chat?.messages || [];

  return Response.json({
    order,
    currentUser: {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role
    },
    messages
  });
}

export default function ChatPage() {
  const { order, currentUser, messages: initialMessages } = useLoaderData<ChatData>();
  const { orderId } = useParams();
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [newMessage, setNewMessage] = useState("");
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [otherUserTyping, setOtherUserTyping] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const otherUser = currentUser.id === order.buyer.id ? order.seller : order.buyer;

  // Initialize WebSocket connection
  useEffect(() => {
    const token = document.cookie
      .split('; ')
      .find(row => row.startsWith('auth-token='))
      ?.split('=')[1];

    if (!token) return;

    const newSocket = io({
      auth: { token }
    });

    newSocket.on('connect', () => {
      setIsConnected(true);
      newSocket.emit('join-chat', { orderId });
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
    });

    newSocket.on('new-message', (data: { message: Message }) => {
      setMessages(prev => [...prev, data.message]);
    });

    newSocket.on('user-typing', (data: { userId: string; userName: string; isTyping: boolean }) => {
      if (data.userId !== currentUser.id) {
        setOtherUserTyping(data.isTyping ? data.userName : null);
      }
    });

    newSocket.on('error', (data: { message: string }) => {
      console.error('Socket error:', data.message);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [orderId, currentUser.id]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Mark messages as read when component mounts
  useEffect(() => {
    if (socket && isConnected) {
      socket.emit('mark-read', { orderId });
    }
  }, [socket, isConnected, orderId]);

  const sendMessage = () => {
    if (!socket || !newMessage.trim()) return;

    socket.emit('send-message', {
      orderId,
      content: newMessage.trim(),
      type: 'TEXT'
    });

    setNewMessage('');
    setIsTyping(false);
  };

  const handleTyping = (value: string) => {
    setNewMessage(value);
    
    if (socket) {
      const typing = value.length > 0;
      if (typing !== isTyping) {
        setIsTyping(typing);
        socket.emit('typing', { orderId, isTyping: typing });
      }
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !socket) return;

    try {
      // Upload file to server
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'chat');

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });

      const result = await response.json();

      if (!result.success) {
        console.error('Upload failed:', result.error);
        return;
      }

      // Send message with uploaded file
      const fileType = result.fileType === 'image' ? 'IMAGE' : 'DOCUMENT';
      socket.emit('send-message', {
        orderId,
        content: `Shared ${fileType.toLowerCase()}: ${file.name}`,
        type: fileType,
        fileUrl: result.fileUrl,
        fileName: result.fileName
      });
    } catch (error) {
      console.error('File upload error:', error);
    }
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-10 h-10 bg-indigo-500 rounded-full flex items-center justify-center text-white font-semibold">
              {otherUser.firstName[0]}{otherUser.lastName[0]}
            </div>
            <div>
              <h1 className="text-lg font-semibold text-gray-900">
                {otherUser.firstName} {otherUser.lastName}
              </h1>
              <p className="text-sm text-gray-500">
                Order #{order.orderNumber} - {order.product.title}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <div className={`w-3 h-3 rounded-full ${
              isConnected ? 'bg-green-500' : 'bg-red-500'
            }`}></div>
            <span className="text-sm text-gray-500">
              {isConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => {
          const isOwnMessage = message.sender.id === currentUser.id;
          
          return (
            <div
              key={message.id}
              className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                isOwnMessage 
                  ? 'bg-indigo-500 text-white' 
                  : 'bg-white text-gray-900 border border-gray-200'
              }`}>
                {message.type === 'TEXT' && (
                  <p className="text-sm">{message.content}</p>
                )}
                {message.type === 'IMAGE' && (
                  <div>
                    <img 
                      src={message.fileUrl} 
                      alt={message.fileName}
                      className="max-w-full h-auto rounded"
                    />
                    <p className="text-xs mt-1 opacity-75">{message.fileName}</p>
                  </div>
                )}
                {message.type === 'DOCUMENT' && (
                  <div className="flex items-center space-x-2">
                    <div className="w-8 h-8 bg-gray-300 rounded flex items-center justify-center">
                      📄
                    </div>
                    <div>
                      <p className="text-sm font-medium">{message.fileName}</p>
                      <a 
                        href={message.fileUrl} 
                        download={message.fileName}
                        className="text-xs underline"
                      >
                        Download
                      </a>
                    </div>
                  </div>
                )}
                <p className={`text-xs mt-1 ${
                  isOwnMessage ? 'text-indigo-100' : 'text-gray-500'
                }`}>
                  {formatTime(message.createdAt)}
                </p>
              </div>
            </div>
          );
        })}
        
        {otherUserTyping && (
          <div className="flex justify-start">
            <div className="bg-gray-200 px-4 py-2 rounded-lg">
              <p className="text-sm text-gray-600">
                {otherUserTyping} is typing...
              </p>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div className="bg-white border-t border-gray-200 p-4">
        <div className="flex items-center space-x-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            className="hidden"
            accept="image/*,.pdf,.doc,.docx"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-2 text-gray-500 hover:text-gray-700 rounded-full hover:bg-gray-100"
          >
            📎
          </button>
          <input
            type="text"
            value={newMessage}
            onChange={(e) => handleTyping(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
            placeholder="Type a message..."
            className="flex-1 border border-gray-300 rounded-full px-4 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            disabled={!isConnected}
          />
          <button
            onClick={sendMessage}
            disabled={!isConnected || !newMessage.trim()}
            className="bg-indigo-500 text-white p-2 rounded-full hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            ➤
          </button>
        </div>
      </div>
    </div>
  );
}