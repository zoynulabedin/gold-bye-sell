import { useState, useEffect } from 'react';

interface GoldPriceData {
  price: number;
  currency: string;
  unit: string;
  lastUpdated: string;
  change24h: number;
  changePercent24h: number;
}

interface GoldPrices {
  usd: GoldPriceData;
  qar: GoldPriceData;
  eur: GoldPriceData;
}

interface GoldPricesProps {
  unit?: 'ounce' | 'gram';
  compact?: boolean;
  showChart?: boolean;
}

export default function GoldPrices({ unit = 'gram', compact = false, showChart = false }: GoldPricesProps) {
  const [prices, setPrices] = useState<GoldPrices | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchPrices = async () => {
    try {
      setLoading(true);
      
      // Mock data for demonstration
      const mockPrices: GoldPrices = {
        usd: {
          price: unit === 'gram' ? 65.42 : 2034.50,
          currency: 'USD',
          unit: unit,
          lastUpdated: new Date().toISOString(),
          change24h: 1.23,
          changePercent24h: 1.92
        },
        qar: {
          price: unit === 'gram' ? 238.15 : 7405.20,
          currency: 'QAR',
          unit: unit,
          lastUpdated: new Date().toISOString(),
          change24h: 4.47,
          changePercent24h: 1.92
        },
        eur: {
           price: unit === 'gram' ? 59.87 : 1861.45,
          currency: 'EUR',
          unit: unit,
          lastUpdated: new Date().toISOString(),
          change24h: 1.12,
          changePercent24h: 1.90
        }
      };
      
      setPrices(mockPrices);
      setLastUpdated(new Date());
      setError(null);
    } catch (err) {
      setError('Network error');
      console.error('Error fetching gold prices:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrices();
    
    // Auto-refresh every 5 minutes
    const interval = setInterval(fetchPrices, 5 * 60 * 1000);
    
    return () => clearInterval(interval);
  }, [unit]);

  if (loading && !prices) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="space-y-3">
            <div className="h-8 bg-gray-200 rounded"></div>
            <div className="h-8 bg-gray-200 rounded"></div>
            <div className="h-8 bg-gray-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="text-center">
          <div className="text-red-500 mb-2">⚠️ Error loading prices</div>
          <p className="text-gray-600 text-sm mb-4">{error}</p>
          <button
            onClick={fetchPrices}
            className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!prices) return null;

  const formatCurrency = (price: number, currency: string) => {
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
  };

  const getTrend = (changePercent: number) => {
    if (changePercent > 0.1) {
      return { trend: 'up', color: 'text-green-600', icon: '↗️' };
    } else if (changePercent < -0.1) {
      return { trend: 'down', color: 'text-red-600', icon: '↘️' };
    } else {
      return { trend: 'neutral', color: 'text-gray-600', icon: '→' };
    }
  };

  if (compact) {
    return (
      <div className="bg-gradient-to-r from-yellow-400 to-yellow-600 text-white rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-sm">Gold Price (QAR)</h3>
            <div className="text-2xl font-bold">
              {formatCurrency(prices.qar.price, 'QAR')}
              <span className="text-sm font-normal">/{unit}</span>
            </div>
          </div>
          <div className="text-right">
            <div className={`flex items-center ${getTrend(prices.qar.changePercent24h).color}`}>
              <span className="mr-1">{getTrend(prices.qar.changePercent24h).icon}</span>
              <span className="font-semibold">
                {prices.qar.changePercent24h > 0 ? '+' : ''}{prices.qar.changePercent24h.toFixed(2)}%
              </span>
            </div>
            <div className="text-xs opacity-90">
              {formatCurrency(Math.abs(prices.qar.change24h), 'QAR')} 24h
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">Live Gold Prices</h2>
          <div className="flex items-center space-x-2">
            <button
              onClick={fetchPrices}
              disabled={loading}
              className="p-2 text-gray-500 hover:text-gray-700 transition-colors"
              title="Refresh prices"
            >
              <svg className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
            {lastUpdated && (
              <span className="text-xs text-gray-500">
                Updated {lastUpdated.toLocaleTimeString()}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Object.entries(prices).map(([key, priceData]) => {
            const trend = getTrend(priceData.changePercent24h);
            
            return (
              <div key={key} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-gray-700 uppercase">{priceData.currency}</h3>
                  <span className="text-2xl">
                    {priceData.currency === 'USD' && '🇺🇸'}
                    {priceData.currency === 'QAR' && '🇶🇦'}
                    {priceData.currency === 'EUR' && '🇪🇺'}
                  </span>
                </div>
                
                <div className="mb-3">
                  <div className="text-2xl font-bold text-gray-900">
                    {formatCurrency(priceData.price, priceData.currency)}
                  </div>
                  <div className="text-sm text-gray-500">{priceData.unit}</div>
                </div>
                
                <div className="flex items-center justify-between">
                  <div className={`flex items-center ${trend.color}`}>
                    <span className="mr-1">{trend.icon}</span>
                    <span className="font-semibold">
                      {priceData.changePercent24h > 0 ? '+' : ''}{priceData.changePercent24h.toFixed(2)}%
                    </span>
                  </div>
                  <div className="text-sm text-gray-600">
                    {priceData.change24h > 0 ? '+' : ''}{formatCurrency(priceData.change24h, priceData.currency)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 text-center">
          <p className="text-xs text-gray-500">
            Prices update every 5 minutes • Last updated: {lastUpdated?.toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
}