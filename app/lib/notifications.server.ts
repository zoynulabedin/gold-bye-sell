import { prisma } from './db.server';
import { sendEmail } from './email.server';

export interface NotificationData {
  id: string;
  userId: string;
  type: 'ORDER_UPDATE' | 'NEW_MESSAGE' | 'PRICE_ALERT' | 'KYC_UPDATE' | 'PAYMENT_UPDATE';
  title: string;
  message: string;
  data?: Record<string, any>;
  read: boolean;
  createdAt: Date;
}

// Create a new notification
export async function createNotification({
  userId,
  type,
  title,
  message,
  data = {},
  sendEmail: shouldSendEmail = false
}: {
  userId: string;
  type: NotificationData['type'];
  title: string;
  message: string;
  data?: Record<string, any>;
  sendEmail?: boolean;
}) {
  try {
    // Store notification in database
    const notification = await prisma.notification.create({
      data: {
        userId,
        type,
        title,
        message,
        data,
        read: false
      }
    });

    // Send email notification if requested
    if (shouldSendEmail) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, firstName: true }
      });

      if (user?.email) {
        await sendEmailNotification(user.email, user.firstName || 'User', title, message);
      }
    }

    // In a real application, you would also send push notifications here
    // await sendPushNotification(userId, { title, message, data });

    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
}

// Send email notification
async function sendEmailNotification(
  email: string,
  userName: string,
  title: string,
  message: string
) {
  const emailHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #f59e0b, #d97706); padding: 20px; text-align: center;">
        <h1 style="color: white; margin: 0;">🏆 Gold Trading Platform</h1>
      </div>
      
      <div style="padding: 30px; background: #f9fafb;">
        <h2 style="color: #1f2937; margin-bottom: 20px;">Hello ${userName}!</h2>
        
        <div style="background: white; padding: 20px; border-radius: 8px; border-left: 4px solid #f59e0b;">
          <h3 style="color: #1f2937; margin-top: 0;">${title}</h3>
          <p style="color: #4b5563; line-height: 1.6;">${message}</p>
        </div>
        
        <div style="margin-top: 30px; text-align: center;">
          <a href="${process.env.APP_URL || 'http://localhost:3000'}/dashboard" 
             style="background: #f59e0b; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            View Dashboard
          </a>
        </div>
      </div>
      
      <div style="padding: 20px; text-align: center; color: #6b7280; font-size: 14px;">
        <p>This is an automated message from Gold Trading Platform.</p>
        <p>If you have any questions, please contact our support team.</p>
      </div>
    </div>
  `;

  await sendEmail({
    to: email,
    subject: `Gold Trading Platform - ${title}`,
    html: emailHtml
  });
}

// Get notifications for a user
export async function getUserNotifications(
  userId: string,
  { limit = 20, offset = 0, unreadOnly = false } = {}
) {
  return await prisma.notification.findMany({
    where: {
      userId,
      ...(unreadOnly ? { read: false } : {})
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    skip: offset
  });
}

// Mark notification as read
export async function markNotificationAsRead(notificationId: string, userId: string) {
  return await prisma.notification.update({
    where: {
      id: notificationId,
      userId // Ensure user can only mark their own notifications
    },
    data: { read: true }
  });
}

// Mark all notifications as read for a user
export async function markAllNotificationsAsRead(userId: string) {
  return await prisma.notification.updateMany({
    where: {
      userId,
      read: false
    },
    data: { read: true }
  });
}

// Get unread notification count
export async function getUnreadNotificationCount(userId: string): Promise<number> {
  return await prisma.notification.count({
    where: {
      userId,
      read: false
    }
  });
}

// Delete old notifications (cleanup job)
export async function deleteOldNotifications(daysOld: number = 30) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysOld);

  return await prisma.notification.deleteMany({
    where: {
      createdAt: {
        lt: cutoffDate
      },
      read: true // Only delete read notifications
    }
  });
}

// Notification templates for common scenarios
export const NotificationTemplates = {
  orderCreated: (orderId: string, productName: string) => ({
    type: 'ORDER_UPDATE' as const,
    title: 'Order Created',
    message: `Your order for ${productName} has been created successfully. Order ID: ${orderId}`,
    data: { orderId, productName }
  }),

  orderStatusUpdate: (orderId: string, status: string, productName: string) => ({
    type: 'ORDER_UPDATE' as const,
    title: 'Order Status Updated',
    message: `Your order for ${productName} is now ${status.toLowerCase()}. Order ID: ${orderId}`,
    data: { orderId, status, productName }
  }),

  newMessage: (senderName: string, orderId: string) => ({
    type: 'NEW_MESSAGE' as const,
    title: 'New Message',
    message: `You have a new message from ${senderName} regarding your order.`,
    data: { senderName, orderId }
  }),

  paymentReceived: (amount: number, currency: string, orderId: string) => ({
    type: 'PAYMENT_UPDATE' as const,
    title: 'Payment Received',
    message: `Payment of ${currency} ${amount} has been received for your order.`,
    data: { amount, currency, orderId }
  }),

  kycApproved: () => ({
    type: 'KYC_UPDATE' as const,
    title: 'KYC Verification Approved',
    message: 'Your KYC verification has been approved. You can now start selling gold.',
    data: {}
  }),

  kycRejected: (reason: string) => ({
    type: 'KYC_UPDATE' as const,
    title: 'KYC Verification Rejected',
    message: `Your KYC verification was rejected. Reason: ${reason}`,
    data: { reason }
  }),

  priceAlert: (productName: string, currentPrice: number, targetPrice: number, currency: string) => ({
    type: 'PRICE_ALERT' as const,
    title: 'Price Alert',
    message: `${productName} has reached your target price of ${currency} ${targetPrice}. Current price: ${currency} ${currentPrice}`,
    data: { productName, currentPrice, targetPrice, currency }
  })
};

// Helper function to send notification using templates
export async function sendNotificationFromTemplate(
  userId: string,
  template: ReturnType<typeof NotificationTemplates[keyof typeof NotificationTemplates]>,
  sendEmail: boolean = false
) {
  return await createNotification({
    userId,
    ...template,
    sendEmail
  });
}