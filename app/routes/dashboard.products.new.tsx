import type { Route } from './+types/dashboard.products.new';
import { redirect } from "react-router-dom";
import { Form, useActionData, useLoaderData } from "react-router-dom";
import { Upload, X, Plus } from "lucide-react";
import { requireAuth } from "~/lib/auth.server";
import { db } from "~/lib/db.server";
import { productCreateSchema } from "~/lib/validations";
import { Navigation } from "~/components/Navigation";
import { useState } from "react";

export async function loader({ request }: Route.LoaderArgs) {
  try {
    const user = await requireAuth(request);
    
    if (!user) {
      throw redirect("/auth/login");
    }
    
    // Only sellers and admins can create products
    if (user.role !== "SELLER" && user.role !== "ADMIN") {
      throw new Response("Unauthorized", { status: 403 });
    }

    // Check if seller is KYC verified
    if (user.role === "SELLER") {
      const seller = await db.user.findUnique({
        where: { id: user.id },
        select: { kycStatus: true },
      });

      if (seller?.kycStatus !== "APPROVED") {
        throw redirect("/dashboard/profile?error=kyc-required");
      }
    }

    return Response.json({ user });
  } catch (error) {
    // If requireAuth throws a Response (authentication failed), redirect to login
    if (error instanceof Response) {
      if (error.status === 401) {
        throw redirect("/auth/login");
      }
      throw error;
    }
    
    throw new Response("Internal server error", { status: 500 });
  }
}

