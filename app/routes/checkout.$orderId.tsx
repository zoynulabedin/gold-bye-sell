import type { Route } from './+types/checkout.$orderId';
import { redirect } from 'react-router-dom';
import { useLoaderData, Form, useActionData, useNavigation } from 'react-router-dom';
import { requireAuth } from '~/lib/auth.server';
import { db } from '~/lib/db.server';
import { createPaymentIntent, calculateCommission } from '~/lib/payment.server';
import { formatCurrency, getErrorMessage } from '~/lib/utils';
import { useEffect, useState } from 'react';

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireAuth(request);
  const { orderId } = params;

  if (!orderId) {
    throw new Response('Order not found', { status: 404 });
  }

  const order = await db.order.findUnique({
    where: { id: orderId },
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
              kycStatus: true,
            },
          },
        },
      },
      escrow: true,
    },
  });

  if (!order) {
    throw new Response('Order not found', { status: 404 });
  }

  // Check if user is the buyer
  if (order.buyerId !== user.id) {
    throw new Response('Unauthorized', { status: 403 });
  }

  // Check if order is in correct status for payment
  if (order.status !== 'PENDING') {
    return redirect(`/dashboard/orders/${orderId}`);
  }

  // Calculate commission breakdown
  const commissionBreakdown = calculateCommission(order.totalAmount);

  return Response.json({ 
    order, 
    user, 
    commissionBreakdown,
    stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY || ''
  });
}

export async function action({ request, params }: Route.ActionArgs) {
  const user = await requireAuth(request);
  const { orderId } = params;
  const formData = await request.formData();
  const intent = formData.get('intent');

  if (!orderId) {
    return Response.json({ error: 'Order not found' }, { status: 404 });
  }

  try {
    if (intent === 'create_payment_intent') {
      // Get order details
      const order = await db.order.findUnique({
        where: { id: orderId },
        include: {
          buyer: true,
          product: {
            include: {
              seller: true,
            },
          },
        },
      });

      if (!order) {
        return Response.json({ error: 'Order not found' }, { status: 404 });
      }

      // Check if user is the buyer
      if (order.buyerId !== user.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 403 });
      }

      // Check if order is in correct status
      if (order.status !== 'PENDING') {
        return Response.json({ error: 'Order is not in pending status' }, { status: 400 });
      }

      // Create payment intent
      const paymentIntent = await createPaymentIntent(
        orderId,
        Math.round(order.totalAmount * 100), // Convert to smallest currency unit
        'qar'
      );

      return Response.json({ paymentIntent });
    }

    return Response.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Checkout action error:', error);
    return Response.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}

