import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import crypto from 'crypto';
import { db } from './db.server';

// Configure authenticator
authenticator.options = {
  window: 1, // Allow 1 step before/after current time
  step: 30, // 30 second time step
};

export interface TwoFactorSetup {
  secret: string;
  qrCodeUrl: string;
  backupCodes: string[];
}

/**
 * Generate a new 2FA secret and QR code for a user
 */
export async function generate2FASetup(userId: string, userEmail: string): Promise<TwoFactorSetup> {
  // Generate a random secret
  const secret = authenticator.generateSecret();
  
  // Create the service name and account name for the QR code
  const serviceName = 'Gold Buy/Sell Platform';
  const accountName = userEmail;
  
  // Generate the otpauth URL
  const otpauthUrl = authenticator.keyuri(accountName, serviceName, secret);
  
  // Generate QR code
  const qrCodeUrl = await QRCode.toDataURL(otpauthUrl);
  
  // Generate backup codes
  const backupCodes = generateBackupCodes();
  
  return {
    secret,
    qrCodeUrl,
    backupCodes,
  };
}

/**
 * Verify a 2FA token
 */
export function verify2FAToken(token: string, secret: string): boolean {
  try {
    return authenticator.verify({ token, secret });
  } catch (error) {
    console.error('2FA verification error:', error);
    return false;
  }
}

/**
 * Enable 2FA for a user
 */
export async function enable2FA(
  userId: string,
  secret: string,
  token: string,
  backupCodes: string[]
): Promise<boolean> {
  // Verify the token first
  if (!verify2FAToken(token, secret)) {
    return false;
  }

  try {
    // Hash backup codes before storing
    const hashedBackupCodes = backupCodes.map(code => hashBackupCode(code));

    // Update user with 2FA settings
    await db.user.update({
      where: { id: userId },
      data: {
        twoFactorEnabled: true,
        twoFactorSecret: secret,
        backupCodes: hashedBackupCodes,
      },
    });

    return true;
  } catch (error) {
    console.error('Error enabling 2FA:', error);
    return false;
  }
}

/**
 * Disable 2FA for a user
 */
export async function disable2FA(userId: string, token: string): Promise<boolean> {
  try {
    // Get user's current 2FA secret
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { twoFactorSecret: true, twoFactorEnabled: true },
    });

    if (!user || !user.twoFactorEnabled || !user.twoFactorSecret) {
      return false;
    }

    // Verify the token
    if (!verify2FAToken(token, user.twoFactorSecret)) {
      return false;
    }

    // Disable 2FA
    await db.user.update({
      where: { id: userId },
      data: {
        twoFactorEnabled: false,
        twoFactorSecret: null,
        backupCodes: [],
      },
    });

    return true;
  } catch (error) {
    console.error('Error disabling 2FA:', error);
    return false;
  }
}

/**
 * Verify 2FA for login
 */
export async function verify2FAForLogin(
  userId: string,
  token: string
): Promise<{ success: boolean; isBackupCode?: boolean }> {
  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        twoFactorEnabled: true,
        twoFactorSecret: true,
        backupCodes: true,
      },
    });

    if (!user || !user.twoFactorEnabled || !user.twoFactorSecret) {
      return { success: false };
    }

    // First try to verify as a regular TOTP token
    if (verify2FAToken(token, user.twoFactorSecret)) {
      return { success: true };
    }

    // If regular token fails, check if it's a backup code
    const hashedToken = hashBackupCode(token);
    const backupCodeIndex = user.backupCodes.findIndex(code => code === hashedToken);
    
    if (backupCodeIndex !== -1) {
      // Remove the used backup code
      const updatedBackupCodes = user.backupCodes.filter((_, index) => index !== backupCodeIndex);
      
      await db.user.update({
        where: { id: userId },
        data: { backupCodes: updatedBackupCodes },
      });

      return { success: true, isBackupCode: true };
    }

    return { success: false };
  } catch (error) {
    console.error('Error verifying 2FA for login:', error);
    return { success: false };
  }
}

/**
 * Generate new backup codes for a user
 */
export async function regenerateBackupCodes(userId: string, token: string): Promise<string[] | null> {
  try {
    // Get user's current 2FA secret
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { twoFactorSecret: true, twoFactorEnabled: true },
    });

    if (!user || !user.twoFactorEnabled || !user.twoFactorSecret) {
      return null;
    }

    // Verify the token
    if (!verify2FAToken(token, user.twoFactorSecret)) {
      return null;
    }

    // Generate new backup codes
    const newBackupCodes = generateBackupCodes();
    const hashedBackupCodes = newBackupCodes.map(code => hashBackupCode(code));

    // Update user with new backup codes
    await db.user.update({
      where: { id: userId },
      data: { backupCodes: hashedBackupCodes },
    });

    return newBackupCodes;
  } catch (error) {
    console.error('Error regenerating backup codes:', error);
    return null;
  }
}

/**
 * Generate backup codes
 */
function generateBackupCodes(): string[] {
  const codes: string[] = [];
  
  for (let i = 0; i < 10; i++) {
    // Generate 8-character alphanumeric code
    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    codes.push(code);
  }
  
  return codes;
}

/**
 * Hash a backup code for secure storage
 */
function hashBackupCode(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex');
}

/**
 * Check if user has 2FA enabled
 */
export async function is2FAEnabled(userId: string): Promise<boolean> {
  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { twoFactorEnabled: true },
    });

    return user?.twoFactorEnabled || false;
  } catch (error) {
    console.error('Error checking 2FA status:', error);
    return false;
  }
}

/**
 * Get remaining backup codes count
 */
export async function getBackupCodesCount(userId: string): Promise<number> {
  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { backupCodes: true },
    });

    return user?.backupCodes?.length || 0;
  } catch (error) {
    console.error('Error getting backup codes count:', error);
    return 0;
  }
}