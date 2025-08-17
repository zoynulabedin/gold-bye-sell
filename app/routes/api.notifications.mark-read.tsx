import type { Route } from './+types/api.notifications.mark-read';
import { markNotificationAsRead } from '~/lib/notifications.server';
import { requireUserId } from '~/lib/auth.server';

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const userId = await requireUserId(request);
    const { notificationId } = await request.json();
    
    if (!notificationId) {
      return Response.json(
        { success: false, error: 'Notification ID is required' },
        { status: 400 }
      );
    }
    
    await markNotificationAsRead(notificationId, userId);
    
    return Response.json({ success: true });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    return Response.json(
      { success: false, error: 'Failed to mark notification as read' },
      { status: 500 }
    );
  }
}