import type { Route } from './+types/products';
import { Link, useLoaderData, useSearchParams } from "react-router-dom";
import { Search, Filter, Star, MapPin } from "lucide-react";
import { prisma } from "~/lib/db.server";
import { formatCurrency, formatWeight, getProductTypeDisplayName } from "~/lib/utils";
import type { Product, User } from "@prisma/client";

type ProductWithSeller = Product & {
  seller: Pick<User, "id" | "firstName" | "lastName" | "avatar"> & {
    address: any;
  };
};

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const search = url.searchParams.get("search") || "";
  const type = url.searchParams.get("type") || "";
  const minPrice = url.searchParams.get("minPrice");
  const maxPrice = url.searchParams.get("maxPrice");
  const city = url.searchParams.get("city") || "";
  const page = parseInt(url.searchParams.get("page") || "1");
  const limit = 12;
  const skip = (page - 1) * limit;

  // Build filter conditions
  const where: any = {
    status: "ACTIVE",
  };

  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ];
  }

  if (type) {
    where.type = type;
  }

  if (minPrice || maxPrice) {
    where.price = {};
    if (minPrice) where.price.gte = parseFloat(minPrice);
    if (maxPrice) where.price.lte = parseFloat(maxPrice);
  }

  if (city) {
    where.seller = {
      address: {
        path: ['city'],
        string_contains: city
      }
    };
  }

  try {
    const [products, totalCount] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          seller: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatar: true,
              address: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);

    const totalPages = Math.ceil(totalCount / limit);

    return Response.json({
      products: products as ProductWithSeller[],
      pagination: {
        currentPage: page,
        totalPages,
        totalCount,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
      filters: {
        search,
        type,
        minPrice,
        maxPrice,
        city,
      },
    });
  } catch (error) {
    console.error('Database connection error:', error);
    
    // Return fallback data when database is unavailable
    return Response.json({
      products: [],
      pagination: {
        currentPage: page,
        totalPages: 0,
        totalCount: 0,
        hasNext: false,
        hasPrev: false,
      },
      filters: {
        search,
        type,
        minPrice,
        maxPrice,
        city,
      },
      error: 'Database connection unavailable. Please try again later.',
    });
  }
}

