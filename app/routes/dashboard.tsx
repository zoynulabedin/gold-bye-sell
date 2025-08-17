import type { Route } from './+types/dashboard';
import { Link, useLoaderData, Form } from 'react-router-dom';
import { requireAuth } from '~/lib/auth.server';
import { prisma } from '~/lib/db.server';
import { formatCurrency, formatRelativeTime, getProductTypeDisplayName, getStatusColor } from '~/lib/utils';
import type { User, Product } from '@prisma/client';
import { Navigation } from '~/components/Navigation';
import GoldPrices from '~/components/GoldPrices';
import { getUserNotifications, getUnreadNotificationCount } from '~/lib/notifications.server';

type LoaderData = {
  user: User;
  recentProducts: (Product & { seller: { firstName: string; lastName: string } })[];
  stats: {
    totalProducts: number;
    totalOrders: number;
    totalSales: number;
    pendingOrders: number;
  };
  notifications: any[];
  unreadCount: number;
};

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireAuth(request);

  // Get notifications
  const [notifications, unreadCount] = await Promise.all([
    getUserNotifications(user.id, { limit: 5 }),
    getUnreadNotificationCount(user.id)
  ]);

  // Get recent products
  const recentProducts = await prisma.product.findMany({
    take: 6,
    orderBy: { createdAt: 'desc' },
    where: { status: 'ACTIVE' },
    include: {
      seller: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
    },
  });

  // Get user stats based on role
  let stats = {
    totalProducts: 0,
    totalOrders: 0,
    totalSales: 0,
    pendingOrders: 0,
  };

  if (user.role === 'SELLER') {
    const [totalProducts, totalOrders, completedOrders, pendingOrders] = await Promise.all([
      prisma.product.count({ where: { sellerId: user.id } }),
      prisma.order.count({ where: { sellerId: user.id } }),
      prisma.order.findMany({
        where: { sellerId: user.id, status: 'COMPLETED' },
        select: { totalAmount: true },
      }),
      prisma.order.count({ where: { sellerId: user.id, status: { in: ['PENDING', 'CONFIRMED'] } } }),
    ]);

    const totalSales = completedOrders.reduce((sum, order) => sum + order.totalAmount, 0);

    stats = {
      totalProducts,
      totalOrders,
      totalSales,
      pendingOrders,
    };
  } else if (user.role === 'BUYER') {
    const [totalOrders, pendingOrders] = await Promise.all([
      prisma.order.count({ where: { buyerId: user.id } }),
      prisma.order.count({ where: { buyerId: user.id, status: { in: ['PENDING', 'CONFIRMED', 'SHIPPED'] } } }),
    ]);

    stats = {
      totalProducts: 0,
      totalOrders,
      totalSales: 0,
      pendingOrders,
    };
  }

  return Response.json({ user, recentProducts, stats, notifications, unreadCount });
}

export default function Dashboard() {
  const { user, recentProducts, stats, notifications, unreadCount } = useLoaderData<LoaderData>();

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation user={user} notifications={notifications} unreadCount={unreadCount} />

      {/* Main Content */}
      <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        {/* Welcome Section */}
        <div className="px-4 py-6 sm:px-0">
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="px-4 py-5 sm:p-6">
              <h1 className="text-2xl font-bold text-gray-900 mb-2">
                Welcome back, {user.firstName}!
              </h1>
              <p className="text-gray-600">
                {user.role === 'SELLER' 
                  ? 'Manage your gold listings and track your sales.'
                  : 'Discover premium gold products from verified sellers in Qatar.'
                }
              </p>
            </div>
          </div>
        </div>

        {/* Live Gold Prices */}
        <div className="px-4 py-6 sm:px-0">
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="px-4 py-5 sm:p-6">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Live Gold Prices</h2>
              <GoldPrices unit="gram" compact={false} />
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="px-4 sm:px-0">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {user.role === 'SELLER' && (
              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="p-5">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <svg className="h-6 w-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                      </svg>
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-gray-500 truncate">Total Products</dt>
                        <dd className="text-lg font-medium text-gray-900">{stats.totalProducts}</dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <svg className="h-6 w-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Total Orders</dt>
                      <dd className="text-lg font-medium text-gray-900">{stats.totalOrders}</dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            {user.role === 'SELLER' && (
              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="p-5">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <svg className="h-6 w-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                      </svg>
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-gray-500 truncate">Total Sales</dt>
                        <dd className="text-lg font-medium text-gray-900">{formatCurrency(stats.totalSales)}</dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <svg className="h-6 w-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Pending Orders</dt>
                      <dd className="text-lg font-medium text-gray-900">{stats.pendingOrders}</dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Products */}
        <div className="px-4 py-6 sm:px-0">
          <div className="bg-white shadow rounded-lg">
            <div className="px-4 py-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-medium text-gray-900">Recent Gold Products</h2>
                <Link
                  to="/products"
                  className="text-sm font-medium text-yellow-600 hover:text-yellow-500"
                >
                  View all
                </Link>
              </div>
              
              {recentProducts.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {recentProducts.map((product) => (
                    <div key={product.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                      <div className="flex items-center justify-between mb-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                          {getProductTypeDisplayName(product.type)}
                        </span>
                        <span className="text-sm text-gray-500">
                          {formatRelativeTime(product.createdAt)}
                        </span>
                      </div>
                      
                      <h3 className="text-sm font-medium text-gray-900 mb-1">
                        {product.title}
                      </h3>
                      
                      <p className="text-sm text-gray-600 mb-2">
                        {product.purity}K • {product.weight}g
                      </p>
                      
                      <div className="flex items-center justify-between">
                        <span className="text-lg font-bold text-gray-900">
                          {formatCurrency(product.price)}
                        </span>
                        <span className="text-xs text-gray-500">
                          by {product.seller.firstName} {product.seller.lastName}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6">
                  <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                  </svg>
                  <h3 className="mt-2 text-sm font-medium text-gray-900">No products yet</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    {user.role === 'SELLER' 
                      ? 'Start by creating your first gold listing.'
                      : 'Check back later for new gold products.'
                    }
                  </p>
                  {user.role === 'SELLER' && (
                    <div className="mt-6">
                      <Link
                        to="/products/create"
                        className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-yellow-600 hover:bg-yellow-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500"
                      >
                        <svg className="-ml-1 mr-2 h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                        Create Listing
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}