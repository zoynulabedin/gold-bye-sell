import type { Route } from './+types/dashboard.orders.$orderId';
import { redirect } from 'react-router-dom';
import { useLoaderData, Form, useNavigation, Link } from 'react-router-dom';
import { requireAuth } from '~/lib/auth.server';
import { db } from '~/lib/db.server';
import { formatCurrency, formatDate, getStatusColor } from '~/lib/utils';

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireAuth(request);
  const { orderId } = params;

  if (!orderId) {
    throw new Response('Order not found', { status: 404 });
  }

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      product: {
        include: {
          seller: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true
            }
          }
        }
      },
      buyer: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true
        }
      },
      messages: {
        include: {
          sender: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              role: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      }
    }
  });

  if (!order) {
    throw new Response('Order not found', { status: 404 });
  }

  // Check if user has access to this order
  const hasAccess = user.role === 'ADMIN' || 
                   user.id === order.buyerId || 
                   user.id === order.product.sellerId;

  if (!hasAccess) {
    throw new Response('Unauthorized', { status: 403 });
  }

  return Response.json({ order, user });
}

export async function action({ request, params }: Route.ActionArgs) {
  const user = await requireAuth(request);
  const { orderId } = params;
  const formData = await request.formData();
  const intent = formData.get('intent');

  if (!orderId) {
    return Response.json({ error: 'Order not found' }, { status: 404 });
  }

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      product: {
        select: {
          sellerId: true
        }
      }
    }
  });

  if (!order) {
    return Response.json({ error: 'Order not found' }, { status: 404 });
  }

  // Check permissions
  const isSeller = user.id === order.product.sellerId;
  const isBuyer = user.id === order.buyerId;
  const isAdmin = user.role === 'ADMIN';

  try {
    switch (intent) {
      case 'confirm':
        // Only seller or admin can confirm orders
        if (!isSeller && !isAdmin) {
          return Response.json({ error: 'Unauthorized' }, { status: 403 });
        }
        if (order.status !== 'PENDING') {
          return Response.json({ error: 'Order cannot be confirmed in current status' }, { status: 400 });
        }
        await db.order.update({
          where: { id: orderId },
          data: { status: 'CONFIRMED' }
        });
        return Response.json({ success: 'Order confirmed successfully' });

      case 'complete':
        // Only seller or admin can mark as complete
        if (!isSeller && !isAdmin) {
          return Response.json({ error: 'Unauthorized' }, { status: 403 });
        }
        if (order.status !== 'CONFIRMED') {
          return Response.json({ error: 'Order must be confirmed before completion' }, { status: 400 });
        }
        await Promise.all([
          db.order.update({
            where: { id: orderId },
            data: { status: 'COMPLETED' }
          }),
          db.product.update({
            where: { id: order.productId },
            data: { status: 'SOLD' }
          })
        ]);
        return Response.json({ success: 'Order completed successfully' });

      case 'cancel':
        // Buyer can cancel pending orders, seller/admin can cancel pending/confirmed orders
        if (order.status === 'COMPLETED') {
          return Response.json({ error: 'Cannot cancel completed orders' }, { status: 400 });
        }
        if (order.status === 'CONFIRMED' && !isSeller && !isAdmin) {
          return Response.json({ error: 'Only seller can cancel confirmed orders' }, { status: 403 });
        }
        await Promise.all([
          db.order.update({
            where: { id: orderId },
            data: { status: 'CANCELLED' }
          }),
          db.product.update({
            where: { id: order.productId },
            data: { status: 'ACTIVE' }
          })
        ]);
        return Response.json({ success: 'Order cancelled successfully' });

      case 'send_message':
        const message = formData.get('message') as string;
        if (!message?.trim()) {
          return Response.json({ error: 'Message cannot be empty' }, { status: 400 });
        }
        await db.message.create({
          data: {
            content: message.trim(),
            senderId: user.id,
            orderId: orderId
          }
        });
        return Response.json({ success: 'Message sent successfully' });

      default:
        return Response.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Order action error:', error);
    return Response.json({ error: 'Failed to process request' }, { status: 500 });
  }
}

