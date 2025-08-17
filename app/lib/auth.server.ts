import { redirect } from 'react-router-dom';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { prisma } from './db.server';
import type { User } from '@prisma/client';
import { getErrorMessage } from './utils';
import { verify2FAForLogin, is2FAEnabled } from './2fa.server';
import { trackLoginAttempt, getClientIdentifier, rateLimit } from './security.server';
import { createSessionToken, verifySessionToken } from './encryption.server';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-key';
const JWT_EXPIRES_IN = '7d';

// Rate limiting for login attempts
const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 5, // 5 attempts per window
});

export interface JWTPayload {
  userId: string;
  email: string;
  role: string;
}

// JWT Token functions
export function generateToken(user: Pick<User, 'id' | 'email' | 'role'>): string {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export function verifyToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload;
  } catch {
    return null;
  }
}

// Password functions
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword);
}

// User authentication functions
export async function authenticateUser(
  email: string,
  password: string,
  twoFactorCode?: string,
  request?: Request
): Promise<{ user: User | null; requiresTwoFactor?: boolean; userId?: string }> {
  try {
    // Apply rate limiting
    if (request) {
      loginRateLimit(request, email);
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isVerified: true,
        kycStatus: true,
        password: true,
        twoFactorEnabled: true,
        twoFactorSecret: true,
        backupCodes: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user || !user.password) {
      // Track failed login attempt
      if (request) {
        const identifier = email;
        trackLoginAttempt(identifier, false);
      }
      return { user: null };
    }

    const isValidPassword = await verifyPassword(password, user.password);
    if (!isValidPassword) {
      // Track failed login attempt
      if (request) {
        const identifier = email;
        trackLoginAttempt(identifier, false);
      }
      return { user: null };
    }

    // Check if 2FA is enabled
    if (user.twoFactorEnabled) {
      if (!twoFactorCode) {
        return {
          user: null,
          requiresTwoFactor: true,
          userId: user.id,
        };
      }

      // Verify 2FA code
      const twoFactorResult = await verify2FAForLogin(user.id, twoFactorCode);
      if (!twoFactorResult.success) {
        // Track failed login attempt
        if (request) {
          const identifier = email;
          trackLoginAttempt(identifier, false);
        }
        return { user: null };
      }
    }

    // Track successful login attempt
    if (request) {
      const identifier = email;
      trackLoginAttempt(identifier, true);
    }

    return { user: user as User };
  } catch (error) {
    console.error('Authentication error:', error);
    return { user: null };
  }
}

export async function createUser(userData: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role?: 'BUYER' | 'SELLER';
}): Promise<User> {
  const hashedPassword = await hashPassword(userData.password);

  return prisma.user.create({
    data: {
      ...userData,
      password: hashedPassword,
      role: userData.role || 'BUYER',
    },
  });
}

export async function getUserById(id: string): Promise<User | null> {
  return prisma.user.findUnique({
    where: { id },
  });
}

export async function getUserByEmail(email: string): Promise<User | null> {
  return prisma.user.findUnique({
    where: { email },
  });
}

// Session management
export function getTokenFromRequest(request: Request): string | null {
  const authHeader = request.headers.get('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  // Also check for token in cookies
  const cookieHeader = request.headers.get('Cookie');
  if (cookieHeader) {
    const cookies = cookieHeader.split(';').reduce((acc, cookie) => {
      const [key, value] = cookie.trim().split('=');
      acc[key] = value;
      return acc;
    }, {} as Record<string, string>);
    
    return cookies.token || null;
  }

  return null;
}

export async function requireAuth(request: Request): Promise<User> {
  const token = getTokenFromRequest(request);
  
  if (!token) {
    throw new Response('Unauthorized', { status: 401 });
  }

  const payload = verifyToken(token);
  if (!payload) {
    throw new Response('Invalid token', { status: 401 });
  }

  const user = await getUserById(payload.userId);
  if (!user) {
    throw new Response('User not found', { status: 401 });
  }

  return user;
}

export async function requireRole(
  request: Request,
  allowedRoles: string[]
): Promise<User> {
  const user = await requireAuth(request);
  
  if (!allowedRoles.includes(user.role)) {
    throw new Response('Forbidden', { status: 403 });
  }

  return user;
}

// Optional auth - returns user if authenticated, null otherwise
export async function getOptionalUser(request: Request): Promise<User | null> {
  try {
    return await requireAuth(request);
  } catch {
    return null;
  }
}

export async function login(email: string, password: string, twoFactorCode?: string, request?: Request) {
  try {
    const authResult = await authenticateUser(email, password, twoFactorCode, request);
    
    if (!authResult.user) {
      if (authResult.requiresTwoFactor) {
        return {
          requiresTwoFactor: true,
          userId: authResult.userId,
        };
      }
      throw new Error('Invalid email or password');
    }

    const token = jwt.sign(
      { userId: authResult.user.id, email: authResult.user.email, role: authResult.user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return {
      token,
      user: {
        id: authResult.user.id,
        email: authResult.user.email,
        firstName: authResult.user.firstName,
        lastName: authResult.user.lastName,
        role: authResult.user.role,
        isVerified: authResult.user.isVerified,
        kycStatus: authResult.user.kycStatus,
        twoFactorEnabled: authResult.user.twoFactorEnabled,
      },
    };
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}