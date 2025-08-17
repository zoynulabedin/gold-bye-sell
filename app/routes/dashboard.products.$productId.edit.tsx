import type { Route } from './+types/dashboard.products.$productId.edit';
import { redirect } from 'react-router-dom';
import { useLoaderData, Form, useActionData, useNavigation } from 'react-router-dom';
import { requireAuth } from '~/lib/auth.server';
import { db } from '~/lib/db.server';
import { productUpdateSchema } from '~/lib/validations';
import { getErrorMessage } from '~/lib/utils';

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
          lastName: true
        }
      }
    }
  });

  if (!product) {
    throw new Response('Product not found', { status: 404 });
  }

  // Check if user can edit this product
  const canEdit = user.role === 'ADMIN' || 
                 (user.role === 'SELLER' && user.id === product.sellerId);

  if (!canEdit) {
    throw new Response('Unauthorized', { status: 403 });
  }

  return Response.json({ product, user });
}

export async function action({ request, params }: Route.ActionArgs) {
  const user = await requireAuth(request);
  const { productId } = params;
  const formData = await request.formData();
  const intent = formData.get('intent');

  if (!productId) {
    return Response.json({ error: 'Product not found' }, { status: 404 });
  }

  const product = await db.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      sellerId: true,
      status: true
    }
  });

  if (!product) {
    return Response.json({ error: 'Product not found' }, { status: 404 });
  }

  // Check permissions
  const canEdit = user.role === 'ADMIN' || 
                 (user.role === 'SELLER' && user.id === product.sellerId);

  if (!canEdit) {
    return Response.json({ error: 'Unauthorized' }, { status: 403 });
  }

  try {
    if (intent === 'update') {
      // Validate form data
      const result = productUpdateSchema.safeParse({
        title: formData.get('title'),
        description: formData.get('description'),
        goldType: formData.get('goldType'),
        purity: Number(formData.get('purity')),
        weight: Number(formData.get('weight')),
        pricePerGram: Number(formData.get('pricePerGram')),
        images: formData.get('images'),
        certification: formData.get('certification'),
        city: formData.get('city')
      });

      if (!result.success) {
        return Response.json({ 
          error: 'Validation failed', 
          fieldErrors: result.error.flatten().fieldErrors 
        }, { status: 400 });
      }

      const data = result.data;
      const price = data.weight * data.pricePerGram;

      // Update product
      await db.product.update({
        where: { id: productId },
        data: {
          title: data.title,
          description: data.description,
          goldType: data.goldType,
          purity: data.purity,
          weight: data.weight,
          pricePerGram: data.pricePerGram,
          price: price,
          images: data.images,
          certification: data.certification,
          city: data.city
        }
      });

      return redirect(`/dashboard/products/${productId}`);
    } else if (intent === 'delete') {
      // Only allow deletion if product is not in an order
      const hasOrders = await db.order.findFirst({
        where: { productId: productId }
      });

      if (hasOrders) {
        return Response.json({ error: 'Cannot delete product with existing orders' }, { status: 400 });
      }

      await db.product.delete({
        where: { id: productId }
      });

      return redirect('/dashboard/products');
    } else if (intent === 'toggle_status') {
      // Toggle between ACTIVE and INACTIVE
      const newStatus = product.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      
      await db.product.update({
        where: { id: productId },
        data: { status: newStatus }
      });

      return Response.json({ success: `Product ${newStatus.toLowerCase()} successfully` });
    }

    return Response.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Product update error:', error);
    return Response.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}