export default function Products() {
  const data = useLoaderData<typeof loader>();
  const { products, pagination, filters, error } = data;
  const [searchParams, setSearchParams] = useSearchParams();

  const handleFilterChange = (key: string, value: string) => {
    const newParams = new URLSearchParams(searchParams);
    if (value) {
      newParams.set(key, value);
    } else {
      newParams.delete(key);
    }
    newParams.delete("page"); // Reset to first page when filtering
    setSearchParams(newParams);
  };

  const handlePageChange = (page: number) => {
    const newParams = new URLSearchParams(searchParams);
    newParams.set("page", page.toString());
    setSearchParams(newParams);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50">
      {/* Header */}
      <header className="bg-white/95 backdrop-blur-sm shadow-lg border-b border-amber-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <Link to="/" className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-gradient-to-br from-amber-500 to-yellow-600 rounded-lg flex items-center justify-center">
                <span className="text-white text-lg font-bold">🏆</span>
              </div>
              <span className="text-2xl font-bold bg-gradient-to-r from-amber-600 via-yellow-600 to-orange-600 bg-clip-text text-transparent">
                GoldMarket Qatar
              </span>
            </Link>
            <div className="flex items-center space-x-4">
              <Link
                to="/auth/login"
                className="text-amber-700 hover:text-amber-800 px-3 py-2 rounded-md text-sm font-medium transition-colors relative group"
              >
                Login
                <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-gradient-to-r from-amber-500 to-yellow-500 group-hover:w-full transition-all duration-300"></span>
              </Link>
              <Link
                to="/auth/register"
                className="bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500 hover:from-amber-600 hover:via-yellow-600 hover:to-orange-600 text-white px-4 py-2 rounded-md text-sm font-semibold transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl"
              >
                Get Started
              </Link>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Header */}
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-amber-700 via-yellow-700 to-orange-700 bg-clip-text text-transparent mb-4">
            Browse Gold Products
          </h1>
          <p className="text-lg text-amber-700 max-w-2xl mx-auto">
            Discover premium gold products from verified sellers across Qatar
          </p>
          <div className="mt-4 flex justify-center">
            <div className="w-24 h-1 bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 rounded-full"></div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white/80 backdrop-blur-sm rounded-xl shadow-lg border border-amber-200 p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Search */}
            <div className="lg:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Search Products
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <input
                  type="text"
                  placeholder="Search gold products..."
                  className="pl-10 w-full rounded-lg border-amber-300 shadow-sm focus:border-amber-500 focus:ring-amber-500 bg-white/90"
                  defaultValue={filters.search}
                  onChange={(e) => handleFilterChange("search", e.target.value)}
                />
              </div>
            </div>

            {/* Product Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Product Type
              </label>
              <select
                className="w-full rounded-lg border-amber-300 shadow-sm focus:border-amber-500 focus:ring-amber-500 bg-white/90"
                defaultValue={filters.type}
                onChange={(e) => handleFilterChange("type", e.target.value)}
              >
                <option value="">All Types</option>
                <option value="BAR">Gold Bars</option>
                <option value="COIN">Gold Coins</option>
                <option value="JEWELRY">Jewelry</option>
              </select>
            </div>

            {/* Price Range */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Min Price (QAR)
              </label>
              <input
                type="number"
                placeholder="Min price"
                className="w-full rounded-lg border-amber-300 shadow-sm focus:border-amber-500 focus:ring-amber-500 bg-white/90"
                defaultValue={filters.minPrice || ""}
                onChange={(e) => handleFilterChange("minPrice", e.target.value)}
              />
            </div>

            {/* City */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                City
              </label>
              <input
                type="text"
                placeholder="Enter city"
                className="w-full rounded-lg border-amber-300 shadow-sm focus:border-amber-500 focus:ring-amber-500 bg-white/90"
                defaultValue={filters.city}
                onChange={(e) => handleFilterChange("city", e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Results Header */}
        <div className="flex justify-between items-center mb-6">
          <p className="text-gray-600">
            Showing {products.length} of {pagination.totalCount} products
          </p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="relative overflow-hidden bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 border-2 border-amber-200 rounded-xl p-8 mb-8 shadow-lg">
            {/* Golden accent border */}
            <div className="absolute inset-0 bg-gradient-to-r from-amber-400/10 via-yellow-400/10 to-orange-400/10 rounded-xl"></div>
            
            {/* Decorative golden elements */}
            <div className="absolute top-4 right-4 w-16 h-16 bg-gradient-to-br from-amber-300/20 to-yellow-400/20 rounded-full blur-xl"></div>
            <div className="absolute bottom-4 left-4 w-12 h-12 bg-gradient-to-br from-orange-300/20 to-amber-400/20 rounded-full blur-lg"></div>
            
            <div className="relative flex items-start space-x-4">
              <div className="flex-shrink-0">
                <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-yellow-600 rounded-full flex items-center justify-center shadow-lg">
                  <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2 mb-3">
                  <h3 className="text-xl font-bold bg-gradient-to-r from-amber-700 via-yellow-700 to-orange-700 bg-clip-text text-transparent">
                    Connection Temporarily Unavailable
                  </h3>
                  <div className="w-2 h-2 bg-amber-500 rounded-full animate-pulse"></div>
                </div>
                
                <div className="space-y-3">
                  <div className="bg-white/60 backdrop-blur-sm rounded-lg p-4 border border-amber-200/50">
                    <p className="text-amber-800 font-medium mb-2">🔄 Service Status</p>
                    <p className="text-amber-700 text-sm leading-relaxed">
                      Our gold trading platform is experiencing temporary connectivity issues. 
                      We're working to restore full service as quickly as possible.
                    </p>
                  </div>
                  
                  <div className="bg-white/60 backdrop-blur-sm rounded-lg p-4 border border-amber-200/50">
                    <p className="text-amber-800 font-medium mb-2">💡 What you can do</p>
                    <ul className="text-amber-700 text-sm space-y-1">
                      <li>• Check your internet connection</li>
                      <li>• Try refreshing the page in a few moments</li>
                      <li>• Contact support if the issue persists</li>
                    </ul>
                  </div>
                </div>
                
                <div className="flex flex-wrap gap-3 mt-6">
                  <button
                    onClick={() => window.location.reload()}
                    className="group relative overflow-hidden bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500 hover:from-amber-600 hover:via-yellow-600 hover:to-orange-600 text-white px-6 py-3 rounded-lg font-semibold transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl"
                  >
                    <span className="relative z-10 flex items-center space-x-2">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      <span>Retry Connection</span>
                    </span>
                    <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                  </button>
                  
                  <button
                    onClick={() => window.location.href = '/'}
                    className="bg-white/80 hover:bg-white text-amber-700 hover:text-amber-800 px-6 py-3 rounded-lg font-medium transition-all duration-300 border border-amber-300 hover:border-amber-400 shadow-md hover:shadow-lg"
                  >
                    Return to Home
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Products Grid */}
        {!error && products.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
            {products.map((product) => (
              <div key={product.id} className="bg-white/90 backdrop-blur-sm rounded-xl shadow-lg border border-amber-200 hover:shadow-xl hover:border-amber-300 transition-all duration-300 transform hover:-translate-y-1">
                {/* Product Image */}
                <div className="aspect-square bg-gradient-to-br from-amber-50 to-yellow-50 rounded-t-xl overflow-hidden relative">
                  {product.images && product.images.length > 0 ? (
                    <img
                      src={product.images[0]}
                      alt={product.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-400">
                      <span className="text-4xl">🏆</span>
                    </div>
                  )}
                </div>

                {/* Product Info */}
                <div className="p-4">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-semibold text-gray-900 truncate">{product.title}</h3>
                    <span className="text-xs bg-gradient-to-r from-amber-100 to-yellow-100 text-amber-800 px-3 py-1 rounded-full font-medium shadow-sm">
                      {getProductTypeDisplayName(product.type)}
                    </span>
                  </div>

                  <p className="text-gray-600 text-sm mb-3 line-clamp-2">{product.description}</p>

                  {/* Product Details */}
                  <div className="space-y-1 mb-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Purity:</span>
                      <span className="font-medium">{product.purity}%</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Weight:</span>
                      <span className="font-medium">{formatWeight(product.weight)}</span>
                    </div>
                  </div>

                  {/* Price */}
                  <div className="mb-3">
                    <span className="text-2xl font-bold bg-gradient-to-r from-amber-600 via-yellow-600 to-orange-600 bg-clip-text text-transparent">
                      {formatCurrency(product.price)}
                    </span>
                    {product.negotiable && (
                      <span className="text-sm text-gray-500 ml-2">(Negotiable)</span>
                    )}
                  </div>

                  {/* Seller Info */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <div className="w-6 h-6 bg-gradient-to-br from-amber-100 to-yellow-100 rounded-full flex items-center justify-center border border-amber-200">
                        <span className="text-xs font-bold text-amber-700">
                          {product.seller.firstName.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{product.seller.firstName} {product.seller.lastName}</p>
                        <div className="flex items-center text-xs text-gray-500">
                          <MapPin className="h-3 w-3 mr-1" />
                          {(product.seller.address as any)?.city || 'Location not specified'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Action Button */}
                  <Link
                    to={`/products/${product.id}`}
                    className="mt-4 w-full bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500 hover:from-amber-600 hover:via-yellow-600 hover:to-orange-600 text-white py-2 px-4 rounded-lg text-sm font-semibold text-center block transition-all duration-300 transform hover:scale-105 shadow-md hover:shadow-lg"
                  >
                    View Details
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : !error ? (
          <div className="text-center py-12">
            <div className="text-gray-400 text-6xl mb-4">🔍</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No products found</h3>
            <p className="text-gray-600 mb-6">Try adjusting your search criteria or browse all products.</p>
            <button
              onClick={() => {
                setSearchParams({});
              }}
              className="bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500 hover:from-amber-600 hover:via-yellow-600 hover:to-orange-600 text-white px-6 py-3 rounded-lg font-semibold transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-xl"
            >
              Clear Filters
            </button>
          </div>
        ) : null}

        {/* Pagination */}
        {!error && pagination.totalPages > 1 && (
          <div className="flex justify-center items-center space-x-2">
            <button
              onClick={() => handlePageChange(pagination.currentPage - 1)}
              disabled={!pagination.hasPrev}
              className="px-4 py-2 rounded-lg border border-amber-300 bg-white/90 text-sm font-medium text-amber-700 hover:bg-amber-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Previous
            </button>
            
            {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                onClick={() => handlePageChange(page)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
                  page === pagination.currentPage
                    ? "bg-gradient-to-r from-amber-500 via-yellow-500 to-orange-500 text-white shadow-lg"
                    : "border border-amber-300 bg-white/90 text-amber-700 hover:bg-amber-50"
                }`}
              >
                {page}
              </button>
            ))}
            
            <button
              onClick={() => handlePageChange(pagination.currentPage + 1)}
              disabled={!pagination.hasNext}
              className="px-4 py-2 rounded-lg border border-amber-300 bg-white/90 text-sm font-medium text-amber-700 hover:bg-amber-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}