export default function OrderDetail() {
  const { order, user } = useLoaderData<typeof loader>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === 'submitting';

  const isSeller = user.id === order.product.sellerId;
  const isBuyer = user.id === order.buyerId;
  const isAdmin = user.role === 'ADMIN';

  const getStatusColor = (status: string) => {
    const colors = getStatusColor(status);
    return `inline-flex px-3 py-1 text-sm font-semibold rounded-full ${colors}`;
  };

  const getProductImages = () => {
    if (!order.product.images) return ['/placeholder-gold.jpg'];
    try {
      return JSON.parse(order.product.images);
    } catch {
      return ['/placeholder-gold.jpg'];
    }
  };

  const canConfirm = (isSeller || isAdmin) && order.status === 'PENDING';
  const canComplete = (isSeller || isAdmin) && order.status === 'CONFIRMED';
  const canCancel = order.status !== 'COMPLETED' && order.status !== 'CANCELLED' &&
                   ((isBuyer && order.status === 'PENDING') || isSeller || isAdmin);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Order #{order.orderNumber}</h1>
            <p className="mt-2 text-gray-600">Placed on {formatDate(order.createdAt)}</p>
          </div>
          <span className={getStatusColor(order.status)}>
            {order.status}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-8">
          {/* Product Details */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Product Details</h2>
            <div className="flex space-x-4">
              <img
                src={getProductImages()[0]}
                alt={order.product.title}
                className="w-24 h-24 object-cover rounded-lg"
              />
              <div className="flex-1">
                <h3 className="text-lg font-medium text-gray-900">{order.product.title}</h3>
                <div className="mt-2 space-y-1 text-sm text-gray-600">
                  <p><span className="font-medium">Type:</span> {order.product.goldType}</p>
                  <p><span className="font-medium">Purity:</span> {order.product.purity}%</p>
                  <p><span className="font-medium">Weight:</span> {order.product.weight}g</p>
                  <p><span className="font-medium">Price per gram:</span> {formatCurrency(order.product.pricePerGram)}</p>
                </div>
              </div>
            </div>
            {order.product.description && (
              <div className="mt-4">
                <h4 className="font-medium text-gray-900">Description</h4>
                <p className="mt-1 text-gray-600">{order.product.description}</p>
              </div>
            )}
          </div>

          {/* Order Actions */}
          {(canConfirm || canComplete || canCancel) && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Order Actions</h2>
              <div className="flex flex-wrap gap-3">
                {canConfirm && (
                  <Form method="post">
                    <input type="hidden" name="intent" value="confirm" />
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
                    >
                      Confirm Order
                    </button>
                  </Form>
                )}
                {canComplete && (
                  <Form method="post">
                    <input type="hidden" name="intent" value="complete" />
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                    >
                      Mark as Complete
                    </button>
                  </Form>
                )}
                {canCancel && (
                  <Form method="post">
                    <input type="hidden" name="intent" value="cancel" />
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 disabled:opacity-50"
                      onClick={(e) => {
                        if (!confirm('Are you sure you want to cancel this order?')) {
                          e.preventDefault();
                        }
                      }}
                    >
                      Cancel Order
                    </button>
                  </Form>
                )}
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Messages</h2>
            
            {/* Send Message Form */}
            <Form method="post" className="mb-6">
              <input type="hidden" name="intent" value="send_message" />
              <div className="flex space-x-3">
                <textarea
                  name="message"
                  placeholder="Type your message..."
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  rows={3}
                  required
                />
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 self-start"
                >
                  Send
                </button>
              </div>
            </Form>

            {/* Messages List */}
            <div className="space-y-4">
              {order.messages.length === 0 ? (
                <p className="text-gray-500 text-center py-4">No messages yet</p>
              ) : (
                order.messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.senderId === user.id ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                        message.senderId === user.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 text-gray-900'
                      }`}
                    >
                      <p className="text-sm">{message.content}</p>
                      <p
                        className={`text-xs mt-1 ${
                          message.senderId === user.id ? 'text-blue-100' : 'text-gray-500'
                        }`}
                      >
                        {message.sender.firstName} {message.sender.lastName} • {formatDate(message.createdAt)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Order Summary */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Order Summary</h3>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-medium">{formatCurrency(order.subtotalAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Platform Fee (5%)</span>
                <span className="font-medium">{formatCurrency(order.commissionAmount)}</span>
              </div>
              <div className="border-t pt-3">
                <div className="flex justify-between">
                  <span className="text-lg font-semibold">Total</span>
                  <span className="text-lg font-semibold">{formatCurrency(order.totalAmount)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Information */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Contact Information</h3>
            <div className="space-y-4">
              {isBuyer || isAdmin ? (
                <div>
                  <h4 className="font-medium text-gray-900">Seller</h4>
                  <p className="text-sm text-gray-600">
                    {order.product.seller.firstName} {order.product.seller.lastName}
                  </p>
                  <p className="text-sm text-gray-600">{order.product.seller.email}</p>
                  {order.product.seller.phone && (
                    <p className="text-sm text-gray-600">{order.product.seller.phone}</p>
                  )}
                </div>
              ) : null}
              
              {isSeller || isAdmin ? (
                <div>
                  <h4 className="font-medium text-gray-900">Buyer</h4>
                  <p className="text-sm text-gray-600">
                    {order.buyer.firstName} {order.buyer.lastName}
                  </p>
                  <p className="text-sm text-gray-600">{order.buyer.email}</p>
                  {order.buyer.phone && (
                    <p className="text-sm text-gray-600">{order.buyer.phone}</p>
                  )}
                </div>
              ) : null}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
            <div className="space-y-3">
              <Link
                to={`/dashboard/products/${order.product.id}`}
                className="block w-full text-center bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors"
              >
                View Product
              </Link>
              <Link
                to="/dashboard/orders"
                className="block w-full text-center bg-blue-100 text-blue-700 px-4 py-2 rounded-lg hover:bg-blue-200 transition-colors"
              >
                Back to Orders
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}