export default function Checkout() {
  const { order, user, commissionBreakdown, stripePublishableKey } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === 'submitting';
  
  const [paymentIntent, setPaymentIntent] = useState<any>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Parse product images
  const getImages = () => {
    if (!order.product.images) return [];
    try {
      return JSON.parse(order.product.images);
    } catch {
      return [];
    }
  };

  const images = getImages();
  const mainImage = images[0] || '/placeholder-gold.jpg';

  // Handle payment intent creation
  const handleCreatePaymentIntent = async () => {
    setIsProcessing(true);
    try {
      const formData = new FormData();
      formData.append('intent', 'create_payment_intent');
      
      const response = await fetch(`/checkout/${order.id}`, {
        method: 'POST',
        body: formData,
      });
      
      const result = await response.json();
      
      if (result.paymentIntent) {
        setPaymentIntent(result.paymentIntent);
      } else {
        console.error('Payment intent creation failed:', result.error);
      }
    } catch (error) {
      console.error('Payment intent creation error:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Checkout</h1>
        <p className="mt-2 text-gray-600">Complete your gold purchase</p>
      </div>

      {actionData?.error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{actionData.error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Order Summary */}
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Order Summary</h2>
          
          {/* Product Details */}
          <div className="flex space-x-4 mb-6">
            <img
              src={mainImage}
              alt={order.product.title}
              className="w-20 h-20 object-cover rounded-lg"
            />
            <div className="flex-1">
              <h3 className="font-medium text-gray-900">{order.product.title}</h3>
              <p className="text-sm text-gray-600">{order.product.goldType}</p>
              <p className="text-sm text-gray-600">
                {order.product.weight}g • {order.product.purity}% purity
              </p>
              <p className="text-sm text-gray-600">{order.product.city}</p>
            </div>
          </div>

          {/* Seller Information */}
          <div className="border-t border-gray-200 pt-4 mb-6">
            <h4 className="font-medium text-gray-900 mb-2">Seller</h4>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-900">
                  {order.product.seller.firstName} {order.product.seller.lastName}
                </p>
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                  order.product.seller.kycStatus === 'APPROVED' ? 'bg-green-100 text-green-800' :
                  order.product.seller.kycStatus === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-red-100 text-red-800'
                }`}>
                  KYC: {order.product.seller.kycStatus || 'NOT_SUBMITTED'}
                </span>
              </div>
            </div>
          </div>

          {/* Price Breakdown */}
          <div className="border-t border-gray-200 pt-4">
            <h4 className="font-medium text-gray-900 mb-4">Price Breakdown</h4>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Product Price</span>
                <span className="text-gray-900">{formatCurrency(order.product.price)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Platform Fee (5%)</span>
                <span className="text-gray-900">{formatCurrency(commissionBreakdown.commission)}</span>
              </div>
              <div className="border-t border-gray-200 pt-2">
                <div className="flex justify-between font-semibold">
                  <span className="text-gray-900">Total</span>
                  <span className="text-gray-900">{formatCurrency(order.totalAmount)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Order Information */}
          <div className="border-t border-gray-200 pt-4 mt-6">
            <h4 className="font-medium text-gray-900 mb-2">Order Information</h4>
            <div className="text-sm text-gray-600 space-y-1">
              <p>Order ID: #{order.id.slice(-8)}</p>
              <p>Status: {order.status}</p>
              {order.notes && <p>Notes: {order.notes}</p>}
            </div>
          </div>
        </div>

        {/* Payment Section */}
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Payment</h2>
          
          {!paymentIntent ? (
            <div className="text-center">
              <div className="mb-6">
                <div className="mx-auto w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                  <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">Secure Payment</h3>
                <p className="text-gray-600 mb-6">
                  Your payment will be held securely in escrow until the transaction is completed.
                </p>
              </div>
              
              <button
                onClick={handleCreatePaymentIntent}
                disabled={isProcessing}
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors font-medium"
              >
                {isProcessing ? 'Setting up payment...' : 'Proceed to Payment'}
              </button>
            </div>
          ) : (
            <div>
              <div className="mb-6">
                <h3 className="text-lg font-medium text-gray-900 mb-2">Payment Details</h3>
                <p className="text-gray-600 mb-4">
                  Complete your payment using the secure Stripe payment form below.
                </p>
                
                {/* Payment Intent Information */}
                <div className="bg-gray-50 rounded-lg p-4 mb-4">
                  <div className="text-sm space-y-1">
                    <p><span className="font-medium">Amount:</span> {formatCurrency(paymentIntent.amount / 100)}</p>
                    <p><span className="font-medium">Currency:</span> {paymentIntent.currency.toUpperCase()}</p>
                    <p><span className="font-medium">Status:</span> {paymentIntent.status}</p>
                  </div>
                </div>
              </div>
              
              {/* Stripe Elements would go here in a real implementation */}
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                <div className="text-gray-500">
                  <svg className="mx-auto w-12 h-12 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                  <p className="text-lg font-medium mb-2">Stripe Payment Form</p>
                  <p className="text-sm">
                    In a production environment, this would be replaced with Stripe Elements
                    for secure card input and payment processing.
                  </p>
                  <p className="text-xs mt-2 text-gray-400">
                    Client Secret: {paymentIntent.clientSecret?.slice(0, 20)}...
                  </p>
                </div>
              </div>
              
              <div className="mt-6 text-center">
                <button
                  className="bg-green-600 text-white py-3 px-6 rounded-lg hover:bg-green-700 transition-colors font-medium"
                  onClick={() => {
                    alert('In a real implementation, this would process the payment through Stripe Elements');
                  }}
                >
                  Complete Payment
                </button>
              </div>
            </div>
          )}
          
          {/* Security Information */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <div className="flex items-center text-sm text-gray-600">
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              <span>Secured by Stripe • 256-bit SSL encryption</span>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Your payment information is encrypted and secure. Funds are held in escrow until transaction completion.
            </p>
          </div>
        </div>
      </div>
      
      {/* Back to Order */}
      <div className="mt-8 text-center">
        <a
          href={`/dashboard/orders/${order.id}`}
          className="text-blue-600 hover:text-blue-700 font-medium"
        >
          ← Back to Order Details
        </a>
      </div>
    </div>
  );
}