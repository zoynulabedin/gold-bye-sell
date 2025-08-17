import { z } from 'zod';

// User validation schemas
export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
  firstName: z.string().min(2, 'First name must be at least 2 characters'),
  lastName: z.string().min(2, 'Last name must be at least 2 characters'),
  phone: z.string().optional(),
  role: z.enum(['BUYER', 'SELLER']).default('BUYER'),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  firstName: z.string().min(2, 'First name must be at least 2 characters'),
  lastName: z.string().min(2, 'Last name must be at least 2 characters'),
  phone: z.string().optional(),
  address: z.object({
    street: z.string().min(1, 'Street is required'),
    city: z.string().min(1, 'City is required'),
    state: z.string().optional(),
    country: z.string().default('Qatar'),
    zipCode: z.string().optional(),
  }).optional(),
});

// Product validation schemas
export const productCreateSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().optional(),
  goldType: z.enum(['JEWELRY', 'COINS', 'BARS', 'SCRAP']),
  purity: z.number().min(1).max(99.99, 'Purity must be between 1 and 99.99%'),
  weight: z.number().min(0.01, 'Weight must be at least 0.01 grams'),
  pricePerGram: z.number().min(0.01, 'Price per gram must be greater than 0'),
  city: z.string().min(1, 'City is required'),
  certification: z.string().optional(),
  images: z.string().optional(),
});

export const productUpdateSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().optional(),
  goldType: z.enum(['JEWELRY', 'COINS', 'BARS', 'SCRAP']),
  purity: z.number().min(1).max(99.99, 'Purity must be between 1 and 99.99%'),
  weight: z.number().min(0.01, 'Weight must be at least 0.01 grams'),
  pricePerGram: z.number().min(0.01, 'Price per gram must be greater than 0'),
  city: z.string().min(1, 'City is required'),
  certification: z.string().optional(),
  images: z.string().optional(),
});

// Order validation schemas
export const createOrderSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1').default(1),
  shippingAddress: z.object({
    street: z.string().min(1, 'Street is required'),
    city: z.string().min(1, 'City is required'),
    state: z.string().optional(),
    country: z.string().default('Qatar'),
    zipCode: z.string().optional(),
  }),
  notes: z.string().optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'DISPUTED']),
});

// Chat and Message validation schemas
export const sendMessageSchema = z.object({
  chatId: z.string().min(1, 'Chat ID is required'),
  content: z.string().min(1, 'Message content is required'),
  type: z.enum(['TEXT', 'IMAGE', 'DOCUMENT', 'SYSTEM']).default('TEXT'),
  fileUrl: z.string().url().optional(),
  fileName: z.string().optional(),
});

// Review validation schemas
export const createReviewSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  revieweeId: z.string().min(1, 'Reviewee ID is required'),
  rating: z.number().int().min(1).max(5, 'Rating must be between 1 and 5'),
  comment: z.string().optional(),
});

// KYC validation schemas
export const kycSubmissionSchema = z.object({
  documents: z.array(z.string().url()).min(1, 'At least one document is required'),
});

// Search and filter schemas
export const productSearchSchema = z.object({
  query: z.string().optional(),
  goldType: z.enum(['JEWELRY', 'COINS', 'BARS', 'SCRAP']).optional(),
  minPrice: z.number().min(0).optional(),
  maxPrice: z.number().min(0).optional(),
  minWeight: z.number().min(0).optional(),
  maxWeight: z.number().min(0).optional(),
  purity: z.number().min(1).max(99.99).optional(),
  city: z.string().optional(),
  sortBy: z.enum(['price', 'weight', 'createdAt', 'purity']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(50).default(20),
});

// Payment validation schemas
export const createPaymentIntentSchema = z.object({
  orderId: z.string().min(1, 'Order ID is required'),
  paymentMethod: z.string().optional(),
});

// Admin validation schemas
export const updateUserStatusSchema = z.object({
  isVerified: z.boolean().optional(),
  kycStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'UNDER_REVIEW']).optional(),
});

export const adminProductStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SOLD', 'INACTIVE', 'PENDING_APPROVAL']),
});

// Type exports for use in components
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type ProductSearchInput = z.infer<typeof productSearchSchema>;