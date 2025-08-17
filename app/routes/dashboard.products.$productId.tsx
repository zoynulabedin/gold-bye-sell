import type { Route } from './+types/dashboard.products.$productId';
import { useLoaderData, Link } from 'react-router-dom';
import { requireAuth } from '~/lib/auth.server';
import { db } from '~/lib/db.server';
import { formatCurrency, formatDate } from '~/lib/utils';

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireAuth(request);
  const { productId } = params;

  if (!productId) {
    throw new Response('Product not found', { status: 404 });
  }

  const product = await db.product.findUnique({
    where: { id: productId },
    include: {
      seller: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          kycStatus: true,
          createdAt: true,
          _count: {
            select: {
              products: true,
              soldProducts: true
            }
          }
        }
      },
      orders: {
        include: {
          buyer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      }
    }
  });

  if (!product) {
    throw new Response('Product not found', { status: 404 });
  }

  // Check if user can view this product
  const canView = user.role === 'ADMIN' || 
                 (user.role === 'SELLER' && user.id === product.sellerId) ||
                 user.role === 'BUYER';

  if (!canView) {
    throw new Response('Unauthorized', { status: 403 });
  }

  // Check if user can edit this product
  const canEdit = user.role === 'ADMIN' || 
                 (user.role === 'SELLER' && user.id === product.sellerId);

  return Response.json({ product, user, canEdit });
}

