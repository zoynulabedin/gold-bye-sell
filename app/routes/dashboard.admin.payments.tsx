import type { Route } from './+types/dashboard.admin.payments';
import { useLoaderData, Form, useActionData, useNavigation, Link } from 'react-router-dom';
import { requireAuth } from '~/lib/auth.server';
import { db } from '~/lib/db.server';
import { releaseFundsToSeller, refundPaymentToBuyer, getPaymentStatus } from '~/lib/payment.server';
import { formatCurrency, formatDate, getErrorMessage } from '~/lib/utils';

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireAuth(request);
  
  // Check if user is admin
  if (user.role !== 'ADMIN') {
    throw new Response('Unauthorized', { status: 403 });
  }

  const url = new URL(request.url);
  const page = parseInt(url.searchParams.get('page') || '1');
  const limit = 20;
  const skip = (page - 1) * limit;
  const status = url.searchParams.get('status') || 'all';

  // Build where clause for filtering
  const whereClause: any = {};
  if (status !== 'all') {
    whereClause.status = status;
  }

  // Get escrow records with related data
  const [escrows, totalCount] = await Promise.all([
    db.escrow.findMany({
      where: whereClause,
      include: {
        order: {
          include: {
            buyer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            product: {
              include: {
                seller: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      skip,
      take: limit,
    }),
    db.escrow.count({ where: whereClause }),
  ]);

  // Get summary statistics
  const stats = await db.escrow.groupBy({
    by: ['status'],
    _count: {
      id: true,
    },
    _sum: {
      buyerAmount: true,
      sellerAmount: true,
      platformCommission: true,
    },
  });

  const totalPages = Math.ceil(totalCount / limit);

  return Response.json({ 
    escrows, 
    totalCount, 
    totalPages, 
    currentPage: page, 
    stats,
    user 
  });
}

export async function action({ request }: Route.ActionArgs) {
  const user = await requireAuth(request);
  
  // Check if user is admin
  if (user.role !== 'ADMIN') {
    return Response.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const formData = await request.formData();
  const intent = formData.get('intent');
  const orderId = formData.get('orderId') as string;
  const reason = formData.get('reason') as string;

  try {
    switch (intent) {
      case 'release_funds': {
        if (!orderId) {
          return Response.json({ error: 'Order ID is required' }, { status: 400 });
        }

        const success = await releaseFundsToSeller(orderId);
        
        if (success) {
          return Response.json({ success: 'Funds released to seller successfully' });
        } else {
          return Response.json({ error: 'Failed to release funds' }, { status: 400 });
        }
      }

      case 'refund_buyer': {
        if (!orderId) {
          return Response.json({ error: 'Order ID is required' }, { status: 400 });
        }

        const refundReason = reason || 'Refund initiated by admin';
        const success = await refundPaymentToBuyer(orderId, refundReason);
        
        if (success) {
          return Response.json({ success: 'Payment refunded to buyer successfully' });
        } else {
          return Response.json({ error: 'Failed to refund payment' }, { status: 400 });
        }
      }

      case 'get_payment_details': {
        if (!orderId) {
          return Response.json({ error: 'Order ID is required' }, { status: 400 });
        }

        const paymentStatus = await getPaymentStatus(orderId);
        
        if (paymentStatus) {
          return Response.json({ paymentStatus });
        } else {
          return Response.json({ error: 'Payment details not found' }, { status: 404 });
        }
      }

      default:
        return Response.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Payment admin action error:', error);
    return Response.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}

export default function AdminPayments() {
  const { escrows, totalCount, totalPages, currentPage, stats, user } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === 'submitting';

  // Calculate total statistics
  const totalStats = stats.reduce(
    (acc, stat) => {
      acc.count += stat._count.id;
      acc.buyerAmount += stat._sum.buyerAmount || 0;
      acc.sellerAmount += stat._sum.sellerAmount || 0;
      acc.platformCommission += stat._sum.platformCommission || 0;
      return acc;
    },
    { count: 0, buyerAmount: 0, sellerAmount: 0, platformCommission: 0 }
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Payment Management</h1>
        <p className="mt-2 text-gray-600">Manage escrow accounts and payment transactions</p>
      </div>

      {actionData?.error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{actionData.error}</p>
        </div>
      )}

      {actionData?.success && (
        <div className="mb-6 bg-green-50 border border-green-200 rounded-lg p-4">
          <p className="text-green-800">{actionData.success}</p>
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                </svg>
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Total Escrows</p>
              <p className="text-2xl font-semibold text-gray-900">{totalStats.count}</p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                </svg>
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Total Volume</p>
              <p className="text-2xl font-semibold text-gray-900">{formatCurrency(totalStats.buyerAmount)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center">
                <svg className="w-4 h-4 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                </svg>
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Seller Payouts</p>
              <p className="text-2xl font-semibold text-gray-900">{formatCurrency(totalStats.sellerAmount)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                </svg>
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Platform Revenue</p>
              <p className="text-2xl font-semibold text-gray-900">{formatCurrency(totalStats.platformCommission)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              id="status"
              name="status"
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              onChange={(e) => {
                const url = new URL(window.location.href);
                if (e.target.value === 'all') {
                  url.searchParams.delete('status');
                } else {
                  url.searchParams.set('status', e.target.value);
                }
                url.searchParams.delete('page');
                window.location.href = url.toString();
              }}
            >
              <option value="all">All Status</option>
              <option value="PENDING">Pending</option>
              <option value="HELD">Held</option>
              <option value="RELEASED_TO_SELLER">Released to Seller</option>
              <option value="REFUNDED_TO_BUYER">Refunded to Buyer</option>
            </select>
          </div>
        </div>
      </div>

      {/* Escrow List */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Escrow Accounts</h2>
        </div>
        
        {escrows.length === 0 ? (
          <div className="p-6 text-center text-gray-500">
            No escrow accounts found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Order
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Buyer
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Seller
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Commission
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {escrows.map((escrow) => (
                  <tr key={escrow.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <Link
                          to={`/dashboard/orders/${escrow.order.id}`}
                          className="text-blue-600 hover:text-blue-700 font-medium"
                        >
                          #{escrow.order.id.slice(-8)}
                        </Link>
                        <p className="text-sm text-gray-500">
                          {formatDate(escrow.createdAt)}
                        </p>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {escrow.order.buyer.firstName} {escrow.order.buyer.lastName}
                        </p>
                        <p className="text-sm text-gray-500">{escrow.order.buyer.email}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {escrow.order.product.seller.firstName} {escrow.order.product.seller.lastName}
                        </p>
                        <p className="text-sm text-gray-500">{escrow.order.product.seller.email}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {formatCurrency(escrow.buyerAmount)}
                        </p>
                        <p className="text-sm text-gray-500">
                          Seller: {formatCurrency(escrow.sellerAmount)}
                        </p>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <p className="text-sm font-medium text-gray-900">
                        {formatCurrency(escrow.platformCommission)}
                      </p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        escrow.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                        escrow.status === 'HELD' ? 'bg-blue-100 text-blue-800' :
                        escrow.status === 'RELEASED_TO_SELLER' ? 'bg-green-100 text-green-800' :
                        escrow.status === 'REFUNDED_TO_BUYER' ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {escrow.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        {escrow.status === 'HELD' && (
                          <>
                            <Form method="post" className="inline">
                              <input type="hidden" name="intent" value="release_funds" />
                              <input type="hidden" name="orderId" value={escrow.orderId} />
                              <button
                                type="submit"
                                disabled={isSubmitting}
                                className="text-green-600 hover:text-green-700 disabled:opacity-50"
                                onClick={(e) => {
                                  if (!confirm('Are you sure you want to release funds to the seller?')) {
                                    e.preventDefault();
                                  }
                                }}
                              >
                                Release
                              </button>
                            </Form>
                            <Form method="post" className="inline">
                              <input type="hidden" name="intent" value="refund_buyer" />
                              <input type="hidden" name="orderId" value={escrow.orderId} />
                              <input type="hidden" name="reason" value="Admin initiated refund" />
                              <button
                                type="submit"
                                disabled={isSubmitting}
                                className="text-red-600 hover:text-red-700 disabled:opacity-50"
                                onClick={(e) => {
                                  if (!confirm('Are you sure you want to refund this payment to the buyer?')) {
                                    e.preventDefault();
                                  }
                                }}
                              >
                                Refund
                              </button>
                            </Form>
                          </>
                        )}
                        <Link
                          to={`/dashboard/orders/${escrow.order.id}`}
                          className="text-blue-600 hover:text-blue-700"
                        >
                          View
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between">
          <div className="text-sm text-gray-700">
            Showing {((currentPage - 1) * 20) + 1} to {Math.min(currentPage * 20, totalCount)} of {totalCount} results
          </div>
          <div className="flex space-x-2">
            {currentPage > 1 && (
              <a
                href={`?page=${currentPage - 1}`}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50"
              >
                Previous
              </a>
            )}
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              const page = i + Math.max(1, currentPage - 2);
              if (page > totalPages) return null;
              return (
                <a
                  key={page}
                  href={`?page=${page}`}
                  className={`px-3 py-2 border rounded-lg text-sm ${
                    page === currentPage
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {page}
                </a>
              );
            })}
            {currentPage < totalPages && (
              <a
                href={`?page=${currentPage + 1}`}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50"
              >
                Next
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}