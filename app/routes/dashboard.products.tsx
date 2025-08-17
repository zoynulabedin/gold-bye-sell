import type { Route } from './+types/dashboard.products';
import { useLoaderData, Link } from "react-router-dom";
import { Plus, Edit, Eye, Trash2, Package } from "lucide-react";
import { requireAuth } from "~/lib/auth.server";
import { db } from "~/lib/db.server";
import { formatCurrency, formatWeight, formatRelativeTime, getProductTypeDisplayName, getStatusColor } from "~/lib/utils";
import { Navigation } from "~/components/Navigation";
import type { Product } from "@prisma/client";

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireAuth(request);
  
  const url = new URL(request.url);
  const page = parseInt(url.searchParams.get("page") || "1");
  const limit = 10;
  const skip = (page - 1) * limit;

  // Build where clause based on user role
  const where = user.role === "ADMIN" ? {} : { sellerId: user.id };

  const [products, totalCount] = await Promise.all([
    db.product.findMany({
      where,
      include: {
        seller: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        _count: {
          select: {
            orders: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    db.product.count({ where }),
  ]);

  const totalPages = Math.ceil(totalCount / limit);

  return Response.json({
    user,
    products,
    pagination: {
      currentPage: page,
      totalPages,
      totalCount,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  });
}

export default function Products() {
  const { user, products, pagination } = useLoaderData<typeof loader>();

  const getStatusBadge = (status: string) => {
    const colors = getStatusColor(status);
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${colors}`}>
        {status.toLowerCase().replace('_', ' ')}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation user={user} />

      <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                {user.role === "ADMIN" ? "All Products" : "My Products"}
              </h1>
              <p className="mt-2 text-gray-600">
                {user.role === "ADMIN" 
                  ? "Manage all products in the marketplace"
                  : "Manage your gold product listings"
                }
              </p>
            </div>
            {(user.role === "SELLER" || user.role === "ADMIN") && (
              <Link
                to="/dashboard/products/new"
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-yellow-600 hover:bg-yellow-700"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Product
              </Link>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <Package className="h-6 w-6 text-gray-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">Total Products</dt>
                    <dd className="text-lg font-medium text-gray-900">{pagination.totalCount}</dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="h-6 w-6 bg-green-100 rounded-full flex items-center justify-center">
                    <div className="h-3 w-3 bg-green-500 rounded-full"></div>
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">Active</dt>
                    <dd className="text-lg font-medium text-gray-900">
                      {products.filter(p => p.status === "ACTIVE").length}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="h-6 w-6 bg-yellow-100 rounded-full flex items-center justify-center">
                    <div className="h-3 w-3 bg-yellow-500 rounded-full"></div>
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">Pending</dt>
                    <dd className="text-lg font-medium text-gray-900">
                      {products.filter(p => p.status === "PENDING").length}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="h-6 w-6 bg-red-100 rounded-full flex items-center justify-center">
                    <div className="h-3 w-3 bg-red-500 rounded-full"></div>
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">Sold</dt>
                    <dd className="text-lg font-medium text-gray-900">
                      {products.filter(p => p.status === "SOLD").length}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Products Table */}
        {products.length > 0 ? (
          <div className="bg-white shadow overflow-hidden sm:rounded-md">
            <div className="px-4 py-5 sm:px-6 border-b border-gray-200">
              <h3 className="text-lg leading-6 font-medium text-gray-900">
                Product Listings
              </h3>
              <p className="mt-1 max-w-2xl text-sm text-gray-500">
                Showing {products.length} of {pagination.totalCount} products
              </p>
            </div>
            <ul className="divide-y divide-gray-200">
              {products.map((product) => (
                <li key={product.id}>
                  <div className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        {/* Product Image */}
                        <div className="flex-shrink-0 h-16 w-16">
                          {product.images && product.images.length > 0 ? (
                            <img
                              className="h-16 w-16 rounded-lg object-cover"
                              src={product.images[0]}
                              alt={product.title}
                            />
                          ) : (
                            <div className="h-16 w-16 rounded-lg bg-gray-100 flex items-center justify-center">
                              <Package className="h-8 w-8 text-gray-400" />
                            </div>
                          )}
                        </div>
                        
                        {/* Product Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-2">
                            <p className="text-sm font-medium text-gray-900 truncate">
                              {product.title}
                            </p>
                            {getStatusBadge(product.status)}
                          </div>
                          <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                            <span>{getProductTypeDisplayName(product.type)}</span>
                            <span>•</span>
                            <span>{product.purity}% purity</span>
                            <span>•</span>
                            <span>{formatWeight(product.weight)}</span>
                            {user.role === "ADMIN" && (
                              <>
                                <span>•</span>
                                <span>by {product.seller.firstName} {product.seller.lastName}</span>
                              </>
                            )}
                          </div>
                          <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                            <span>Created {formatRelativeTime(product.createdAt)}</span>
                            <span>•</span>
                            <span>{product._count.orders} orders</span>
                          </div>
                        </div>
                      </div>
                      
                      {/* Price and Actions */}
                      <div className="flex items-center space-x-4">
                        <div className="text-right">
                          <p className="text-lg font-semibold text-gray-900">
                            {formatCurrency(product.price)}
                          </p>
                          {product.negotiable && (
                            <p className="text-xs text-gray-500">Negotiable</p>
                          )}
                        </div>
                        
                        {/* Actions */}
                        <div className="flex items-center space-x-2">
                          <Link
                            to={`/products/${product.id}`}
                            className="p-2 text-gray-400 hover:text-gray-600"
                            title="View Product"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          
                          {(user.role === "ADMIN" || product.sellerId === user.id) && (
                            <>
                              <Link
                                to={`/dashboard/products/${product.id}/edit`}
                                className="p-2 text-gray-400 hover:text-gray-600"
                                title="Edit Product"
                              >
                                <Edit className="h-4 w-4" />
                              </Link>
                              
                              <button
                                className="p-2 text-red-400 hover:text-red-600"
                                title="Delete Product"
                                onClick={() => {
                                  if (confirm("Are you sure you want to delete this product?")) {
                                    // Handle delete - would need to implement delete action
                                    console.log("Delete product:", product.id);
                                  }
                                }}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="text-center py-12">
            <Package className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No products</h3>
            <p className="mt-1 text-sm text-gray-500">
              {user.role === "SELLER" 
                ? "Get started by creating your first product listing."
                : "No products have been created yet."
              }
            </p>
            {(user.role === "SELLER" || user.role === "ADMIN") && (
              <div className="mt-6">
                <Link
                  to="/dashboard/products/new"
                  className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-yellow-600 hover:bg-yellow-700"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Product
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6 mt-6 rounded-lg shadow">
            <div className="flex-1 flex justify-between sm:hidden">
              {pagination.hasPrev && (
                <Link
                  to={`?page=${pagination.currentPage - 1}`}
                  className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
                >
                  Previous
                </Link>
              )}
              {pagination.hasNext && (
                <Link
                  to={`?page=${pagination.currentPage + 1}`}
                  className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
                >
                  Next
                </Link>
              )}
            </div>
            <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-gray-700">
                  Showing{" "}
                  <span className="font-medium">
                    {(pagination.currentPage - 1) * 10 + 1}
                  </span>{" "}
                  to{" "}
                  <span className="font-medium">
                    {Math.min(pagination.currentPage * 10, pagination.totalCount)}
                  </span>{" "}
                  of{" "}
                  <span className="font-medium">{pagination.totalCount}</span>{" "}
                  results
                </p>
              </div>
              <div>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                  {pagination.hasPrev && (
                    <Link
                      to={`?page=${pagination.currentPage - 1}`}
                      className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50"
                    >
                      Previous
                    </Link>
                  )}
                  
                  {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                    .filter(page => {
                      const current = pagination.currentPage;
                      return page === 1 || page === pagination.totalPages || 
                             (page >= current - 1 && page <= current + 1);
                    })
                    .map((page, index, array) => {
                      const showEllipsis = index > 0 && array[index - 1] !== page - 1;
                      return (
                        <div key={page}>
                          {showEllipsis && (
                            <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                              ...
                            </span>
                          )}
                          <Link
                            to={`?page=${page}`}
                            className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                              page === pagination.currentPage
                                ? "z-10 bg-yellow-50 border-yellow-500 text-yellow-600"
                                : "bg-white border-gray-300 text-gray-500 hover:bg-gray-50"
                            }`}
                          >
                            {page}
                          </Link>
                        </div>
                      );
                    })}
                  
                  {pagination.hasNext && (
                    <Link
                      to={`?page=${pagination.currentPage + 1}`}
                      className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50"
                    >
                      Next
                    </Link>
                  )}
                </nav>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}