export async function action({ request }: Route.ActionArgs) {
  const user = await requireAuth(request);
  
  if (user.role !== "SELLER" && user.role !== "ADMIN") {
    throw new Response("Unauthorized", { status: 403 });
  }

  const formData = await request.formData();
  
  const data = {
    title: formData.get("title") as string,
    description: formData.get("description") as string,
    goldType: formData.get("goldType") as string,
    purity: parseFloat(formData.get("purity") as string),
    weight: parseFloat(formData.get("weight") as string),
    pricePerGram: parseFloat(formData.get("pricePerGram") as string),
    city: formData.get("city") as string,
    certification: formData.get("certification") as string,
    images: formData.get("images") as string,
  };

  const result = productCreateSchema.safeParse(data);
  if (!result.success) {
    return Response.json(
      { error: "Invalid form data", fieldErrors: result.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    // Map goldType to database type enum
    const typeMapping: Record<string, string> = {
      'JEWELRY': 'JEWELRY',
      'COINS': 'COIN',
      'BARS': 'BAR',
      'SCRAP': 'BULLION' // Map SCRAP to BULLION as closest match
    };

    const product = await db.product.create({
      data: {
        title: result.data.title,
        description: result.data.description || '',
        type: typeMapping[result.data.goldType] || 'BULLION',
        purity: result.data.purity,
        weight: result.data.weight,
        price: result.data.pricePerGram * result.data.weight,
        location: result.data.city,
        certification: result.data.certification,
        images: result.data.images ? JSON.parse(result.data.images) : [],
        isNegotiable: formData.get('negotiable') === 'on',
        sellerId: user.id,
        status: 'ACTIVE',
      },
    });

    return redirect(`/dashboard/products/${product.id}`);
  } catch (error) {
    console.error("Error creating product:", error);
    return Response.json({ error: "Failed to create product" }, { status: 500 });
  }
}

export default function NewProduct() {
  const { user } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const [images, setImages] = useState<string[]>([]);

  const addImageUrl = () => {
    setImages([...images, ""]);
  };

  const updateImageUrl = (index: number, url: string) => {
    const newImages = [...images];
    newImages[index] = url;
    setImages(newImages);
  };

  const removeImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gold-50 to-gold-100">
      <Navigation user={user} />

      <div className="max-w-5xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <div className="mb-8 text-center">
          <div className="flex items-center justify-center mb-4">
            <div className="golden-shimmer p-3 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 mr-4">
              <Plus className="h-8 w-8 text-white" />
            </div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-gold-600 to-gold-800 bg-clip-text text-transparent">
              Add New Product
            </h1>
          </div>
          <p className="text-lg text-neutral-600 max-w-2xl mx-auto">
            Create a premium gold product listing for the Qatar marketplace
          </p>
        </div>

        {/* Error Messages */}
        {actionData?.error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-6 shadow-lg">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <X className="h-5 w-5 text-red-400" />
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-semibold text-red-800">Validation Error</h3>
                <p className="text-sm text-red-700 mt-1">{actionData.error}</p>
                {actionData.fieldErrors && (
                  <ul className="mt-3 text-sm text-red-600 space-y-1">
                    {Object.entries(actionData.fieldErrors).map(([field, errors]) => (
                      <li key={field} className="flex items-center">
                        <span className="font-medium capitalize">{field}:</span>
                        <span className="ml-1">{Array.isArray(errors) ? errors.join(", ") : errors}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="golden-card shadow-2xl">
          <Form method="post" className="px-8 py-10 space-y-10">
            {/* Basic Information */}
            <div>
              <div className="flex items-center mb-6">
                <div className="h-1 w-12 bg-gradient-to-r from-gold-400 to-gold-600 rounded-full mr-4"></div>
                <h2 className="text-xl font-semibold text-neutral-800">Basic Information</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-neutral-700 mb-3">
                    Product Title *
                  </label>
                  <input
                    type="text"
                    name="title"
                    className="golden-input"
                    placeholder="e.g., 24K Gold Bar - 10g"
                    required
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-neutral-700 mb-3">
                    Description *
                  </label>
                  <textarea
                    name="description"
                    rows={4}
                    className="golden-input resize-none"
                    placeholder="Describe your gold product in detail..."
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-3">
                    Product Type *
                  </label>
                  <select
                  name="goldType"
                  className="golden-input"
                  required
                >
                  <option value="">Select type</option>
                  <option value="BARS">🏅 Gold Bars</option>
                  <option value="COINS">🪙 Gold Coins</option>
                  <option value="JEWELRY">💍 Jewelry</option>
                  <option value="SCRAP">♻️ Scrap Gold</option>
                </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-3">
                    Purity (%) *
                  </label>
                  <select
                    name="purity"
                    className="golden-input"
                    required
                  >
                    <option value="">Select purity</option>
                    <option value="99.99">✨ 99.99% (24K) - Pure Gold</option>
                    <option value="99.9">⭐ 99.9% (24K) - Investment Grade</option>
                    <option value="91.7">🌟 91.7% (22K) - Premium</option>
                    <option value="83.3">💫 83.3% (20K) - High Quality</option>
                    <option value="75">⚡ 75% (18K) - Standard</option>
                    <option value="58.3">💎 58.3% (14K) - Jewelry Grade</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-3">
                    Weight (grams) *
                  </label>
                  <input
                    type="number"
                    name="weight"
                    step="0.01"
                    min="0.01"
                    className="golden-input"
                    placeholder="e.g., 10.00"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-3">
                    Price per Gram (QAR) *
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      name="pricePerGram"
                      step="0.01"
                      min="0.01"
                      className="golden-input pl-12"
                      placeholder="e.g., 250.00"
                      required
                    />
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <span className="text-gold-600 font-semibold">QAR</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-3">
                    City *
                  </label>
                  <input
                    type="text"
                    name="city"
                    className="golden-input"
                    placeholder="e.g., Doha, Al Rayyan, Al Wakrah"
                    required
                  />
                </div>
              </div>

              <div className="mt-8">
                <div className="flex items-center p-4 bg-gold-50 rounded-xl border border-gold-200">
                  <input
                    type="checkbox"
                    name="negotiable"
                    id="negotiable"
                    className="h-5 w-5 text-gold-600 focus:ring-gold-500 border-gold-300 rounded"
                  />
                  <label htmlFor="negotiable" className="ml-3 block text-sm font-medium text-neutral-800">
                    💰 Price is negotiable
                  </label>
                </div>
              </div>
            </div>

            {/* Certification */}
            <div>
              <div className="flex items-center mb-6">
                <div className="h-1 w-12 bg-gradient-to-r from-gold-400 to-gold-600 rounded-full mr-4"></div>
                <h2 className="text-xl font-semibold text-neutral-800">Certification & Authentication</h2>
              </div>
              <div>
                <label className="block text-sm font-semibold text-neutral-700 mb-3">
                  🏆 Certification Details
                </label>
                <textarea
                  name="certification"
                  rows={4}
                  className="golden-input resize-none"
                  placeholder="Enter certification details, assay information, or certificate numbers..."
                />
                <p className="text-sm text-neutral-500 mt-2 bg-blue-50 p-3 rounded-lg border border-blue-200">
                  💡 <strong>Tip:</strong> Include any certification numbers, assay details, or authentication information to increase buyer confidence
                </p>
              </div>
            </div>

            {/* Images */}
            <div>
              <div className="flex items-center mb-6">
                <div className="h-1 w-12 bg-gradient-to-r from-gold-400 to-gold-600 rounded-full mr-4"></div>
                <h2 className="text-xl font-semibold text-neutral-800">Product Images</h2>
              </div>
              <div className="space-y-6">
                {images.map((imageUrl, index) => (
                  <div key={index} className="flex items-center space-x-4 p-4 bg-gold-50 rounded-xl border border-gold-200">
                    <div className="flex-1">
                      <input
                        type="url"
                        value={imageUrl}
                        onChange={(e) => updateImageUrl(index, e.target.value)}
                        className="golden-input"
                        placeholder={`📸 Image URL ${index + 1}`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors duration-200"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                ))}
                
                <button
                  type="button"
                  onClick={addImageUrl}
                  className="flex items-center justify-center space-x-2 w-full p-4 border-2 border-dashed border-gold-300 rounded-xl text-gold-600 hover:text-gold-700 hover:bg-gold-50 transition-all duration-200"
                >
                  <Plus className="h-5 w-5" />
                  <span className="font-medium">Add Image URL</span>
                </button>
                
                <div className="border-2 border-dashed border-gold-300 rounded-xl p-8 text-center bg-gradient-to-br from-gold-50 to-gold-100">
                  <div className="golden-shimmer inline-block p-4 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 mb-4">
                    <Upload className="h-8 w-8 text-white" />
                  </div>
                  <div>
                    <p className="text-sm text-neutral-700 font-medium">
                      🚀 <strong>Coming Soon:</strong> Drag & drop file upload functionality
                    </p>
                    <p className="text-xs text-neutral-500 mt-2">
                      For now, please use image URLs from external hosting services like Imgur, Cloudinary, or your own server.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Hidden input for images */}
            <input
              type="hidden"
              name="images"
              value={JSON.stringify(images.filter(img => img.trim() !== ""))}
            />

            {/* Submit */}
            <div className="flex justify-end space-x-4 pt-8 border-t border-gold-200">
              <button
                type="button"
                onClick={() => window.history.back()}
                className="px-8 py-3 border border-neutral-300 rounded-xl text-neutral-700 hover:bg-neutral-50 font-medium transition-all duration-200 hover:scale-105"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="golden-button px-8 py-3 font-semibold text-lg hover:scale-105 transition-all duration-200 shadow-lg"
              >
                ✨ Create Product
              </button>
            </div>
          </Form>
        </div>

        {/* Guidelines */}
        <div className="mt-10 golden-card shadow-xl">
          <div className="flex items-center mb-6">
            <div className="golden-shimmer p-3 rounded-full bg-gradient-to-r from-gold-400 to-gold-600 mr-4">
              <Upload className="h-6 w-6 text-white" />
            </div>
            <h3 className="text-xl font-semibold text-neutral-800">📋 Listing Guidelines</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="flex items-start space-x-3">
                <span className="text-gold-600 font-bold">✓</span>
                <p className="text-sm text-neutral-700">Ensure all product information is accurate and complete</p>
              </div>
              <div className="flex items-start space-x-3">
                <span className="text-gold-600 font-bold">✓</span>
                <p className="text-sm text-neutral-700">Use high-quality images that clearly show the gold product</p>
              </div>
              <div className="flex items-start space-x-3">
                <span className="text-gold-600 font-bold">✓</span>
                <p className="text-sm text-neutral-700">Include certification details for authenticity verification</p>
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex items-start space-x-3">
                <span className="text-gold-600 font-bold">✓</span>
                <p className="text-sm text-neutral-700">Set competitive prices based on current market rates</p>
              </div>
              <div className="flex items-start space-x-3">
                <span className="text-gold-600 font-bold">✓</span>
                <p className="text-sm text-neutral-700">Provide detailed descriptions to help buyers make informed decisions</p>
              </div>
              <div className="flex items-start space-x-3">
                <span className="text-gold-600 font-bold">✓</span>
                <p className="text-sm text-neutral-700">All listings are subject to admin review before going live</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}