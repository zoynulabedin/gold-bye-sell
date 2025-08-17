import { clsx, type ClassValue } from 'clsx';
import { ZodError } from 'zod';

// Utility function for combining class names
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

// Format currency in QAR
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-QA', {
    style: 'currency',
    currency: 'QAR',
    minimumFractionDigits: 2,
  }).format(amount);
}

// Format weight in grams
export function formatWeight(weight: number): string {
  if (weight >= 1000) {
    return `${(weight / 1000).toFixed(2)} kg`;
  }
  return `${weight.toFixed(2)} g`;
}

// Format date
export function formatDate(date: Date | string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-QA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(dateObj);
}

// Format relative time (e.g., "2 hours ago")
export function formatRelativeTime(date: Date | string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - dateObj.getTime()) / 1000);

  if (diffInSeconds < 60) {
    return 'Just now';
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
  }

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
  }

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) {
    return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
  }

  return formatDate(dateObj);
}

// Generate order number
export function generateOrderNumber(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `ORD-${timestamp}-${random}`.toUpperCase();
}

// Calculate commission (5%)
export function calculateCommission(amount: number): number {
  return amount * 0.05;
}

// Calculate seller payout (95%)
export function calculateSellerPayout(amount: number): number {
  return amount - calculateCommission(amount);
}

// Validate file type for uploads
export function isValidImageType(file: File): boolean {
  const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  return validTypes.includes(file.type);
}

export function isValidDocumentType(file: File): boolean {
  const validTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
  return validTypes.includes(file.type);
}

// File size validation
export function isValidFileSize(file: File, maxSizeInMB: number = 5): boolean {
  const maxSizeInBytes = maxSizeInMB * 1024 * 1024;
  return file.size <= maxSizeInBytes;
}

// Generate avatar URL (placeholder)
export function generateAvatarUrl(name: string): string {
  const initials = name
    .split(' ')
    .map(word => word.charAt(0))
    .join('')
    .toUpperCase();
  
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}&background=random&color=fff&size=200`;
}

// Truncate text
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

// Slugify text for URLs
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

// Get product type display name
export function getProductTypeDisplayName(type: string): string {
  const typeMap: Record<string, string> = {
    BAR: 'Gold Bar',
    COIN: 'Gold Coin',
    JEWELRY: 'Jewelry',
    BULLION: 'Bullion',
  };
  return typeMap[type] || type;
}

// Get status color for UI
export function getStatusColor(status: string): string {
  const colorMap: Record<string, string> = {
    PENDING: 'bg-yellow-100 text-yellow-800',
    CONFIRMED: 'bg-blue-100 text-blue-800',
    SHIPPED: 'bg-purple-100 text-purple-800',
    DELIVERED: 'bg-green-100 text-green-800',
    COMPLETED: 'bg-green-100 text-green-800',
    CANCELLED: 'bg-red-100 text-red-800',
    DISPUTED: 'bg-orange-100 text-orange-800',
    ACTIVE: 'bg-green-100 text-green-800',
    SOLD: 'bg-gray-100 text-gray-800',
    INACTIVE: 'bg-red-100 text-red-800',
    APPROVED: 'bg-green-100 text-green-800',
    REJECTED: 'bg-red-100 text-red-800',
    UNDER_REVIEW: 'bg-yellow-100 text-yellow-800',
  };
  return colorMap[status] || 'bg-gray-100 text-gray-800';
}

// Error handling
export function getErrorMessage(error: unknown): string {
  if (error instanceof ZodError) {
    // Handle Zod validation errors - return the first error message
    if (error.errors && error.errors.length > 0) {
      return error.errors[0].message;
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'An unexpected error occurred';
}

// Get all validation errors for forms
export function getValidationErrors(error: unknown): Record<string, string> {
  if (error instanceof ZodError) {
    const errors: Record<string, string> = {};
    error.errors.forEach((err) => {
      const path = err.path.join('.');
      errors[path] = err.message;
    });
    return errors;
  }
  return {};
}

// Pagination helpers
export function getPaginationInfo(page: number, limit: number, total: number) {
  const totalPages = Math.ceil(total / limit);
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;
  const startIndex = (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, total);

  return {
    currentPage: page,
    totalPages,
    hasNextPage,
    hasPrevPage,
    startIndex,
    endIndex,
    total,
  };
}

// Phone number formatting for Qatar
export function formatQatarPhone(phone: string): string {
  // Remove all non-digits
  const digits = phone.replace(/\D/g, '');
  
  // Qatar phone numbers are typically 8 digits
  if (digits.length === 8) {
    return `+974 ${digits.substring(0, 4)} ${digits.substring(4)}`;
  }
  
  // If it already includes country code
  if (digits.length === 11 && digits.startsWith('974')) {
    const localNumber = digits.substring(3);
    return `+974 ${localNumber.substring(0, 4)} ${localNumber.substring(4)}`;
  }
  
  return phone; // Return as-is if format is not recognized
}

// Validate Qatar phone number
export function isValidQatarPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  
  // Check if it's 8 digits (local) or 11 digits with 974 country code
  if (digits.length === 8) {
    return /^[3-7]\d{7}$/.test(digits); // Qatar mobile numbers start with 3-7
  }
  
  if (digits.length === 11 && digits.startsWith('974')) {
    const localNumber = digits.substring(3);
    return /^[3-7]\d{7}$/.test(localNumber);
  }
  
  return false;
}