import type { Route } from './+types/dashboard.profile';
import { redirect } from "react-router-dom";
import { Form, useActionData, useLoaderData } from "react-router-dom";
import { Camera, Upload, CheckCircle, AlertCircle, Clock } from "lucide-react";
import { requireAuth } from "~/lib/auth.server";
import { db } from "~/lib/db.server";
import { updateProfileSchema, kycSubmissionSchema } from "~/lib/validations";
import { Navigation } from "~/components/Navigation";
import { cn } from "~/lib/utils";
import bcrypt from "bcryptjs";

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireAuth(request);
  
  const fullUser = await db.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      avatar: true,
      role: true,
      kycStatus: true,
      kycDocuments: true,
      address: true,
      createdAt: true,
    },
  });

  if (!fullUser) {
    throw new Response("User not found", { status: 404 });
  }

  return Response.json({ user: fullUser });
}

export async function action({ request }: Route.ActionArgs) {
  const user = await requireAuth(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "update-profile") {
    const data = {
      name: formData.get("name"),
      phone: formData.get("phone"),
      city: formData.get("city"),
      country: formData.get("country"),
      dateOfBirth: formData.get("dateOfBirth"),
      address: {
        street: formData.get("street"),
        city: formData.get("city"),
        state: formData.get("state"),
        zipCode: formData.get("zipCode"),
        country: formData.get("country"),
      },
    };

    const result = updateProfileSchema.safeParse(data);
    if (!result.success) {
      return Response.json(
        { error: "Invalid form data", fieldErrors: result.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    try {
      await db.user.update({
        where: { id: user.id },
        data: {
          firstName: result.data.firstName,
          lastName: result.data.lastName,
          phone: result.data.phone,
          address: result.data.address,
        },
      });

      return Response.json({ success: "Profile updated successfully" });
    } catch (error) {
      return Response.json({ error: "Failed to update profile" }, { status: 500 });
    }
  }

  if (intent === "submit-kyc") {
    const data = {
      nationalId: formData.get("nationalId"),
      kycDocuments: {
        idFront: formData.get("idFront"),
        idBack: formData.get("idBack"),
        proofOfAddress: formData.get("proofOfAddress"),
      },
    };

    const result = kycSubmissionSchema.safeParse(data);
    if (!result.success) {
      return Response.json(
        { error: "Invalid KYC data", fieldErrors: result.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    try {
      await db.user.update({
        where: { id: user.id },
        data: {
          nationalId: result.data.nationalId,
          kycDocuments: result.data.kycDocuments,
          kycStatus: "PENDING",
        },
      });

      return Response.json({ success: "KYC documents submitted successfully. Review may take 1-3 business days." });
    } catch (error) {
      return Response.json({ error: "Failed to submit KYC documents" }, { status: 500 });
    }
  }

  if (intent === "change-password") {
    const currentPassword = formData.get("currentPassword") as string;
    const newPassword = formData.get("newPassword") as string;
    const confirmPassword = formData.get("confirmPassword") as string;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return Response.json({ error: "All password fields are required" }, { status: 400 });
    }

    if (newPassword !== confirmPassword) {
      return Response.json({ error: "New passwords do not match" }, { status: 400 });
    }

    if (newPassword.length < 8) {
      return Response.json({ error: "Password must be at least 8 characters long" }, { status: 400 });
    }

    try {
      const currentUser = await db.user.findUnique({
        where: { id: user.id },
        select: { password: true },
      });

      if (!currentUser || !await bcrypt.compare(currentPassword, currentUser.password)) {
        return Response.json({ error: "Current password is incorrect" }, { status: 400 });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 12);
      await db.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
      });

      return Response.json({ success: "Password changed successfully" });
    } catch (error) {
      return Response.json({ error: "Failed to change password" }, { status: 500 });
    }
  }

  return Response.json({ error: "Invalid action" }, { status: 400 });
}

export default function Profile() {
  const { user } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();

  const getKycStatusColor = (status: string) => {
    switch (status) {
      case "VERIFIED":
        return "text-green-600 bg-green-100";
      case "PENDING":
        return "text-yellow-600 bg-yellow-100";
      case "REJECTED":
        return "text-red-600 bg-red-100";
      default:
        return "text-gray-600 bg-gray-100";
    }
  };

  const getKycStatusIcon = (status: string) => {
    switch (status) {
      case "VERIFIED":
        return <CheckCircle className="h-4 w-4" />;
      case "PENDING":
        return <Clock className="h-4 w-4" />;
      case "REJECTED":
        return <AlertCircle className="h-4 w-4" />;
      default:
        return <AlertCircle className="h-4 w-4" />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation user={user} />

      <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Profile Settings</h1>
          <p className="mt-2 text-gray-600">Manage your account information and verification status</p>
        </div>

        {/* Success/Error Messages */}
        {actionData?.success && (
          <div className="mb-6 bg-green-50 border border-green-200 rounded-md p-4">
            <div className="flex">
              <CheckCircle className="h-5 w-5 text-green-400" />
              <div className="ml-3">
                <p className="text-sm font-medium text-green-800">{actionData.success}</p>
              </div>
            </div>
          </div>
        )}

        {actionData?.error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-md p-4">
            <div className="flex">
              <AlertCircle className="h-5 w-5 text-red-400" />
              <div className="ml-3">
                <p className="text-sm font-medium text-red-800">{actionData.error}</p>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-8">
          {/* Profile Information */}
          <div className="bg-white shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-medium text-gray-900">Profile Information</h2>
            </div>
            <Form method="post" className="px-6 py-4 space-y-6">
              <input type="hidden" name="intent" value="update-profile" />
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      First Name
                    </label>
                    <input
                      type="text"
                      name="firstName"
                      defaultValue={user.firstName}
                      className="w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Last Name
                    </label>
                    <input
                      type="text"
                      name="lastName"
                      defaultValue={user.lastName}
                      className="w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500"
                      required
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={user.email}
                    className="w-full rounded-md border-gray-300 shadow-sm bg-gray-50"
                    disabled
                  />
                  <p className="text-xs text-gray-500 mt-1">Email cannot be changed</p>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    defaultValue={user.phone || ""}
                    className="w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    name="dateOfBirth"
                    defaultValue={user.dateOfBirth ? new Date(user.dateOfBirth).toISOString().split('T')[0] : ""}
                    className="w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    City
                  </label>
                  <input
                    type="text"
                    name="city"
                    defaultValue={user.city || ""}
                    className="w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Country
                  </label>
                  <select
                    name="country"
                    defaultValue={user.country || "Qatar"}
                    className="w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500"
                  >
                    <option value="Qatar">Qatar</option>
                    <option value="UAE">United Arab Emirates</option>
                    <option value="Saudi Arabia">Saudi Arabia</option>
                    <option value="Kuwait">Kuwait</option>
                    <option value="Bahrain">Bahrain</option>
                    <option value="Oman">Oman</option>
                  </select>
                </div>
              </div>
              
              {/* Address */}
              <div>
                <h3 className="text-md font-medium text-gray-900 mb-4">Address</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Street Address
                    </label>
                    <input
                      type="text"
                      name="street"
                      defaultValue={user.address?.street || ""}
                      className="w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      State/Province
                    </label>
                    <input
                      type="text"
                      name="state"
                      defaultValue={user.address?.state || ""}
                      className="w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      ZIP/Postal Code
                    </label>
                    <input
                      type="text"
                      name="zipCode"
                      defaultValue={user.address?.zipCode || ""}
                      className="w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500"
                    />
                  </div>
                </div>
              </div>
              
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="bg-yellow-600 hover:bg-yellow-700 text-white px-6 py-2 rounded-md font-medium"
                >
                  Update Profile
                </button>
              </div>
            </Form>
          </div>

          {/* KYC Verification */}
          {user.role === "SELLER" && (
            <div className="bg-white shadow rounded-lg">
              <div className="px-6 py-4 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium text-gray-900">KYC Verification</h2>
                  <span className={cn(
                    "inline-flex items-center px-3 py-1 rounded-full text-sm font-medium",
                    getKycStatusColor(user.kycStatus)
                  )}>
                    {getKycStatusIcon(user.kycStatus)}
                    <span className="ml-2 capitalize">{user.kycStatus.toLowerCase()}</span>
                  </span>
                </div>
              </div>
              
              {user.kycStatus === "NOT_SUBMITTED" && (
                <Form method="post" className="px-6 py-4 space-y-6">
                  <input type="hidden" name="intent" value="submit-kyc" />
                  
                  <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
                    <div className="flex">
                      <AlertCircle className="h-5 w-5 text-blue-400" />
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-blue-800">KYC Verification Required</h3>
                        <p className="text-sm text-blue-700 mt-1">
                          To sell gold on our platform, you need to complete KYC verification. Please provide the required documents.
                        </p>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      National ID Number
                    </label>
                    <input
                      type="text"
                      name="nationalId"
                      className="w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500"
                      required
                    />
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        ID Front Image
                      </label>
                      <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                        <Upload className="mx-auto h-12 w-12 text-gray-400" />
                        <div className="mt-4">
                          <label className="cursor-pointer">
                            <span className="mt-2 block text-sm font-medium text-gray-900">
                              Upload front of ID
                            </span>
                            <input type="file" name="idFront" className="sr-only" accept="image/*" required />
                          </label>
                        </div>
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        ID Back Image
                      </label>
                      <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                        <Upload className="mx-auto h-12 w-12 text-gray-400" />
                        <div className="mt-4">
                          <label className="cursor-pointer">
                            <span className="mt-2 block text-sm font-medium text-gray-900">
                              Upload back of ID
                            </span>
                            <input type="file" name="idBack" className="sr-only" accept="image/*" required />
                          </label>
                        </div>
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Proof of Address
                      </label>
                      <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                        <Upload className="mx-auto h-12 w-12 text-gray-400" />
                        <div className="mt-4">
                          <label className="cursor-pointer">
                            <span className="mt-2 block text-sm font-medium text-gray-900">
                              Upload utility bill
                            </span>
                            <input type="file" name="proofOfAddress" className="sr-only" accept="image/*,application/pdf" required />
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-md font-medium"
                    >
                      Submit KYC Documents
                    </button>
                  </div>
                </Form>
              )}
              
              {user.kycStatus === "PENDING" && (
                <div className="px-6 py-4">
                  <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
                    <div className="flex">
                      <Clock className="h-5 w-5 text-yellow-400" />
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-yellow-800">Verification in Progress</h3>
                        <p className="text-sm text-yellow-700 mt-1">
                          Your KYC documents are being reviewed. This process typically takes 1-3 business days.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              
              {user.kycStatus === "VERIFIED" && (
                <div className="px-6 py-4">
                  <div className="bg-green-50 border border-green-200 rounded-md p-4">
                    <div className="flex">
                      <CheckCircle className="h-5 w-5 text-green-400" />
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-green-800">Verification Complete</h3>
                        <p className="text-sm text-green-700 mt-1">
                          Your account has been verified. You can now sell gold on our platform.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              
              {user.kycStatus === "REJECTED" && (
                <div className="px-6 py-4">
                  <div className="bg-red-50 border border-red-200 rounded-md p-4">
                    <div className="flex">
                      <AlertCircle className="h-5 w-5 text-red-400" />
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-red-800">Verification Rejected</h3>
                        <p className="text-sm text-red-700 mt-1">
                          Your KYC documents were rejected. Please contact support for more information.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Change Password */}
          <div className="bg-white shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-medium text-gray-900">Change Password</h2>
            </div>
            <Form method="post" className="px-6 py-4 space-y-6">
              <input type="hidden" name="intent" value="change-password" />
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Current Password
                </label>
                <input
                  type="password"
                  name="currentPassword"
                  className="w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  New Password
                </label>
                <input
                  type="password"
                  name="newPassword"
                  className="w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500"
                  required
                  minLength={8}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  name="confirmPassword"
                  className="w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500"
                  required
                  minLength={8}
                />
              </div>
              
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-md font-medium"
                >
                  Change Password
                </button>
              </div>
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
}