export default function ProductDetail() {
  const { product, user, canEdit } = useLoaderData<typeof loader>();

  // Parse images for display
  const getImages = () => {
    if (!product.images) return [];
    try {
      return JSON.parse(product.images);
    } catch {
      return [];
    }
  };

  const images = getImages();
  const mainImage = images[0] || '/placeholder-gold.jpg';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <Link
              to="/dashboard/products"
              className="text-blue-600 hover:text-blue-700 mb-2 inline-flex items-center"
            >
              ← Back to Products
            </Link>
            <h1 className="text-3xl font-bold text-gray-900">{product.title}</h1>
            <p className="mt-2 text-gray-600">Product Details</p>
          </div>
          
          {canEdit && (
            <div className="flex space-x-3">
              <Link
                to={`/dashboard/products/${product.id}/edit`}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Edit Product
              </Link>
              <Link
                to={`/products/${product.id}`}
                className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors"
              >
                View Public Page
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-8">
          {/* Product Images */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Product Images</h2>
            {images.length > 0 ? (
              <div className="space-y-4">
                <div className="aspect-w-16 aspect-h-9">
                  <img
                    src={mainImage}
                    alt={product.title}
                    className="w-full h-64 object-cover rounded-lg"
                  />
                </div>
                {images.length > 1 && (
                  <div className="grid grid-cols-4 gap-2">
                    {images.slice(1, 5).map((image, index) => (
                      <img
                        key={index}
                        src={image}
                        alt={`${product.title} ${index + 2}`}
                        className="w-full h-16 object-cover rounded-lg"
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-gray-100 rounded-lg h-64 flex items-center justify-center">
                <p className="text-gray-500">No images available</p>
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Product Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Gold Type</h3>
                <p className="text-lg text-gray-900">{product.goldType}</p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Purity</h3>
                <p className="text-lg text-gray-900">{product.purity}%</p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Weight</h3>
                <p className="text-lg text-gray-900">{product.weight}g</p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Price per Gram</h3>
                <p className="text-lg text-gray-900">{formatCurrency(product.pricePerGram)}</p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Total Price</h3>
                <p className="text-2xl font-bold text-gray-900">{formatCurrency(product.price)}</p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">City</h3>
                <p className="text-lg text-gray-900">{product.city}</p>
              </div>
              {product.certification && (
                <div className="md:col-span-2">
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Certification</h3>
                  <p className="text-lg text-gray-900">{product.certification}</p>
                </div>
              )}
            </div>
            
            {product.description && (
              <div className="mt-6">
                <h3 className="text-sm font-medium text-gray-500 mb-2">Description</h3>
                <p className="text-gray-900 whitespace-pre-wrap">{product.description}</p>
              </div>
            )}
          </div>

          {/* Order History */}
          {product.orders.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Order History</h2>
              <div className="space-y-4">
                {product.orders.map((order) => (
                  <div key={order.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="font-medium text-gray-900">
                          Order #{order.id.slice(-8)}
                        </p>
                        <p className="text-sm text-gray-600">
                          {order.buyer.firstName} {order.buyer.lastName}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${
                          order.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                          order.status === 'CONFIRMED' ? 'bg-blue-100 text-blue-800' :
                          order.status === 'COMPLETED' ? 'bg-green-100 text-green-800' :
                          order.status === 'CANCELLED' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {order.status}
                        </span>
                        <p className="text-sm text-gray-600 mt-1">
                          {formatDate(order.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <p className="text-lg font-semibold text-gray-900">
                        {formatCurrency(order.totalAmount)}
                      </p>
                      <Link
                        to={`/dashboard/orders/${order.id}`}
                        className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                      >
                        View Details →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Status */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Status</h3>
            <div className="space-y-3">
              <div>
                <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${
                  product.status === 'ACTIVE' ? 'bg-green-100 text-green-800' :
                  product.status === 'INACTIVE' ? 'bg-gray-100 text-gray-800' :
                  product.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                  product.status === 'SOLD' ? 'bg-red-100 text-red-800' :
                  'bg-gray-100 text-gray-800'
                }`}>
                  {product.status}
                </span>
              </div>
              <div className="text-sm text-gray-600">
                <p>Created: {formatDate(product.createdAt)}</p>
                <p>Updated: {formatDate(product.updatedAt)}</p>
              </div>
            </div>
          </div>

          {/* Seller Information */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Seller Information</h3>
            <div className="space-y-3">
              <div>
                <p className="font-medium text-gray-900">
                  {product.seller.firstName} {product.seller.lastName}
                </p>
                <p className="text-sm text-gray-600">{product.seller.email}</p>
                {product.seller.phone && (
                  <p className="text-sm text-gray-600">{product.seller.phone}</p>
                )}
              </div>
              
              <div>
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                  product.seller.kycStatus === 'APPROVED' ? 'bg-green-100 text-green-800' :
                  product.seller.kycStatus === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                  product.seller.kycStatus === 'REJECTED' ? 'bg-red-100 text-red-800' :
                  'bg-gray-100 text-gray-800'
                }`}>
                  KYC: {product.seller.kycStatus || 'NOT_SUBMITTED'}
                </span>
              </div>
              
              <div className="text-sm text-gray-600">
                <p>Total Products: {product.seller._count.products}</p>
                <p>Products Sold: {product.seller._count.soldProducts}</p>
                <p>Member since: {formatDate(product.seller.createdAt)}</p>
              </div>
              
              {user.role === 'ADMIN' && (
                <Link
                  to={`/dashboard/admin/users/${product.seller.id}`}
                  className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                >
                  View Seller Profile →
                </Link>
              )}
            </div>
          </div>

          {/* Statistics */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Statistics</h3>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Total Orders:</span>
                <span className="text-sm font-medium text-gray-900">{product.orders.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Completed Orders:</span>
                <span className="text-sm font-medium text-gray-900">
                  {product.orders.filter(order => order.status === 'COMPLETED').length}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Pending Orders:</span>
                <span className="text-sm font-medium text-gray-900">
                  {product.orders.filter(order => order.status === 'PENDING').length}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Total Revenue:</span>
                <span className="text-sm font-medium text-gray-900">
                  {formatCurrency(
                    product.orders
                      .filter(order => order.status === 'COMPLETED')
                      .reduce((sum, order) => sum + order.totalAmount, 0)
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}