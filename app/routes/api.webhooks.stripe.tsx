import type { Route } from './+types/api.webhooks.stripe';
import { handleStripeWebhook } from '~/lib/payment.server';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2023-10-16',
});

const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET || '';

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const body = await request.text();
  const signature = request.headers.get('stripe-signature');

  if (!signature) {
    console.error('Missing Stripe signature');
    return new Response('Missing signature', { status: 400 });
  }

  let event: Stripe.Event;

  try {
    // Verify webhook signature
    event = stripe.webhooks.constructEvent(body, signature, endpointSecret);
  } catch (error) {
    console.error('Webhook signature verification failed:', error);
    return new Response('Invalid signature', { status: 400 });
  }

  try {
    // Handle the webhook event
    await handleStripeWebhook(event);
    
    console.log(`Webhook handled successfully: ${event.type}`);
    return new Response('Webhook handled', { status: 200 });
  } catch (error) {
    console.error('Webhook handling failed:', error);
    return new Response('Webhook handling failed', { status: 500 });
  }
}

// Disable CSRF protection for webhooks
export const handle = {
  csrf: false,
};