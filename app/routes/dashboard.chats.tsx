import type { Route } from './+types/dashboard.chats';
import { useLoaderData, Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { requireUser } from "~/lib/auth.server";
import { prisma } from "~/lib/db.server";
import { io, Socket } from "socket.io-client";

interface ChatItem {
  id: string;
  orderId: string;
  order: {
    orderNumber: string;
    product: { title: string; images: string[] };
    buyer: { id: string; firstName: string; lastName: string };
    seller: { id: string; firstName: string; lastName: string };
    status: string;
  };
  lastMessage?: {
    id: string;
    content: string;
    type: string;
    createdAt: string;
    sender: { id: string; firstName: string; lastName: string };
  };
  unreadCount: number;
  updatedAt: string;
}

interface LoaderData {
  chats: ChatItem[];
  currentUser: {
    id: string;
    firstName: string;
    lastName: string;
    role: string;
  };
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireUser(request);

  // Get all chats for the current user
  const chats = await prisma.chat.findMany({
    where: {
      OR: [
        { senderId: user.id },
        { receiverId: user.id }
      ]
    },
    include: {
      order: {
        include: {
          product: { select: { title: true, images: true } },
          buyer: { select: { id: true, firstName: true, lastName: true } },
          seller: { select: { id: true, firstName: true, lastName: true } }
        }
      },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: {
          sender: { select: { id: true, firstName: true, lastName: true } }
        }
      }
    },
    orderBy: { updatedAt: 'desc' }
  });

  // Get unread message counts
  const chatsWithUnread = await Promise.all(
    chats.map(async (chat) => {
      const unreadCount = await prisma.message.count({
        where: {
          chatId: chat.id,
          senderId: { not: user.id },
          isRead: false
        }
      });

      return {
        id: chat.id,
        orderId: chat.orderId,
        order: chat.order,
        lastMessage: chat.messages[0] || null,
        unreadCount,
        updatedAt: chat.updatedAt.toISOString()
      };
    })
  );

  return Response.json({
    chats: chatsWithUnread,
    currentUser: {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role
    }
  });
}

export default function ChatsPage() {
  const { chats: initialChats, currentUser } = useLoaderData<LoaderData>();
  const [chats, setChats] = useState<ChatItem[]>(initialChats);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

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
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
    });

    // Listen for new messages and notifications
    newSocket.on('chat-notification', (data: {
      orderId: string;
      message: {
        id: string;
        content: string;
        sender: { id: string; firstName: string; lastName: string };
        createdAt: string;
      };
    }) => {
      setChats(prevChats => {
        const updatedChats = prevChats.map(chat => {
          if (chat.orderId === data.orderId) {
            return {
              ...chat,
              lastMessage: {
                id: data.message.id,
                content: data.message.content,
                type: 'TEXT',
                createdAt: data.message.createdAt,
                sender: data.message.sender
              },
              unreadCount: chat.unreadCount + 1,
              updatedAt: data.message.createdAt
            };
          }
          return chat;
        });
        
        // Sort by most recent activity
        return updatedChats.sort((a, b) => 
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      });
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, []);

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffInHours < 168) { // 7 days
      return date.toLocaleDateString([], { weekday: 'short' });
    } else {
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
  };

  const getOtherUser = (chat: ChatItem) => {
    return currentUser.id === chat.order.buyer.id 
      ? chat.order.seller 
      : chat.order.buyer;
  };

  const getLastMessagePreview = (message: ChatItem['lastMessage']) => {
    if (!message) return 'No messages yet';
    
    if (message.type === 'TEXT') {
      return message.content.length > 50 
        ? message.content.substring(0, 50) + '...' 
        : message.content;
    } else {
      return `📎 ${message.type.toLowerCase()}`;
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Messages</h1>
        <div className="flex items-center space-x-2">
          <div className={`w-3 h-3 rounded-full ${
            isConnected ? 'bg-green-500' : 'bg-red-500'
          }`}></div>
          <span className="text-sm text-gray-500">
            {isConnected ? 'Connected' : 'Disconnected'}
          </span>
        </div>
      </div>

      {chats.length === 0 ? (
        <div className="text-center py-12">
          <div className="w-24 h-24 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
            💬
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No conversations yet</h3>
          <p className="text-gray-500 mb-4">
            Start chatting with buyers or sellers when you have active orders.
          </p>
          <Link
            to="/products"
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="bg-white shadow rounded-lg divide-y divide-gray-200">
          {chats.map((chat) => {
            const otherUser = getOtherUser(chat);
            const lastMessageTime = chat.lastMessage 
              ? formatTime(chat.lastMessage.createdAt)
              : formatTime(chat.updatedAt);

            return (
              <Link
                key={chat.id}
                to={`/chat/${chat.orderId}`}
                className="block hover:bg-gray-50 transition-colors duration-150"
              >
                <div className="p-4">
                  <div className="flex items-center space-x-4">
                    {/* Avatar */}
                    <div className="flex-shrink-0">
                      <div className="w-12 h-12 bg-indigo-500 rounded-full flex items-center justify-center text-white font-semibold">
                        {otherUser.firstName[0]}{otherUser.lastName[0]}
                      </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {otherUser.firstName} {otherUser.lastName}
                        </p>
                        <div className="flex items-center space-x-2">
                          <p className="text-xs text-gray-500">
                            {lastMessageTime}
                          </p>
                          {chat.unreadCount > 0 && (
                            <span className="inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white bg-red-500 rounded-full">
                              {chat.unreadCount > 99 ? '99+' : chat.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                      
                      <p className="text-sm text-gray-600 truncate">
                        Order #{chat.order.orderNumber} - {chat.order.product.title}
                      </p>
                      
                      {chat.lastMessage && (
                        <p className="text-sm text-gray-500 truncate mt-1">
                          {chat.lastMessage.sender.id === currentUser.id ? 'You: ' : ''}
                          {getLastMessagePreview(chat.lastMessage)}
                        </p>
                      )}
                    </div>

                    {/* Product Image */}
                    <div className="flex-shrink-0">
                      {chat.order.product.images.length > 0 && (
                        <img
                          src={chat.order.product.images[0]}
                          alt={chat.order.product.title}
                          className="w-12 h-12 rounded-lg object-cover"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}