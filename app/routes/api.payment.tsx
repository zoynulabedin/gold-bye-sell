import type { Route } from './+types/api.payment';
import { requireAuth } from '~/lib/auth.server';
import { db } from '~/lib/db.server';
import { createPaymentIntent, confirmPayment, getPaymentStatus } from '~/lib/payment.server';
import { getErrorMessage } from '~/lib/utils';

export async function action({ request }: Route.ActionArgs) {
  const user = await requireAuth(request);
  const formData = await request.formData();
  const intent = formData.get('intent') as string;

  try {
    switch (intent) {
      case 'create_payment_intent': {
        const orderId = formData.get('orderId') as string;
        
        if (!orderId) {
          return Response.json({ error: 'Order ID is required' }, { status: 400 });
        }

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
          Math.round(order.totalAmount * 100), // Convert to smallest currency unit (dirhams)
          'qar'
        );

        return Response.json({ paymentIntent });
      }

      case 'confirm_payment': {
        const paymentIntentId = formData.get('paymentIntentId') as string;
        
        if (!paymentIntentId) {
          return Response.json({ error: 'Payment Intent ID is required' }, { status: 400 });
        }

        // Confirm payment
        const success = await confirmPayment(paymentIntentId);
        
        if (success) {
          return Response.json({ success: true, message: 'Payment confirmed successfully' });
        } else {
          return Response.json({ error: 'Payment confirmation failed' }, { status: 400 });
        }
      }

      case 'get_payment_status': {
        const orderId = formData.get('orderId') as string;
        
        if (!orderId) {
          return Response.json({ error: 'Order ID is required' }, { status: 400 });
        }

        // Get order to check permissions
        const order = await db.order.findUnique({
          where: { id: orderId },
          select: {
            id: true,
            buyerId: true,
            product: {
              select: {
                sellerId: true,
              },
            },
          },
        });

        if (!order) {
          return Response.json({ error: 'Order not found' }, { status: 404 });
        }

        // Check if user has permission to view payment status
        const hasPermission = user.role === 'ADMIN' || 
                             order.buyerId === user.id || 
                             order.product.sellerId === user.id;

        if (!hasPermission) {
          return Response.json({ error: 'Unauthorized' }, { status: 403 });
        }

        // Get payment status
        const paymentStatus = await getPaymentStatus(orderId);
        
        if (paymentStatus) {
          return Response.json({ paymentStatus });
        } else {
          return Response.json({ error: 'Payment status not found' }, { status: 404 });
        }
      }

      default:
        return Response.json({ error: 'Invalid intent' }, { status: 400 });
    }
  } catch (error) {
    console.error('Payment API error:', error);
    return Response.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}

// GET method for retrieving payment information
export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireAuth(request);
  const url = new URL(request.url);
  const orderId = url.searchParams.get('orderId');

  if (!orderId) {
    return Response.json({ error: 'Order ID is required' }, { status: 400 });
  }

  try {
    // Get order to check permissions
    const order = await db.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        buyerId: true,
        product: {
          select: {
            sellerId: true,
          },
        },
      },
    });

    if (!order) {
      return Response.json({ error: 'Order not found' }, { status: 404 });
    }

    // Check if user has permission to view payment status
    const hasPermission = user.role === 'ADMIN' || 
                         order.buyerId === user.id || 
                         order.product.sellerId === user.id;

    if (!hasPermission) {
      return Response.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // Get payment status
    const paymentStatus = await getPaymentStatus(orderId);
    
    return Response.json({ paymentStatus });
  } catch (error) {
    console.error('Payment status retrieval error:', error);
    return Response.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}