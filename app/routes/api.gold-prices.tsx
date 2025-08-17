import type { Route } from './+types/api.gold-prices';
import { getLiveGoldPrices, convertOunceToGram } from '~/lib/goldPrices.server';

export async function loader({ request }: Route.LoaderArgs) {
  try {
    const url = new URL(request.url);
    const unit = url.searchParams.get('unit') || 'ounce'; // 'ounce' or 'gram'
    
    const prices = await getLiveGoldPrices();
    
    // Convert to grams if requested
    if (unit === 'gram') {
      const convertedPrices = {
        usd: {
          ...prices.usd,
          price: convertOunceToGram(prices.usd.price),
          unit: 'per gram',
          change24h: convertOunceToGram(prices.usd.change24h)
        },
        qar: {
          ...prices.qar,
          price: convertOunceToGram(prices.qar.price),
          unit: 'per gram',
          change24h: convertOunceToGram(prices.qar.change24h)
        },
        eur: {
          ...prices.eur,
          price: convertOunceToGram(prices.eur.price),
          unit: 'per gram',
          change24h: convertOunceToGram(prices.eur.change24h)
        }
      };
      
      return Response.json({ success: true, prices: convertedPrices });
    }
    
    return Response.json({ success: true, prices });
  } catch (error) {
    console.error('Error fetching gold prices:', error);
    return Response.json(
      { success: false, error: 'Failed to fetch gold prices' },
      { status: 500 }
    );
  }
}