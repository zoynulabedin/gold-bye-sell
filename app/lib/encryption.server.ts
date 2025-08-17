import crypto from 'crypto';

// Get encryption key from environment variable
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;

if (!ENCRYPTION_KEY) {
  throw new Error('ENCRYPTION_KEY environment variable is required');
}

// Ensure the key is 32 bytes (256 bits)
const key = crypto.scryptSync(ENCRYPTION_KEY, 'salt', 32);

export interface EncryptedData {
  encrypted: string;
  iv: string;
  tag: string;
}

/**
 * Encrypt sensitive data using AES-256-GCM
 */
export function encrypt(text: string): EncryptedData {
  try {
    // Generate a random initialization vector
    const iv = crypto.randomBytes(16);
    
    // Create cipher
    const cipher = crypto.createCipherGCM('aes-256-gcm', key);
    cipher.setAAD(Buffer.from('gold-buy-sell-platform'));
    
    // Encrypt the text
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    // Get the authentication tag
    const tag = cipher.getAuthTag();
    
    return {
      encrypted,
      iv: iv.toString('hex'),
      tag: tag.toString('hex')
    };
  } catch (error) {
    console.error('Encryption error:', error);
    throw new Error('Failed to encrypt data');
  }
}

/**
 * Decrypt data that was encrypted with the encrypt function
 */
export function decrypt(encryptedData: EncryptedData): string {
  try {
    const { encrypted, iv, tag } = encryptedData;
    
    // Create decipher
    const decipher = crypto.createDecipherGCM('aes-256-gcm', key);
    decipher.setAAD(Buffer.from('gold-buy-sell-platform'));
    decipher.setAuthTag(Buffer.from(tag, 'hex'));
    
    // Decrypt the text
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    console.error('Decryption error:', error);
    throw new Error('Failed to decrypt data');
  }
}

/**
 * Hash sensitive data using SHA-256 with salt
 */
export function hashData(data: string, salt?: string): { hash: string; salt: string } {
  try {
    const usedSalt = salt || crypto.randomBytes(16).toString('hex');
    const hash = crypto.createHash('sha256');
    hash.update(data + usedSalt);
    
    return {
      hash: hash.digest('hex'),
      salt: usedSalt
    };
  } catch (error) {
    console.error('Hashing error:', error);
    throw new Error('Failed to hash data');
  }
}

/**
 * Verify hashed data
 */
export function verifyHash(data: string, hash: string, salt: string): boolean {
  try {
    const { hash: computedHash } = hashData(data, salt);
    return computedHash === hash;
  } catch (error) {
    console.error('Hash verification error:', error);
    return false;
  }
}

/**
 * Generate a secure random token
 */
export function generateSecureToken(length: number = 32): string {
  return crypto.randomBytes(length).toString('hex');
}

/**
 * Generate a cryptographically secure random string
 */
export function generateSecureString(length: number = 16): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  
  for (let i = 0; i < length; i++) {
    const randomIndex = crypto.randomInt(0, chars.length);
    result += chars[randomIndex];
  }
  
  return result;
}

/**
 * Encrypt sensitive user data for storage
 */
export function encryptUserData(data: {
  ssn?: string;
  bankAccount?: string;
  creditCard?: string;
  [key: string]: any;
}): { [key: string]: any } {
  const encryptedData: { [key: string]: any } = { ...data };
  
  // Fields that should be encrypted
  const sensitiveFields = ['ssn', 'bankAccount', 'creditCard'];
  
  for (const field of sensitiveFields) {
    if (data[field]) {
      encryptedData[field] = encrypt(data[field]);
    }
  }
  
  return encryptedData;
}

/**
 * Decrypt sensitive user data after retrieval
 */
export function decryptUserData(data: {
  ssn?: EncryptedData;
  bankAccount?: EncryptedData;
  creditCard?: EncryptedData;
  [key: string]: any;
}): { [key: string]: any } {
  const decryptedData: { [key: string]: any } = { ...data };
  
  // Fields that should be decrypted
  const sensitiveFields = ['ssn', 'bankAccount', 'creditCard'];
  
  for (const field of sensitiveFields) {
    if (data[field] && typeof data[field] === 'object' && 'encrypted' in data[field]) {
      try {
        decryptedData[field] = decrypt(data[field] as EncryptedData);
      } catch (error) {
        console.error(`Failed to decrypt ${field}:`, error);
        decryptedData[field] = null;
      }
    }
  }
  
  return decryptedData;
}

/**
 * Create a secure session token
 */
export function createSessionToken(): {
  token: string;
  hashedToken: string;
  expiresAt: Date;
} {
  const token = generateSecureToken(64);
  const { hash: hashedToken } = hashData(token);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
  
  return {
    token,
    hashedToken,
    expiresAt
  };
}

/**
 * Verify a session token
 */
export function verifySessionToken(token: string, hashedToken: string, salt: string): boolean {
  return verifyHash(token, hashedToken, salt);
}

/**
 * Mask sensitive data for display purposes
 */
export function maskSensitiveData(data: string, visibleChars: number = 4): string {
  if (!data || data.length <= visibleChars) {
    return '*'.repeat(data?.length || 0);
  }
  
  const masked = '*'.repeat(data.length - visibleChars);
  const visible = data.slice(-visibleChars);
  
  return masked + visible;
}

/**
 * Generate a secure API key
 */
export function generateApiKey(): {
  apiKey: string;
  hashedApiKey: string;
  salt: string;
} {
  const apiKey = `gbs_${generateSecureString(32)}`;
  const { hash: hashedApiKey, salt } = hashData(apiKey);
  
  return {
    apiKey,
    hashedApiKey,
    salt
  };
}

/**
 * Verify an API key
 */
export function verifyApiKey(apiKey: string, hashedApiKey: string, salt: string): boolean {
  return verifyHash(apiKey, hashedApiKey, salt);
}

/**
 * Create a secure password reset token
 */
export function createPasswordResetToken(): {
  token: string;
  hashedToken: string;
  salt: string;
  expiresAt: Date;
} {
  const token = generateSecureToken(32);
  const { hash: hashedToken, salt } = hashData(token);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
  
  return {
    token,
    hashedToken,
    salt,
    expiresAt
  };
}

/**
 * Verify a password reset token
 */
export function verifyPasswordResetToken(
  token: string, 
  hashedToken: string, 
  salt: string, 
  expiresAt: Date
): boolean {
  // Check if token has expired
  if (new Date() > expiresAt) {
    return false;
  }
  
  return verifyHash(token, hashedToken, salt);
}