export default function EditProduct() {
  const { product, user } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === 'submitting';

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

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Edit Product</h1>
        <p className="mt-2 text-gray-600">Update your gold product listing</p>
      </div>

      {actionData?.error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{actionData.error}</p>
        </div>
      )}

      {actionData?.success && (
        <div className="mb-6 bg-green-50 border border-green-200 rounded-lg p-4">
          <p className="text-green-800">{actionData.success}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Form */}
        <div className="lg:col-span-2">
          <Form method="post" className="bg-white border border-gray-200 rounded-lg p-6">
            <input type="hidden" name="intent" value="update" />
            
            <div className="space-y-6">
              {/* Title */}
              <div>
                <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
                  Product Title *
                </label>
                <input
                  type="text"
                  id="title"
                  name="title"
                  defaultValue={product.title}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
                {actionData?.fieldErrors?.title && (
                  <p className="mt-1 text-sm text-red-600">{actionData.fieldErrors.title[0]}</p>
                )}
              </div>

              {/* Description */}
              <div>
                <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                  Description
                </label>
                <textarea
                  id="description"
                  name="description"
                  rows={4}
                  defaultValue={product.description || ''}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Describe your gold product..."
                />
                {actionData?.fieldErrors?.description && (
                  <p className="mt-1 text-sm text-red-600">{actionData.fieldErrors.description[0]}</p>
                )}
              </div>

              {/* Gold Type and Purity */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="goldType" className="block text-sm font-medium text-gray-700 mb-2">
                    Gold Type *
                  </label>
                  <select
                    id="goldType"
                    name="goldType"
                    defaultValue={product.goldType}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  >
                    <option value="">Select gold type</option>
                    <option value="JEWELRY">Jewelry</option>
                    <option value="COINS">Coins</option>
                    <option value="BARS">Bars</option>
                    <option value="SCRAP">Scrap Gold</option>
                  </select>
                  {actionData?.fieldErrors?.goldType && (
                    <p className="mt-1 text-sm text-red-600">{actionData.fieldErrors.goldType[0]}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="purity" className="block text-sm font-medium text-gray-700 mb-2">
                    Purity (%) *
                  </label>
                  <input
                    type="number"
                    id="purity"
                    name="purity"
                    min="1"
                    max="99.99"
                    step="0.01"
                    defaultValue={product.purity}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                  {actionData?.fieldErrors?.purity && (
                    <p className="mt-1 text-sm text-red-600">{actionData.fieldErrors.purity[0]}</p>
                  )}
                </div>
              </div>

              {/* Weight and Price */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="weight" className="block text-sm font-medium text-gray-700 mb-2">
                    Weight (grams) *
                  </label>
                  <input
                    type="number"
                    id="weight"
                    name="weight"
                    min="0.01"
                    step="0.01"
                    defaultValue={product.weight}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                  {actionData?.fieldErrors?.weight && (
                    <p className="mt-1 text-sm text-red-600">{actionData.fieldErrors.weight[0]}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="pricePerGram" className="block text-sm font-medium text-gray-700 mb-2">
                    Price per Gram (QAR) *
                  </label>
                  <input
                    type="number"
                    id="pricePerGram"
                    name="pricePerGram"
                    min="0.01"
                    step="0.01"
                    defaultValue={product.pricePerGram}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                  {actionData?.fieldErrors?.pricePerGram && (
                    <p className="mt-1 text-sm text-red-600">{actionData.fieldErrors.pricePerGram[0]}</p>
                  )}
                </div>
              </div>

              {/* Images */}
              <div>
                <label htmlFor="images" className="block text-sm font-medium text-gray-700 mb-2">
                  Product Images (URLs)
                </label>
                <textarea
                  id="images"
                  name="images"
                  rows={3}
                  defaultValue={images.join('\n')}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter image URLs, one per line"
                />
                <p className="mt-1 text-sm text-gray-500">
                  Enter one image URL per line. First image will be the main product image.
                </p>
                {actionData?.fieldErrors?.images && (
                  <p className="mt-1 text-sm text-red-600">{actionData.fieldErrors.images[0]}</p>
                )}
              </div>

              {/* Certification and City */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="certification" className="block text-sm font-medium text-gray-700 mb-2">
                    Certification
                  </label>
                  <input
                    type="text"
                    id="certification"
                    name="certification"
                    defaultValue={product.certification || ''}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="e.g., GIA, LBMA"
                  />
                  {actionData?.fieldErrors?.certification && (
                    <p className="mt-1 text-sm text-red-600">{actionData.fieldErrors.certification[0]}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-2">
                    City *
                  </label>
                  <select
                    id="city"
                    name="city"
                    defaultValue={product.city}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  >
                    <option value="">Select city</option>
                    <option value="Doha">Doha</option>
                    <option value="Al Rayyan">Al Rayyan</option>
                    <option value="Umm Salal">Umm Salal</option>
                    <option value="Al Wakrah">Al Wakrah</option>
                    <option value="Al Khor">Al Khor</option>
                    <option value="Al Daayen">Al Daayen</option>
                    <option value="Madinat ash Shamal">Madinat ash Shamal</option>
                    <option value="Al Shahaniya">Al Shahaniya</option>
                  </select>
                  {actionData?.fieldErrors?.city && (
                    <p className="mt-1 text-sm text-red-600">{actionData.fieldErrors.city[0]}</p>
                  )}
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex space-x-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  {isSubmitting ? 'Updating...' : 'Update Product'}
                </button>
                
                <a
                  href={`/dashboard/products/${product.id}`}
                  className="bg-gray-100 text-gray-700 px-6 py-2 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </a>
              </div>
            </div>
          </Form>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Product Status */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Product Status</h3>
            <div className="space-y-4">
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
              
              {(product.status === 'ACTIVE' || product.status === 'INACTIVE') && (
                <Form method="post">
                  <input type="hidden" name="intent" value="toggle_status" />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`w-full px-4 py-2 rounded-lg font-medium transition-colors ${
                      product.status === 'ACTIVE'
                        ? 'bg-gray-600 text-white hover:bg-gray-700'
                        : 'bg-green-600 text-white hover:bg-green-700'
                    } disabled:opacity-50`}
                  >
                    {product.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                  </button>
                </Form>
              )}
            </div>
          </div>

          {/* Danger Zone */}
          <div className="bg-white border border-red-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-red-900 mb-4">Danger Zone</h3>
            <p className="text-sm text-gray-600 mb-4">
              Once you delete a product, there is no going back. Please be certain.
            </p>
            <Form method="post">
              <input type="hidden" name="intent" value="delete" />
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
                onClick={(e) => {
                  if (!confirm('Are you sure you want to delete this product? This action cannot be undone.')) {
                    e.preventDefault();
                  }
                }}
              >
                Delete Product
              </button>
            </Form>
          </div>

          {/* Current Images Preview */}
          {images.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Current Images</h3>
              <div className="grid grid-cols-2 gap-2">
                {images.slice(0, 4).map((image, index) => (
                  <img
                    key={index}
                    src={image}
                    alt={`Product ${index + 1}`}
                    className="w-full h-20 object-cover rounded-lg"
                  />
                ))}
              </div>
              {images.length > 4 && (
                <p className="text-sm text-gray-500 mt-2">
                  +{images.length - 4} more images
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}