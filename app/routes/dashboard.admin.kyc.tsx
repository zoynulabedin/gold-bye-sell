import type { Route } from './+types/dashboard.admin.kyc';
import { useLoaderData, Form, useNavigation } from 'react-router-dom';
import { requireRole } from '~/lib/auth.server';
import { db } from '~/lib/db.server';
import { formatDate } from '~/lib/utils';

export async function loader({ request }: Route.LoaderArgs) {
  await requireRole(request, 'ADMIN');

  const url = new URL(request.url);
  const status = url.searchParams.get('status') || 'PENDING';
  const page = parseInt(url.searchParams.get('page') || '1');
  const limit = 10;
  const offset = (page - 1) * limit;

  const [kycSubmissions, totalCount] = await Promise.all([
    db.user.findMany({
      where: {
        role: 'SELLER',
        kycStatus: status as any,
        kycDocuments: {
          not: null
        }
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        kycStatus: true,
        kycDocuments: true,
        kycSubmittedAt: true,
        kycReviewedAt: true,
        kycReviewNotes: true,
        createdAt: true
      },
      orderBy: {
        kycSubmittedAt: 'desc'
      },
      skip: offset,
      take: limit
    }),
    db.user.count({
      where: {
        role: 'SELLER',
        kycStatus: status as any,
        kycDocuments: {
          not: null
        }
      }
    })
  ]);

  const totalPages = Math.ceil(totalCount / limit);

  return Response.json({
    kycSubmissions,
    pagination: {
      currentPage: page,
      totalPages,
      totalCount,
      hasNext: page < totalPages,
      hasPrev: page > 1
    },
    currentStatus: status
  });
}

export async function action({ request }: Route.ActionArgs) {
  await requireRole(request, 'ADMIN');

  const formData = await request.formData();
  const intent = formData.get('intent');
  const userId = formData.get('userId') as string;
  const notes = formData.get('notes') as string;

  if (!userId) {
    return Response.json({ error: 'User ID is required' }, { status: 400 });
  }

  try {
    if (intent === 'approve') {
      await db.user.update({
        where: { id: userId },
        data: {
          kycStatus: 'APPROVED',
          kycReviewedAt: new Date(),
          kycReviewNotes: notes || 'KYC documents approved'
        }
      });
      return Response.json({ success: 'KYC approved successfully' });
    } else if (intent === 'reject') {
      if (!notes) {
        return Response.json({ error: 'Rejection reason is required' }, { status: 400 });
      }
      await db.user.update({
        where: { id: userId },
        data: {
          kycStatus: 'REJECTED',
          kycReviewedAt: new Date(),
          kycReviewNotes: notes
        }
      });
      return Response.json({ success: 'KYC rejected successfully' });
    }

    return Response.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('KYC review error:', error);
    return Response.json({ error: 'Failed to process KYC review' }, { status: 500 });
  }
}

export default function AdminKYC() {
  const { kycSubmissions, pagination, currentStatus } = useLoaderData<typeof loader>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === 'submitting';

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING': return 'bg-yellow-100 text-yellow-800';
      case 'APPROVED': return 'bg-green-100 text-green-800';
      case 'REJECTED': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">KYC Verification Management</h1>
        <p className="mt-2 text-gray-600">Review and manage seller KYC submissions</p>
      </div>

      {/* Status Filter */}
      <div className="mb-6">
        <div className="flex space-x-4">
          {['PENDING', 'APPROVED', 'REJECTED'].map((status) => (
            <a
              key={status}
              href={`?status=${status}`}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                currentStatus === status
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {status}
            </a>
          ))}
        </div>
      </div>

      {/* KYC Submissions */}
      <div className="bg-white shadow-sm rounded-lg overflow-hidden">
        {kycSubmissions.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-gray-500">No KYC submissions found for {currentStatus.toLowerCase()} status.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Seller
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Contact
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Submitted
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Documents
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {kycSubmissions.map((submission) => {
                  const documents = submission.kycDocuments ? JSON.parse(submission.kycDocuments) : {};
                  
                  return (
                    <tr key={submission.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {submission.firstName} {submission.lastName}
                          </div>
                          <div className="text-sm text-gray-500">{submission.email}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{submission.phone}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          getStatusColor(submission.kycStatus)
                        }`}>
                          {submission.kycStatus}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {submission.kycSubmittedAt ? formatDate(submission.kycSubmittedAt) : 'N/A'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {documents.idDocument && (
                            <div>ID: <a href={documents.idDocument} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">View</a></div>
                          )}
                          {documents.addressProof && (
                            <div>Address: <a href={documents.addressProof} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">View</a></div>
                          )}
                          {documents.businessLicense && (
                            <div>License: <a href={documents.businessLicense} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">View</a></div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        {submission.kycStatus === 'PENDING' && (
                          <div className="flex space-x-2">
                            <Form method="post" className="inline">
                              <input type="hidden" name="intent" value="approve" />
                              <input type="hidden" name="userId" value={submission.id} />
                              <button
                                type="submit"
                                disabled={isSubmitting}
                                className="text-green-600 hover:text-green-900 disabled:opacity-50"
                              >
                                Approve
                              </button>
                            </Form>
                            <button
                              onClick={() => {
                                const notes = prompt('Rejection reason (required):');
                                if (notes) {
                                  const form = document.createElement('form');
                                  form.method = 'post';
                                  form.innerHTML = `
                                    <input type="hidden" name="intent" value="reject" />
                                    <input type="hidden" name="userId" value="${submission.id}" />
                                    <input type="hidden" name="notes" value="${notes}" />
                                  `;
                                  document.body.appendChild(form);
                                  form.submit();
                                }
                              }}
                              disabled={isSubmitting}
                              className="text-red-600 hover:text-red-900 disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                        {submission.kycReviewNotes && (
                          <div className="mt-1 text-xs text-gray-500">
                            Notes: {submission.kycReviewNotes}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between">
          <div className="text-sm text-gray-700">
            Showing {((pagination.currentPage - 1) * 10) + 1} to {Math.min(pagination.currentPage * 10, pagination.totalCount)} of {pagination.totalCount} results
          </div>
          <div className="flex space-x-2">
            {pagination.hasPrev && (
              <a
                href={`?status=${currentStatus}&page=${pagination.currentPage - 1}`}
                className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Previous
              </a>
            )}
            {pagination.hasNext && (
              <a
                href={`?status=${currentStatus}&page=${pagination.currentPage + 1}`}
                className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Next
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}