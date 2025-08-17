import type { Route } from './+types/products.$productId';
import { redirect } from 'react-router-dom';
import { useLoaderData, Form, useNavigation, Link } from 'react-router-dom';
import { getOptionalUser } from '~/lib/auth.server';
import { db } from '~/lib/db.server';
import { formatCurrency, formatDate, calculateCommission, generateOrderNumber } from '~/lib/utils';
import { createOrderSchema } from '~/lib/validations';

export async function loader({ request, params }: Route.LoaderArgs) {
  const { productId } = params;
  const user = await getOptionalUser(request);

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
              products: {
                where: {
                  status: 'SOLD'
                }
              }
            }
          }
        }
      },
      reviews: {
        include: {
          buyer: {
            select: {
              firstName: true,
              lastName: true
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

  // Get related products from the same seller
  const relatedProducts = await db.product.findMany({
    where: {
      sellerId: product.sellerId,
      id: { not: productId },
      status: 'ACTIVE'
    },
    select: {
      id: true,
      title: true,
      price: true,
      images: true,
      goldType: true,
      purity: true,
      weight: true
    },
    take: 4
  });

  return Response.json({ product, relatedProducts, user });
}

export async function action({ request, params }: Route.ActionArgs) {
  const { productId } = params;
  const formData = await request.formData();
  const intent = formData.get('intent');

  if (!productId) {
    return Response.json({ error: 'Product not found' }, { status: 404 });
  }

  if (intent === 'place_order') {
    // Get user from request
    const userCookie = request.headers.get('Cookie');
    if (!userCookie) {
      return redirect('/auth/login');
    }

    try {
      // Parse and validate user token (simplified for this example)
      const user = await getOptionalUser(request);
      if (!user) {
        return redirect('/auth/login');
      }

      if (user.role !== 'BUYER') {
        return Response.json({ error: 'Only buyers can place orders' }, { status: 403 });
      }

      // Get product details
      const product = await db.product.findUnique({
        where: { id: productId },
        select: {
          id: true,
          title: true,
          price: true,
          status: true,
          sellerId: true
        }
      });

      if (!product) {
        return Response.json({ error: 'Product not found' }, { status: 404 });
      }

      if (product.status !== 'ACTIVE') {
        return Response.json({ error: 'Product is not available for purchase' }, { status: 400 });
      }

      if (product.sellerId === user.id) {
        return Response.json({ error: 'You cannot buy your own product' }, { status: 400 });
      }

      // Calculate amounts
      const subtotalAmount = product.price;
      const commissionAmount = calculateCommission(subtotalAmount);
      const totalAmount = subtotalAmount + commissionAmount;

      // Create order
      const order = await db.order.create({
        data: {
          orderNumber: generateOrderNumber(),
          productId: product.id,
          buyerId: user.id,
          subtotalAmount,
          commissionAmount,
          totalAmount,
          status: 'PENDING'
        }
      });

      // Update product status
      await db.product.update({
        where: { id: productId },
        data: { status: 'PENDING' }
      });

      return redirect(`/dashboard/orders/${order.id}`);
    } catch (error) {
      console.error('Order creation error:', error);
      return Response.json({ error: 'Failed to place order' }, { status: 500 });
    }
  }

  return Response.json({ error: 'Invalid action' }, { status: 400 });
}

export default function ProductDetail() {
  const { product, relatedProducts, user } = useLoaderData<typeof loader>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === 'submitting';

  const getProductImages = () => {
    if (!product.images) return ['/placeholder-gold.jpg'];
    try {
      return JSON.parse(product.images);
    } catch {
      return ['/placeholder-gold.jpg'];
    }
  };

  const images = getProductImages();
  const canPurchase = user && user.role === 'BUYER' && product.status === 'ACTIVE' && product.sellerId !== user.id;
  const isOwner = user && user.id === product.sellerId;

  const calculateTotal = () => {
    const commission = calculateCommission(product.price);
    return product.price + commission;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Product Images */}
        <div>
          <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden mb-4">
            <img
              src={images[0]}
              alt={product.title}
              className="w-full h-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="grid grid-cols-4 gap-2">
              {images.slice(1, 5).map((image, index) => (
                <div key={index} className="aspect-square bg-gray-100 rounded-lg overflow-hidden">
                  <img
                    src={image}
                    alt={`${product.title} ${index + 2}`}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Product Details */}
        <div>
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">{product.title}</h1>
            <div className="flex items-center space-x-4 mb-4">
              <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${
                product.status === 'ACTIVE' ? 'bg-green-100 text-green-800' :
                product.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                product.status === 'SOLD' ? 'bg-red-100 text-red-800' :
                'bg-gray-100 text-gray-800'
              }`}>
                {product.status}
              </span>
              <span className="text-sm text-gray-500">Listed {formatDate(product.createdAt)}</span>
            </div>
            <div className="text-3xl font-bold text-gray-900 mb-4">
              {formatCurrency(product.price)}
            </div>
          </div>

          {/* Product Specifications */}
          <div className="bg-gray-50 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Specifications</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-sm font-medium text-gray-500">Gold Type</span>
                <p className="text-gray-900">{product.goldType}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-500">Purity</span>
                <p className="text-gray-900">{product.purity}%</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-500">Weight</span>
                <p className="text-gray-900">{product.weight}g</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-500">Price per gram</span>
                <p className="text-gray-900">{formatCurrency(product.pricePerGram)}</p>
              </div>
              {product.certification && (
                <div className="col-span-2">
                  <span className="text-sm font-medium text-gray-500">Certification</span>
                  <p className="text-gray-900">{product.certification}</p>
                </div>
              )}
            </div>
          </div>

          {/* Description */}
          {product.description && (
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Description</h3>
              <p className="text-gray-600 whitespace-pre-wrap">{product.description}</p>
            </div>
          )}

          {/* Purchase Section */}
          <div className="border-t pt-6">
            {!user ? (
              <div className="text-center">
                <p className="text-gray-600 mb-4">Please log in to purchase this product</p>
                <Link
                  to="/auth/login"
                  className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Log In
                </Link>
              </div>
            ) : isOwner ? (
              <div className="text-center">
                <p className="text-gray-600 mb-4">This is your product</p>
                <Link
                  to={`/dashboard/products/${product.id}/edit`}
                  className="bg-gray-600 text-white px-6 py-3 rounded-lg hover:bg-gray-700 transition-colors"
                >
                  Edit Product
                </Link>
              </div>
            ) : user.role !== 'BUYER' ? (
              <div className="text-center">
                <p className="text-gray-600">Only buyers can purchase products</p>
              </div>
            ) : product.status !== 'ACTIVE' ? (
              <div className="text-center">
                <p className="text-gray-600">This product is no longer available</p>
              </div>
            ) : (
              <div>
                <div className="bg-blue-50 rounded-lg p-4 mb-4">
                  <h4 className="font-semibold text-gray-900 mb-2">Order Summary</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Product Price</span>
                      <span>{formatCurrency(product.price)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Platform Fee (5%)</span>
                      <span>{formatCurrency(calculateCommission(product.price))}</span>
                    </div>
                    <div className="border-t pt-2 font-semibold">
                      <div className="flex justify-between">
                        <span>Total</span>
                        <span>{formatCurrency(calculateTotal())}</span>
                      </div>
                    </div>
                  </div>
                </div>
                
                <Form method="post">
                  <input type="hidden" name="intent" value="place_order" />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors font-semibold"
                  >
                    {isSubmitting ? 'Placing Order...' : 'Place Order'}
                  </button>
                </Form>
                
                <p className="text-xs text-gray-500 mt-2 text-center">
                  By placing an order, you agree to our terms and conditions
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Seller Information */}
      <div className="mt-12 bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="text-xl font-semibold text-gray-900 mb-4">Seller Information</h3>
        <div className="flex items-start space-x-4">
          <div className="w-16 h-16 bg-gray-300 rounded-full flex items-center justify-center">
            <span className="text-xl font-semibold text-gray-600">
              {product.seller.firstName[0]}{product.seller.lastName[0]}
            </span>
          </div>
          <div className="flex-1">
            <h4 className="text-lg font-medium text-gray-900">
              {product.seller.firstName} {product.seller.lastName}
            </h4>
            <div className="flex items-center space-x-4 mt-2">
              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                product.seller.kycStatus === 'APPROVED' ? 'bg-green-100 text-green-800' :
                product.seller.kycStatus === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                'bg-red-100 text-red-800'
              }`}>
                {product.seller.kycStatus === 'APPROVED' ? 'Verified Seller' : 
                 product.seller.kycStatus === 'PENDING' ? 'Verification Pending' : 
                 'Not Verified'}
              </span>
              <span className="text-sm text-gray-500">
                {product.seller._count.products} completed sales
              </span>
              <span className="text-sm text-gray-500">
                Member since {formatDate(product.seller.createdAt)}
              </span>
            </div>
            {user && user.role === 'BUYER' && (
              <div className="mt-3">
                <Link
                  to={`/messages/new?seller=${product.seller.id}&product=${product.id}`}
                  className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                >
                  Contact Seller
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reviews */}
      {product.reviews.length > 0 && (
        <div className="mt-12">
          <h3 className="text-xl font-semibold text-gray-900 mb-6">Reviews</h3>
          <div className="space-y-6">
            {product.reviews.map((review) => (
              <div key={review.id} className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-medium text-gray-900">
                        {review.buyer.firstName} {review.buyer.lastName}
                      </span>
                      <div className="flex items-center">
                        {[...Array(5)].map((_, i) => (
                          <svg
                            key={i}
                            className={`w-4 h-4 ${
                              i < review.rating ? 'text-yellow-400' : 'text-gray-300'
                            }`}
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                          </svg>
                        ))}
                      </div>
                    </div>
                    <p className="text-gray-600 mt-2">{review.comment}</p>
                  </div>
                  <span className="text-sm text-gray-500">{formatDate(review.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <div className="mt-12">
          <h3 className="text-xl font-semibold text-gray-900 mb-6">More from this seller</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {relatedProducts.map((relatedProduct) => {
              const relatedImages = relatedProduct.images ? JSON.parse(relatedProduct.images) : ['/placeholder-gold.jpg'];
              return (
                <Link
                  key={relatedProduct.id}
                  to={`/products/${relatedProduct.id}`}
                  className="bg-white border border-gray-200 rounded-lg overflow-hidden hover:shadow-md transition-shadow"
                >
                  <img
                    src={relatedImages[0]}
                    alt={relatedProduct.title}
                    className="w-full h-48 object-cover"
                  />
                  <div className="p-4">
                    <h4 className="font-medium text-gray-900 mb-2">{relatedProduct.title}</h4>
                    <p className="text-sm text-gray-600 mb-2">
                      {relatedProduct.goldType} • {relatedProduct.purity}% • {relatedProduct.weight}g
                    </p>
                    <p className="text-lg font-semibold text-gray-900">
                      {formatCurrency(relatedProduct.price)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}