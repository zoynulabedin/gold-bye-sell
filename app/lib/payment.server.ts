import Stripe from 'stripe';
import { db } from './db.server';
import { getErrorMessage } from './utils';

// Initialize Stripe with secret key
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2023-10-16',
});

// Platform commission rate (5%)
const PLATFORM_COMMISSION_RATE = 0.05;

export interface PaymentIntent {
  id: string;
  clientSecret: string;
  amount: number;
  currency: string;
  status: string;
}

export interface EscrowAccount {
  id: string;
  orderId: string;
  buyerAmount: number;
  sellerAmount: number;
  platformCommission: number;
  status: 'PENDING' | 'HELD' | 'RELEASED_TO_SELLER' | 'REFUNDED_TO_BUYER';
  stripePaymentIntentId: string;
}

/**
 * Create a payment intent for an order with escrow handling
 */
export async function createPaymentIntent(
  orderId: string,
  amount: number, // Total amount in QAR (smallest currency unit)
  currency: string = 'qar'
): Promise<PaymentIntent> {
  try {
    // Calculate commission and seller amount
    const platformCommission = Math.round(amount * PLATFORM_COMMISSION_RATE);
    const sellerAmount = amount - platformCommission;

    // Create Stripe payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amount,
      currency: currency.toLowerCase(),
      automatic_payment_methods: {
        enabled: true,
      },
      metadata: {
        orderId,
        platformCommission: platformCommission.toString(),
        sellerAmount: sellerAmount.toString(),
      },
      // Hold the funds in escrow until order completion
      capture_method: 'manual',
    });

    // Create escrow record in database
    await db.escrow.create({
      data: {
        id: `escrow_${orderId}`,
        orderId,
        buyerAmount: amount,
        sellerAmount,
        platformCommission,
        status: 'PENDING',
        stripePaymentIntentId: paymentIntent.id,
      },
    });

    return {
      id: paymentIntent.id,
      clientSecret: paymentIntent.client_secret!,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
      status: paymentIntent.status,
    };
  } catch (error) {
    console.error('Payment intent creation failed:', error);
    throw new Error(`Payment setup failed: ${getErrorMessage(error)}`);
  }
}

/**
 * Confirm payment and hold funds in escrow
 */
