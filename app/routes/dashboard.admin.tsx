import type { Route } from './+types/dashboard.admin';
import { useLoaderData, Link } from 'react-router-dom';
import { requireRole } from '~/lib/auth.server';
import { db } from '~/lib/db.server';
import { formatCurrency } from '~/lib/utils';

export async function loader({ request }: Route.LoaderArgs) {
  await requireRole(request, 'ADMIN');

  // Get platform statistics
  const [userStats, productStats, orderStats, revenueStats, recentActivity] = await Promise.all([
    // User statistics
    db.user.groupBy({
      by: ['role'],
      _count: {
        id: true
      }
    }),
    
    // Product statistics
    db.product.groupBy({
      by: ['status'],
      _count: {
        id: true
      }
    }),
    
    // Order statistics
    db.order.groupBy({
      by: ['status'],
      _count: {
        id: true
      }
    }),
    
    // Revenue statistics
    db.order.aggregate({
      where: {
        status: 'COMPLETED'
      },
      _sum: {
        totalAmount: true,
        commissionAmount: true
      }
    }),
    
    // Recent activity
    Promise.all([
      db.user.findMany({
        where: {
          role: 'SELLER',
          kycStatus: 'PENDING'
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          kycSubmittedAt: true
        },
        orderBy: {
          kycSubmittedAt: 'desc'
        },
        take: 5
      }),
      db.product.findMany({
        where: {
          status: 'PENDING'
        },
        select: {
          id: true,
          title: true,
          price: true,
          createdAt: true,
          seller: {
            select: {
              firstName: true,
              lastName: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 5
      }),
      db.order.findMany({
        where: {
          status: 'PENDING'
        },
        select: {
          id: true,
          orderNumber: true,
          totalAmount: true,
          createdAt: true,
          buyer: {
            select: {
              firstName: true,
              lastName: true
            }
          },
          product: {
            select: {
              title: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 5
      })
    ])
  ]);

  const [pendingKyc, pendingProducts, pendingOrders] = recentActivity;

  // Process statistics
  const userCounts = userStats.reduce((acc, stat) => {
    acc[stat.role] = stat._count.id;
    return acc;
  }, {} as Record<string, number>);

  const productCounts = productStats.reduce((acc, stat) => {
    acc[stat.status] = stat._count.id;
    return acc;
  }, {} as Record<string, number>);

  const orderCounts = orderStats.reduce((acc, stat) => {
    acc[stat.status] = stat._count.id;
    return acc;
  }, {} as Record<string, number>);

  return Response.json({
    stats: {
      users: {
        total: Object.values(userCounts).reduce((sum, count) => sum + count, 0),
        buyers: userCounts.BUYER || 0,
        sellers: userCounts.SELLER || 0,
        admins: userCounts.ADMIN || 0
      },
      products: {
        total: Object.values(productCounts).reduce((sum, count) => sum + count, 0),
        active: productCounts.ACTIVE || 0,
        pending: productCounts.PENDING || 0,
        sold: productCounts.SOLD || 0
      },
      orders: {
        total: Object.values(orderCounts).reduce((sum, count) => sum + count, 0),
        pending: orderCounts.PENDING || 0,
        confirmed: orderCounts.CONFIRMED || 0,
        completed: orderCounts.COMPLETED || 0,
        cancelled: orderCounts.CANCELLED || 0
      },
      revenue: {
        totalSales: revenueStats._sum.totalAmount || 0,
        totalCommission: revenueStats._sum.commissionAmount || 0
      }
    },
    recentActivity: {
      pendingKyc,
      pendingProducts,
      pendingOrders
    }
  });
}

export default function AdminDashboard() {
  const { stats, recentActivity } = useLoaderData<typeof loader>();

  const StatCard = ({ title, value, subtitle, color = 'blue' }: {
    title: string;
    value: string | number;
    subtitle?: string;
    color?: 'blue' | 'green' | 'yellow' | 'red' | 'purple';
  }) => {
    const colorClasses = {
      blue: 'bg-blue-50 border-blue-200',
      green: 'bg-green-50 border-green-200',
      yellow: 'bg-yellow-50 border-yellow-200',
      red: 'bg-red-50 border-red-200',
      purple: 'bg-purple-50 border-purple-200'
    };

    return (
      <div className={`p-6 rounded-lg border-2 ${colorClasses[color]}`}>
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        <p className="text-3xl font-bold text-gray-900 mt-2">{value}</p>
        {subtitle && <p className="text-sm text-gray-600 mt-1">{subtitle}</p>}
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
        <p className="mt-2 text-gray-600">Platform overview and management</p>
      </div>

      {/* Quick Actions */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            to="/dashboard/admin/kyc"
            className="p-4 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <h3 className="font-medium text-gray-900">KYC Management</h3>
            <p className="text-sm text-gray-600 mt-1">Review seller verifications</p>
            {recentActivity.pendingKyc.length > 0 && (
              <span className="inline-block mt-2 px-2 py-1 text-xs bg-yellow-100 text-yellow-800 rounded-full">
                {recentActivity.pendingKyc.length} pending
              </span>
            )}
          </Link>
          
          <Link
            to="/dashboard/admin/products"
            className="p-4 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <h3 className="font-medium text-gray-900">Product Management</h3>
            <p className="text-sm text-gray-600 mt-1">Manage product listings</p>
            {recentActivity.pendingProducts.length > 0 && (
              <span className="inline-block mt-2 px-2 py-1 text-xs bg-yellow-100 text-yellow-800 rounded-full">
                {recentActivity.pendingProducts.length} pending
              </span>
            )}
          </Link>
          
          <Link
            to="/dashboard/admin/orders"
            className="p-4 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <h3 className="font-medium text-gray-900">Order Management</h3>
            <p className="text-sm text-gray-600 mt-1">Monitor transactions</p>
            {recentActivity.pendingOrders.length > 0 && (
              <span className="inline-block mt-2 px-2 py-1 text-xs bg-yellow-100 text-yellow-800 rounded-full">
                {recentActivity.pendingOrders.length} pending
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Statistics */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Platform Statistics</h2>
        
        {/* User Stats */}
        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-3">Users</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <StatCard title="Total Users" value={stats.users.total} color="blue" />
            <StatCard title="Buyers" value={stats.users.buyers} color="green" />
            <StatCard title="Sellers" value={stats.users.sellers} color="purple" />
            <StatCard title="Admins" value={stats.users.admins} color="red" />
          </div>
        </div>

        {/* Product Stats */}
        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-3">Products</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <StatCard title="Total Products" value={stats.products.total} color="blue" />
            <StatCard title="Active" value={stats.products.active} color="green" />
            <StatCard title="Pending" value={stats.products.pending} color="yellow" />
            <StatCard title="Sold" value={stats.products.sold} color="purple" />
          </div>
        </div>

        {/* Order Stats */}
        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-3">Orders</h3>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <StatCard title="Total Orders" value={stats.orders.total} color="blue" />
            <StatCard title="Pending" value={stats.orders.pending} color="yellow" />
            <StatCard title="Confirmed" value={stats.orders.confirmed} color="green" />
            <StatCard title="Completed" value={stats.orders.completed} color="purple" />
            <StatCard title="Cancelled" value={stats.orders.cancelled} color="red" />
          </div>
        </div>

        {/* Revenue Stats */}
        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-3">Revenue</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <StatCard 
              title="Total Sales" 
              value={formatCurrency(stats.revenue.totalSales)} 
              color="green" 
            />
            <StatCard 
              title="Commission Earned" 
              value={formatCurrency(stats.revenue.totalCommission)} 
              subtitle="5% platform fee"
              color="blue" 
            />
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div>
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Recent Activity</h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Pending KYC */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Pending KYC Verifications</h3>
            {recentActivity.pendingKyc.length === 0 ? (
              <p className="text-gray-500 text-sm">No pending KYC submissions</p>
            ) : (
              <div className="space-y-3">
                {recentActivity.pendingKyc.map((kyc) => (
                  <div key={kyc.id} className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-sm">{kyc.firstName} {kyc.lastName}</p>
                      <p className="text-xs text-gray-500">{kyc.email}</p>
                    </div>
                    <Link
                      to="/dashboard/admin/kyc"
                      className="text-blue-600 hover:text-blue-800 text-sm"
                    >
                      Review
                    </Link>
                  </div>
                ))}
                {recentActivity.pendingKyc.length >= 5 && (
                  <Link
                    to="/dashboard/admin/kyc"
                    className="block text-center text-blue-600 hover:text-blue-800 text-sm mt-3"
                  >
                    View all
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Pending Products */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Pending Products</h3>
            {recentActivity.pendingProducts.length === 0 ? (
              <p className="text-gray-500 text-sm">No pending products</p>
            ) : (
              <div className="space-y-3">
                {recentActivity.pendingProducts.map((product) => (
                  <div key={product.id} className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-sm">{product.title}</p>
                      <p className="text-xs text-gray-500">
                        {formatCurrency(product.price)} • {product.seller.firstName} {product.seller.lastName}
                      </p>
                    </div>
                    <Link
                      to={`/dashboard/products/${product.id}`}
                      className="text-blue-600 hover:text-blue-800 text-sm"
                    >
                      Review
                    </Link>
                  </div>
                ))}
                {recentActivity.pendingProducts.length >= 5 && (
                  <Link
                    to="/dashboard/admin/products"
                    className="block text-center text-blue-600 hover:text-blue-800 text-sm mt-3"
                  >
                    View all
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Pending Orders */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Pending Orders</h3>
            {recentActivity.pendingOrders.length === 0 ? (
              <p className="text-gray-500 text-sm">No pending orders</p>
            ) : (
              <div className="space-y-3">
                {recentActivity.pendingOrders.map((order) => (
                  <div key={order.id} className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-sm">{order.orderNumber}</p>
                      <p className="text-xs text-gray-500">
                        {formatCurrency(order.totalAmount)} • {order.buyer.firstName} {order.buyer.lastName}
                      </p>
                    </div>
                    <Link
                      to={`/dashboard/orders/${order.id}`}
                      className="text-blue-600 hover:text-blue-800 text-sm"
                    >
                      View
                    </Link>
                  </div>
                ))}
                {recentActivity.pendingOrders.length >= 5 && (
                  <Link
                    to="/dashboard/admin/orders"
                    className="block text-center text-blue-600 hover:text-blue-800 text-sm mt-3"
                  >
                    View all
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}