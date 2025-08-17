// Gold price service for fetching live gold prices

interface GoldPriceData {
  price: number;
  currency: string;
  unit: string; // per ounce, per gram, etc.
  lastUpdated: string;
  change24h: number;
  changePercent24h: number;
}

interface GoldPrices {
  usd: GoldPriceData;
  qar: GoldPriceData;
  eur: GoldPriceData;
}

// Cache for gold prices (in production, use Redis or similar)
let priceCache: {
  data: GoldPrices | null;
  lastFetch: number;
} = {
  data: null,
  lastFetch: 0
};

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
const USD_TO_QAR_RATE = 3.64; // Fixed rate, in production use live forex API

// Mock API response (in production, use real gold price API like metals-api.com)
function getMockGoldPrices(): GoldPrices {
  const basePrice = 2000 + Math.random() * 100; // Mock price around $2000-2100
  const change = (Math.random() - 0.5) * 50; // Random change ±$25
  const changePercent = (change / basePrice) * 100;

  return {
    usd: {
      price: Math.round(basePrice * 100) / 100,
      currency: 'USD',
      unit: 'per ounce',
      lastUpdated: new Date().toISOString(),
      change24h: Math.round(change * 100) / 100,
      changePercent24h: Math.round(changePercent * 100) / 100
    },
    qar: {
      price: Math.round(basePrice * USD_TO_QAR_RATE * 100) / 100,
      currency: 'QAR',
      unit: 'per ounce',
      lastUpdated: new Date().toISOString(),
      change24h: Math.round(change * USD_TO_QAR_RATE * 100) / 100,
      changePercent24h: Math.round(changePercent * 100) / 100
    },
    eur: {
      price: Math.round(basePrice * 0.85 * 100) / 100, // Mock EUR rate
      currency: 'EUR',
      unit: 'per ounce',
      lastUpdated: new Date().toISOString(),
      change24h: Math.round(change * 0.85 * 100) / 100,
      changePercent24h: Math.round(changePercent * 100) / 100
    }
  };
}

// Fetch live gold prices (with caching)
export async function getLiveGoldPrices(): Promise<GoldPrices> {
  const now = Date.now();
  
  // Return cached data if still valid
  if (priceCache.data && (now - priceCache.lastFetch) < CACHE_DURATION) {
    return priceCache.data;
  }

  try {
    // In production, replace with real API call
    // Example: const response = await fetch('https://api.metals.live/v1/spot/gold');
    
    const prices = getMockGoldPrices();
    
    // Update cache
    priceCache = {
      data: prices,
      lastFetch: now
    };
    
    return prices;
  } catch (error) {
    console.error('Failed to fetch gold prices:', error);
    
    // Return cached data if available, otherwise mock data
    if (priceCache.data) {
      return priceCache.data;
    }
    
    return getMockGoldPrices();
  }
}

// Convert price per ounce to price per gram
export function convertOunceToGram(pricePerOunce: number): number {
  return Math.round((pricePerOunce / 31.1035) * 100) / 100;
}

// Calculate gold price based on purity (karat)
export function calculatePurityPrice(basePrice: number, karat: number): number {
  const purityPercentage = karat / 24;
  return Math.round(basePrice * purityPercentage * 100) / 100;
}

// Get price for specific weight and purity
export function calculateGoldValue(
  pricePerGram: number,
  weight: number,
  karat: number
): number {
  const purityPrice = calculatePurityPrice(pricePerGram, karat);
  return Math.round(purityPrice * weight * 100) / 100;
}

// Format price with currency symbol
export function formatPrice(price: number, currency: string): string {
  const symbols: Record<string, string> = {
    USD: '$',
    QAR: 'QR ',
    EUR: '€'
  };
  
  const symbol = symbols[currency] || currency + ' ';
  
  if (currency === 'QAR') {
    return `${symbol}${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  
  return `${symbol}${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Get price trend indicator
export function getPriceTrend(changePercent: number): {
  trend: 'up' | 'down' | 'neutral';
  color: string;
  icon: string;
} {
  if (changePercent > 0.1) {
    return { trend: 'up', color: 'text-green-600', icon: '↗️' };
  } else if (changePercent < -0.1) {
    return { trend: 'down', color: 'text-red-600', icon: '↘️' };
  } else {
    return { trend: 'neutral', color: 'text-gray-600', icon: '→' };
  }
}

// Historical price data (mock)
export interface HistoricalPrice {
  date: string;
  price: number;
}

export function getHistoricalPrices(days: number = 30): HistoricalPrice[] {
  const prices: HistoricalPrice[] = [];
  const basePrice = 2000;
  
  for (let i = days; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    
    // Generate mock price with some volatility
    const volatility = (Math.random() - 0.5) * 100;
    const price = basePrice + volatility + (Math.sin(i / 10) * 50);
    
    prices.push({
      date: date.toISOString().split('T')[0],
      price: Math.round(price * 100) / 100
    });
  }
  
  return prices;
}