// Removed json import - using Response.json() instead
import crypto from 'crypto';

// In-memory store for rate limiting (in production, use Redis)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();
const loginAttemptStore = new Map<string, { attempts: number; lockedUntil?: number }>();

export interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Maximum requests per window
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}

export interface SecurityHeaders {
  'X-Content-Type-Options': string;
  'X-Frame-Options': string;
  'X-XSS-Protection': string;
  'Strict-Transport-Security': string;
  'Referrer-Policy': string;
  'Content-Security-Policy': string;
  'Permissions-Policy': string;
}

/**
 * Rate limiting middleware
 */
export function rateLimit(config: RateLimitConfig) {
  return (request: Request, identifier?: string) => {
    const key = identifier || getClientIdentifier(request);
    const now = Date.now();
    const windowStart = now - config.windowMs;
    
    // Clean up old entries
    for (const [storeKey, data] of rateLimitStore.entries()) {
      if (data.resetTime < now) {
        rateLimitStore.delete(storeKey);
      }
    }
    
    const current = rateLimitStore.get(key) || { count: 0, resetTime: now + config.windowMs };
    
    // Reset if window has passed
    if (current.resetTime < now) {
      current.count = 0;
      current.resetTime = now + config.windowMs;
    }
    
    current.count++;
    rateLimitStore.set(key, current);
    
    if (current.count > config.maxRequests) {
      const resetTime = Math.ceil((current.resetTime - now) / 1000);
      throw Response.json(
        { error: 'Too many requests', retryAfter: resetTime },
        { 
          status: 429,
          headers: {
            'Retry-After': resetTime.toString(),
            'X-RateLimit-Limit': config.maxRequests.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': current.resetTime.toString()
          }
        }
      );
    }
    
    return {
      remaining: config.maxRequests - current.count,
      resetTime: current.resetTime,
      limit: config.maxRequests
    };
  };
}

/**
 * Login attempt tracking and account lockout
 */
export function trackLoginAttempt(identifier: string, success: boolean) {
  const now = Date.now();
  const lockoutDuration = 15 * 60 * 1000; // 15 minutes
  const maxAttempts = 5;
  
  const current = loginAttemptStore.get(identifier) || { attempts: 0 };
  
  // Check if account is currently locked
  if (current.lockedUntil && current.lockedUntil > now) {
    const remainingTime = Math.ceil((current.lockedUntil - now) / 1000 / 60);
    throw Response.json(
      { error: `Account locked. Try again in ${remainingTime} minutes.` },
      { status: 423 }
    );
  }
  
  if (success) {
    // Reset attempts on successful login
    loginAttemptStore.delete(identifier);
    return { locked: false, attempts: 0 };
  } else {
    // Increment failed attempts
    current.attempts++;
    
    if (current.attempts >= maxAttempts) {
      current.lockedUntil = now + lockoutDuration;
      loginAttemptStore.set(identifier, current);
      
      throw Response.json(
        { error: `Too many failed login attempts. Account locked for 15 minutes.` },
        { status: 423 }
      );
    }
    
    loginAttemptStore.set(identifier, current);
    return { 
      locked: false, 
      attempts: current.attempts,
      remainingAttempts: maxAttempts - current.attempts
    };
  }
}

/**
 * Get client identifier for rate limiting
 */
function getClientIdentifier(request: Request): string {
  // Try to get real IP from headers (for reverse proxy setups)
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const cfConnectingIp = request.headers.get('cf-connecting-ip');
  
  const ip = cfConnectingIp || realIp || forwarded?.split(',')[0] || 'unknown';
  
  // Include user agent for additional uniqueness
  const userAgent = request.headers.get('user-agent') || 'unknown';
  const hash = crypto.createHash('sha256').update(ip + userAgent).digest('hex').slice(0, 16);
  
  return hash;
}

/**
 * Security headers for all responses
 */
export function getSecurityHeaders(): SecurityHeaders {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://js.stripe.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: https:",
      "connect-src 'self' https://api.stripe.com",
      "frame-src https://js.stripe.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'"
    ].join('; '),
    'Permissions-Policy': [
      'camera=()',
      'microphone=()',
      'geolocation=()',
      'payment=(self)'
    ].join(', ')
  };
}

/**
 * Validate request origin and CSRF protection
 */
