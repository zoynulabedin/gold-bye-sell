import type { Route } from './+types/api.notifications';
import { getUserNotifications, getUnreadNotificationCount } from '~/lib/notifications.server';
import { requireUserId } from '~/lib/auth.server';

export async function loader({ request }: Route.LoaderArgs) {
  try {
    const userId = await requireUserId(request);
    const url = new URL(request.url);
    
    const limit = parseInt(url.searchParams.get('limit') || '20');
    const offset = parseInt(url.searchParams.get('offset') || '0');
    const unreadOnly = url.searchParams.get('unreadOnly') === 'true';
    
    const [notifications, unreadCount] = await Promise.all([
      getUserNotifications(userId, { limit, offset, unreadOnly }),
      getUnreadNotificationCount(userId)
    ]);
    
    return Response.json({
      success: true,
      notifications,
      unreadCount,
      hasMore: notifications.length === limit
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return Response.json(
      { success: false, error: 'Failed to fetch notifications' },
      { status: 500 }
    );
  }
}