export async function confirmPayment(paymentIntentId: string): Promise<boolean> {
  try {
    // Confirm the payment intent
    const paymentIntent = await stripe.paymentIntents.confirm(paymentIntentId);
    
    if (paymentIntent.status === 'requires_capture') {
      // Update escrow status to HELD
      await db.escrow.updateMany({
        where: { stripePaymentIntentId: paymentIntentId },
        data: { status: 'HELD' },
      });
      
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('Payment confirmation failed:', error);
    throw new Error(`Payment confirmation failed: ${getErrorMessage(error)}`);
  }
}

/**
 * Release funds to seller when order is completed
 */
export async function releaseFundsToSeller(orderId: string): Promise<boolean> {
  try {
    // Get escrow record
    const escrow = await db.escrow.findUnique({
      where: { orderId },
      include: {
        order: {
          include: {
            product: {
              include: {
                seller: true,
              },
            },
          },
        },
      },
    });

    if (!escrow || escrow.status !== 'HELD') {
      throw new Error('Escrow not found or not in held status');
    }

    // Capture the payment
    const paymentIntent = await stripe.paymentIntents.capture(
      escrow.stripePaymentIntentId,
      {
        amount_to_capture: escrow.buyerAmount,
      }
    );

    if (paymentIntent.status === 'succeeded') {
      // Create transfer to seller (minus platform commission)
      const seller = escrow.order.product.seller;
      
      // Note: In a real implementation, you would need to create Stripe Connect accounts
      // for sellers and use transfers. For now, we'll simulate this.
      
      // Update escrow status
      await db.escrow.update({
        where: { orderId },
        data: { status: 'RELEASED_TO_SELLER' },
      });

      // Create transaction records
      await db.transaction.createMany({
        data: [
          {
            id: `txn_seller_${orderId}`,
            userId: seller.id,
            orderId,
            type: 'SALE',
            amount: escrow.sellerAmount,
            status: 'COMPLETED',
            description: `Payment for order ${orderId}`,
          },
          {
            id: `txn_platform_${orderId}`,
            userId: 'platform',
            orderId,
            type: 'COMMISSION',
            amount: escrow.platformCommission,
            status: 'COMPLETED',
            description: `Platform commission for order ${orderId}`,
          },
        ],
      });

      return true;
    }

    return false;
  } catch (error) {
    console.error('Fund release failed:', error);
    throw new Error(`Fund release failed: ${getErrorMessage(error)}`);
  }
}

/**
 * Refund payment to buyer (in case of cancellation or dispute)
 */
export async function refundPaymentToBuyer(
  orderId: string,
  reason: string = 'Order cancelled'
): Promise<boolean> {
  try {
    // Get escrow record
    const escrow = await db.escrow.findUnique({
      where: { orderId },
      include: {
        order: {
          include: {
            buyer: true,
          },
        },
      },
    });

    if (!escrow || escrow.status !== 'HELD') {
      throw new Error('Escrow not found or not in held status');
    }

    // Cancel the payment intent (this refunds the money)
    const paymentIntent = await stripe.paymentIntents.cancel(
      escrow.stripePaymentIntentId
    );

    if (paymentIntent.status === 'canceled') {
      // Update escrow status
      await db.escrow.update({
        where: { orderId },
        data: { status: 'REFUNDED_TO_BUYER' },
      });

      // Create transaction record
      await db.transaction.create({
        data: {
          id: `txn_refund_${orderId}`,
          userId: escrow.order.buyer.id,
          orderId,
          type: 'REFUND',
          amount: escrow.buyerAmount,
          status: 'COMPLETED',
          description: `Refund for order ${orderId}: ${reason}`,
        },
      });

      return true;
    }

    return false;
  } catch (error) {
    console.error('Refund failed:', error);
    throw new Error(`Refund failed: ${getErrorMessage(error)}`);
  }
}

/**
 * Get payment status for an order
 */
export async function getPaymentStatus(orderId: string) {
  try {
    const escrow = await db.escrow.findUnique({
      where: { orderId },
      include: {
        order: {
          select: {
            id: true,
            status: true,
            totalAmount: true,
          },
        },
      },
    });

    if (!escrow) {
      return null;
    }

    // Get Stripe payment intent status
    const paymentIntent = await stripe.paymentIntents.retrieve(
      escrow.stripePaymentIntentId
    );

    return {
      escrowStatus: escrow.status,
      paymentStatus: paymentIntent.status,
      buyerAmount: escrow.buyerAmount,
      sellerAmount: escrow.sellerAmount,
      platformCommission: escrow.platformCommission,
      stripePaymentIntentId: escrow.stripePaymentIntentId,
    };
  } catch (error) {
    console.error('Get payment status failed:', error);
    throw new Error(`Get payment status failed: ${getErrorMessage(error)}`);
  }
}

/**
 * Calculate platform commission for an amount
 */
export function calculateCommission(amount: number): {
  commission: number;
  sellerAmount: number;
  total: number;
} {
  const commission = Math.round(amount * PLATFORM_COMMISSION_RATE);
  const sellerAmount = amount - commission;
  
  return {
    commission,
    sellerAmount,
    total: amount,
  };
}

/**
 * Webhook handler for Stripe events
 */
export async function handleStripeWebhook(
  event: Stripe.Event
): Promise<void> {
  try {
    switch (event.type) {
      case 'payment_intent.succeeded':
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        const orderId = paymentIntent.metadata.orderId;
        
        if (orderId) {
          // Update order status to confirmed
          await db.order.update({
            where: { id: orderId },
            data: { status: 'CONFIRMED' },
          });
        }
        break;
        
      case 'payment_intent.payment_failed':
        const failedPayment = event.data.object as Stripe.PaymentIntent;
        const failedOrderId = failedPayment.metadata.orderId;
        
        if (failedOrderId) {
          // Update order status to cancelled
          await db.order.update({
            where: { id: failedOrderId },
            data: { status: 'CANCELLED' },
          });
        }
        break;
        
      default:
        console.log(`Unhandled event type: ${event.type}`);
    }
  } catch (error) {
    console.error('Webhook handling failed:', error);
    throw new Error(`Webhook handling failed: ${getErrorMessage(error)}`);
  }
}

export { stripe };