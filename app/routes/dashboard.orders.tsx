import type { Route } from './+types/dashboard.orders';
import { useLoaderData, Link } from 'react-router-dom';
import { requireAuth } from '~/lib/auth.server';
import { db } from '~/lib/db.server';
import { formatCurrency, formatDate, getStatusColor } from '~/lib/utils';

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireAuth(request);

  const url = new URL(request.url);
  const status = url.searchParams.get('status') || 'all';
  const page = parseInt(url.searchParams.get('page') || '1');
  const limit = 10;
  const offset = (page - 1) * limit;

  // Build where clause based on user role and filters
  let whereClause: any = {};
  
  if (user.role === 'BUYER') {
    whereClause.buyerId = user.id;
  } else if (user.role === 'SELLER') {
    whereClause.product = {
      sellerId: user.id
    };
  } else if (user.role === 'ADMIN') {
    // Admin can see all orders
  }

  if (status !== 'all') {
    whereClause.status = status;
  }

  const [orders, totalCount] = await Promise.all([
    db.order.findMany({
      where: whereClause,
      include: {
        product: {
          select: {
            id: true,
            title: true,
            images: true,
            goldType: true,
            purity: true,
            weight: true,
            seller: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true
              }
            }
          }
        },
        buyer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        },
        messages: {
          select: {
            id: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      skip: offset,
      take: limit
    }),
    db.order.count({
      where: whereClause
    })
  ]);

  const totalPages = Math.ceil(totalCount / limit);

  // Get order statistics for the current user
  const orderStats = await db.order.groupBy({
    by: ['status'],
    where: user.role === 'BUYER' ? { buyerId: user.id } : 
           user.role === 'SELLER' ? { product: { sellerId: user.id } } : {},
    _count: {
      id: true
    }
  });

  const stats = orderStats.reduce((acc, stat) => {
    acc[stat.status] = stat._count.id;
    return acc;
  }, {} as Record<string, number>);

  return Response.json({
    orders,
    pagination: {
      currentPage: page,
      totalPages,
      totalCount,
      hasNext: page < totalPages,
      hasPrev: page > 1
    },
    currentStatus: status,
    stats: {
      all: totalCount,
      pending: stats.PENDING || 0,
      confirmed: stats.CONFIRMED || 0,
      completed: stats.COMPLETED || 0,
      cancelled: stats.CANCELLED || 0
    },
    userRole: user.role
  });
}

export default function Orders() {
  const { orders, pagination, currentStatus, stats, userRole } = useLoaderData<typeof loader>();

  const getOrderStatusBadge = (status: string) => {
    const colors = getStatusColor(status);
    return (
      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${colors}`}>
        {status}
      </span>
    );
  };

  const getProductImage = (images: string | null) => {
    if (!images) return '/placeholder-gold.jpg';
    try {
      const imageArray = JSON.parse(images);
      return imageArray[0] || '/placeholder-gold.jpg';
    } catch {
      return '/placeholder-gold.jpg';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          {userRole === 'BUYER' ? 'My Orders' : userRole === 'SELLER' ? 'Sales Orders' : 'All Orders'}
        </h1>
        <p className="mt-2 text-gray-600">
          {userRole === 'BUYER' ? 'Track your gold purchases' : 
           userRole === 'SELLER' ? 'Manage your sales' : 
           'Monitor all platform orders'}
        </p>
      </div>

      {/* Order Statistics */}
      <div className="mb-8">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="text-2xl font-bold text-gray-900">{stats.all}</div>
            <div className="text-sm text-gray-600">Total Orders</div>
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="text-2xl font-bold text-yellow-600">{stats.pending}</div>
            <div className="text-sm text-gray-600">Pending</div>
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="text-2xl font-bold text-blue-600">{stats.confirmed}</div>
            <div className="text-sm text-gray-600">Confirmed</div>
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
            <div className="text-sm text-gray-600">Completed</div>
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="text-2xl font-bold text-red-600">{stats.cancelled}</div>
            <div className="text-sm text-gray-600">Cancelled</div>
          </div>
        </div>
      </div>

      {/* Status Filter */}
      <div className="mb-6">
        <div className="flex flex-wrap gap-2">
          {['all', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((status) => (
            <Link
              key={status}
              to={`?status=${status}`}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                currentStatus === status
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {status === 'all' ? 'All Orders' : status}
            </Link>
          ))}
        </div>
      </div>

      {/* Orders List */}
      <div className="bg-white shadow-sm rounded-lg overflow-hidden">
        {orders.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-gray-500">No orders found.</p>
            {userRole === 'BUYER' && (
              <Link
                to="/products"
                className="mt-4 inline-block bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Browse Products
              </Link>
            )}
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {orders.map((order) => {
              const productImage = getProductImage(order.product.images);
              
              return (
                <div key={order.id} className="p-6 hover:bg-gray-50">
                  <div className="flex items-start space-x-4">
                    <img
                      src={productImage}
                      alt={order.product.title}
                      className="w-16 h-16 object-cover rounded-lg"
                    />
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="text-lg font-medium text-gray-900">
                            {order.product.title}
                          </h3>
                          <p className="text-sm text-gray-600">
                            Order #{order.orderNumber}
                          </p>
                          <div className="mt-1 text-sm text-gray-500">
                            {order.product.goldType} • {order.product.purity}% • {order.product.weight}g
                          </div>
                        </div>
                        
                        <div className="text-right">
                          <div className="text-lg font-semibold text-gray-900">
                            {formatCurrency(order.totalAmount)}
                          </div>
                          <div className="mt-1">
                            {getOrderStatusBadge(order.status)}
                          </div>
                        </div>
                      </div>
                      
                      <div className="mt-4 flex items-center justify-between">
                        <div className="text-sm text-gray-500">
                          {userRole === 'BUYER' ? (
                            <span>Seller: {order.product.seller.firstName} {order.product.seller.lastName}</span>
                          ) : userRole === 'SELLER' ? (
                            <span>Buyer: {order.buyer.firstName} {order.buyer.lastName}</span>
                          ) : (
                            <span>
                              Buyer: {order.buyer.firstName} {order.buyer.lastName} • 
                              Seller: {order.product.seller.firstName} {order.product.seller.lastName}
                            </span>
                          )}
                          <span className="ml-4">Ordered: {formatDate(order.createdAt)}</span>
                        </div>
                        
                        <div className="flex space-x-3">
                          <Link
                            to={`/dashboard/orders/${order.id}`}
                            className="text-blue-600 hover:text-blue-800 font-medium"
                          >
                            View Details
                          </Link>
                          
                          {order.messages.length > 0 && (
                            <Link
                              to={`/dashboard/messages?order=${order.id}`}
                              className="text-green-600 hover:text-green-800 font-medium"
                            >
                              Messages ({order.messages.length})
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between">
          <div className="text-sm text-gray-700">
            Showing {((pagination.currentPage - 1) * 10) + 1} to {Math.min(pagination.currentPage * 10, pagination.totalCount)} of {pagination.totalCount} results
          </div>
          <div className="flex space-x-2">
            {pagination.hasPrev && (
              <Link
                to={`?status=${currentStatus}&page=${pagination.currentPage - 1}`}
                className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Previous
              </Link>
            )}
            {pagination.hasNext && (
              <Link
                to={`?status=${currentStatus}&page=${pagination.currentPage + 1}`}
                className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}