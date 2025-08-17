import type { Route } from './+types/api.notifications.mark-all-read';
import { markAllNotificationsAsRead } from '~/lib/notifications.server';
import { requireUserId } from '~/lib/auth.server';

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const userId = await requireUserId(request);
    
    await markAllNotificationsAsRead(userId);
    
    return Response.json({ success: true });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    return Response.json(
      { success: false, error: 'Failed to mark all notifications as read' },
      { status: 500 }
    );
  }
}