export function validateRequestOrigin(request: Request, allowedOrigins: string[] = []) {
  const origin = request.headers.get('origin');
  const referer = request.headers.get('referer');
  const host = request.headers.get('host');
  
  // For same-origin requests
  if (!origin && referer) {
    const refererUrl = new URL(referer);
    if (refererUrl.host === host) {
      return true;
    }
  }
  
  // Check against allowed origins
  if (origin) {
    const allowed = [
      `https://${host}`,
      `http://${host}`, // For development
      ...allowedOrigins
    ];
    
    if (allowed.includes(origin)) {
      return true;
    }
  }
  
  throw Response.json(
    { error: 'Invalid request origin' },
    { status: 403 }
  );
}

/**
 * Input sanitization
 */
export function sanitizeInput(input: string): string {
  if (typeof input !== 'string') {
    return '';
  }
  
  return input
    .trim()
    .replace(/[<>"'&]/g, (char) => {
      const entities: { [key: string]: string } = {
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#x27;',
        '&': '&amp;'
      };
      return entities[char] || char;
    });
}

/**
 * Validate file upload security
 */
export function validateFileUpload(file: File, options: {
  maxSize?: number;
  allowedTypes?: string[];
  allowedExtensions?: string[];
} = {}) {
  const {
    maxSize = 5 * 1024 * 1024, // 5MB default
    allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.pdf']
  } = options;
  
  // Check file size
  if (file.size > maxSize) {
    throw new Error(`File size exceeds limit of ${Math.round(maxSize / 1024 / 1024)}MB`);
  }
  
  // Check MIME type
  if (!allowedTypes.includes(file.type)) {
    throw new Error(`File type ${file.type} is not allowed`);
  }
  
  // Check file extension
  const extension = '.' + file.name.split('.').pop()?.toLowerCase();
  if (!allowedExtensions.includes(extension)) {
    throw new Error(`File extension ${extension} is not allowed`);
  }
  
  // Additional security checks
  if (file.name.includes('..') || file.name.includes('/') || file.name.includes('\\')) {
    throw new Error('Invalid file name');
  }
  
  return true;
}

/**
 * Generate secure filename
 */
export function generateSecureFilename(originalName: string, userId: string): string {
  const extension = originalName.split('.').pop()?.toLowerCase() || '';
  const timestamp = Date.now();
  const random = crypto.randomBytes(8).toString('hex');
  const userHash = crypto.createHash('sha256').update(userId).digest('hex').slice(0, 8);
  
  return `${userHash}_${timestamp}_${random}.${extension}`;
}

/**
 * Password strength validation
 */
export function validatePasswordStrength(password: string): {
  isValid: boolean;
  score: number;
  feedback: string[];
} {
  const feedback: string[] = [];
  let score = 0;
  
  // Length check
  if (password.length >= 8) {
    score += 1;
  } else {
    feedback.push('Password must be at least 8 characters long');
  }
  
  if (password.length >= 12) {
    score += 1;
  }
  
  // Character variety checks
  if (/[a-z]/.test(password)) {
    score += 1;
  } else {
    feedback.push('Password must contain lowercase letters');
  }
  
  if (/[A-Z]/.test(password)) {
    score += 1;
  } else {
    feedback.push('Password must contain uppercase letters');
  }
  
  if (/[0-9]/.test(password)) {
    score += 1;
  } else {
    feedback.push('Password must contain numbers');
  }
  
  if (/[^a-zA-Z0-9]/.test(password)) {
    score += 1;
  } else {
    feedback.push('Password must contain special characters');
  }
  
  // Common password patterns
  const commonPatterns = [
    /123456/,
    /password/i,
    /qwerty/i,
    /admin/i,
    /letmein/i
  ];
  
  if (commonPatterns.some(pattern => pattern.test(password))) {
    score -= 2;
    feedback.push('Password contains common patterns');
  }
  
  return {
    isValid: score >= 4 && feedback.length === 0,
    score: Math.max(0, Math.min(6, score)),
    feedback
  };
}

/**
 * Clean up expired entries from stores
 */
export function cleanupSecurityStores() {
  const now = Date.now();
  
  // Clean rate limit store
  for (const [key, data] of rateLimitStore.entries()) {
    if (data.resetTime < now) {
      rateLimitStore.delete(key);
    }
  }
  
  // Clean login attempt store
  for (const [key, data] of loginAttemptStore.entries()) {
    if (data.lockedUntil && data.lockedUntil < now) {
      loginAttemptStore.delete(key);
    }
  }
}

// Clean up stores every 5 minutes
setInterval(cleanupSecurityStores, 5 * 60 * 1000);