import type { Route } from './+types/dashboard.security.2fa';
import { useLoaderData, Form, useActionData, useNavigation } from 'react-router-dom';
import { requireAuth } from '~/lib/auth.server';
import { getErrorMessage } from '~/lib/utils';
import { useState } from 'react';

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireAuth(request);
  
  const { is2FAEnabled, getBackupCodesCount } = await import('~/lib/2fa.server');
  
  const [twoFactorEnabled, backupCodesCount] = await Promise.all([
    is2FAEnabled(user.id),
    getBackupCodesCount(user.id)
  ]);

  return Response.json({ 
    user, 
    twoFactorEnabled,
    backupCodesCount
  });
}

export async function action({ request }: Route.ActionArgs) {
  const user = await requireAuth(request);
  const formData = await request.formData();
  const intent = formData.get('intent');

  const { 
    generate2FASetup, 
    enable2FA, 
    disable2FA, 
    regenerateBackupCodes,
    verify2FAToken
  } = await import('~/lib/2fa.server');

  try {
    switch (intent) {
      case 'setup_2fa': {
        const setup = await generate2FASetup(user.id, user.email);
        return Response.json({ setup });
      }

      case 'enable_2fa': {
        const secret = formData.get('secret') as string;
        const token = formData.get('token') as string;
        const backupCodesStr = formData.get('backupCodes') as string;
        
        if (!secret || !token || !backupCodesStr) {
          return Response.json({ error: 'Missing required fields' }, { status: 400 });
        }

        const backupCodes = JSON.parse(backupCodesStr);
        const success = await enable2FA(user.id, secret, token, backupCodes);
        
        if (success) {
          return Response.json({ success: '2FA has been enabled successfully' });
        } else {
          return Response.json({ error: 'Invalid verification code. Please try again.' }, { status: 400 });
        }
      }

      case 'disable_2fa': {
        const token = formData.get('token') as string;
        
        if (!token) {
          return Response.json({ error: 'Verification code is required' }, { status: 400 });
        }

        const success = await disable2FA(user.id, token);
        
        if (success) {
          return Response.json({ success: '2FA has been disabled successfully' });
        } else {
          return Response.json({ error: 'Invalid verification code. Please try again.' }, { status: 400 });
        }
      }

      case 'regenerate_backup_codes': {
        const token = formData.get('token') as string;
        
        if (!token) {
          return Response.json({ error: 'Verification code is required' }, { status: 400 });
        }

        const newBackupCodes = await regenerateBackupCodes(user.id, token);
        
        if (newBackupCodes) {
          return Response.json({ newBackupCodes, success: 'New backup codes generated successfully' });
        } else {
          return Response.json({ error: 'Invalid verification code. Please try again.' }, { status: 400 });
        }
      }

      default:
        return Response.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('2FA action error:', error);
    return Response.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}

export default function TwoFactorAuth() {
  const { user, twoFactorEnabled, backupCodesCount } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === 'submitting';
  
  const [showSetup, setShowSetup] = useState(false);
  const [showDisable, setShowDisable] = useState(false);
  const [showRegenerate, setShowRegenerate] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');

  const setup = actionData?.setup;
  const newBackupCodes = actionData?.newBackupCodes;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Two-Factor Authentication</h1>
        <p className="mt-2 text-gray-600">
          Add an extra layer of security to your account with two-factor authentication.
        </p>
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

      {/* Current Status */}
      <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Current Status</h2>
            <p className="text-sm text-gray-600 mt-1">
              Two-factor authentication is currently{' '}
              <span className={`font-medium ${
                twoFactorEnabled ? 'text-green-600' : 'text-red-600'
              }`}>
                {twoFactorEnabled ? 'enabled' : 'disabled'}
              </span>
            </p>
            {twoFactorEnabled && (
              <p className="text-sm text-gray-600 mt-1">
                You have {backupCodesCount} backup codes remaining
              </p>
            )}
          </div>
          <div className={`w-3 h-3 rounded-full ${
            twoFactorEnabled ? 'bg-green-500' : 'bg-red-500'
          }`} />
        </div>
      </div>

      {!twoFactorEnabled ? (
        /* Enable 2FA Section */
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Enable Two-Factor Authentication</h2>
          
          {!showSetup ? (
            <div>
              <p className="text-gray-600 mb-4">
                Two-factor authentication adds an extra layer of security to your account by requiring 
                a verification code from your mobile device in addition to your password.
              </p>
              <Form method="post">
                <input type="hidden" name="intent" value="setup_2fa" />
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSubmitting ? 'Setting up...' : 'Set up 2FA'}
                </button>
              </Form>
            </div>
          ) : (
            <div>
              <button
                onClick={() => setShowSetup(false)}
                className="text-blue-600 hover:text-blue-700 mb-4 inline-flex items-center"
              >
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back
              </button>
              
              {setup && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-md font-medium text-gray-900 mb-2">Step 1: Scan QR Code</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.)
                    </p>
                    <div className="flex justify-center">
                      <img src={setup.qrCodeUrl} alt="2FA QR Code" className="border border-gray-200 rounded-lg" />
                    </div>
                    <p className="text-xs text-gray-500 mt-2 text-center">
                      Can't scan? Manual entry key: <code className="bg-gray-100 px-1 rounded">{setup.secret}</code>
                    </p>
                  </div>

                  <div>
                    <h3 className="text-md font-medium text-gray-900 mb-2">Step 2: Save Backup Codes</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      Save these backup codes in a safe place. You can use them to access your account if you lose your device.
                    </p>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <div className="grid grid-cols-2 gap-2 text-sm font-mono">
                        {setup.backupCodes.map((code, index) => (
                          <div key={index} className="text-center py-1">
                            {code}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-md font-medium text-gray-900 mb-2">Step 3: Verify Setup</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      Enter the 6-digit code from your authenticator app to complete setup.
                    </p>
                    <Form method="post" className="space-y-4">
                      <input type="hidden" name="intent" value="enable_2fa" />
                      <input type="hidden" name="secret" value={setup.secret} />
                      <input type="hidden" name="backupCodes" value={JSON.stringify(setup.backupCodes)} />
                      
                      <div>
                        <label htmlFor="token" className="block text-sm font-medium text-gray-700 mb-1">
                          Verification Code
                        </label>
                        <input
                          type="text"
                          id="token"
                          name="token"
                          value={verificationCode}
                          onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          className="w-32 border border-gray-300 rounded-lg px-3 py-2 text-center font-mono text-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          required
                        />
                      </div>
                      
                      <div className="flex space-x-3">
                        <button
                          type="submit"
                          disabled={isSubmitting || verificationCode.length !== 6}
                          className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
                        >
                          {isSubmitting ? 'Enabling...' : 'Enable 2FA'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowSetup(false);
                            setVerificationCode('');
                          }}
                          className="bg-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-400"
                        >
                          Cancel
                        </button>
                      </div>
                    </Form>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Manage 2FA Section */
        <div className="space-y-6">
          {/* Backup Codes */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Backup Codes</h2>
            <p className="text-gray-600 mb-4">
              You have {backupCodesCount} backup codes remaining. Generate new codes if you're running low.
            </p>
            
            {!showRegenerate ? (
              <button
                onClick={() => setShowRegenerate(true)}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
              >
                Generate New Backup Codes
              </button>
            ) : (
              <div className="space-y-4">
                <Form method="post" className="space-y-4">
                  <input type="hidden" name="intent" value="regenerate_backup_codes" />
                  
                  <div>
                    <label htmlFor="regenerate-token" className="block text-sm font-medium text-gray-700 mb-1">
                      Enter verification code to generate new backup codes
                    </label>
                    <input
                      type="text"
                      id="regenerate-token"
                      name="token"
                      placeholder="000000"
                      className="w-32 border border-gray-300 rounded-lg px-3 py-2 text-center font-mono text-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    />
                  </div>
                  
                  <div className="flex space-x-3">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                    >
                      {isSubmitting ? 'Generating...' : 'Generate Codes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRegenerate(false)}
                      className="bg-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-400"
                    >
                      Cancel
                    </button>
                  </div>
                </Form>
              </div>
            )}

            {newBackupCodes && (
              <div className="mt-6">
                <h3 className="text-md font-medium text-gray-900 mb-2">Your New Backup Codes</h3>
                <p className="text-sm text-gray-600 mb-4">
                  Save these codes in a safe place. Your old backup codes are no longer valid.
                </p>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <div className="grid grid-cols-2 gap-2 text-sm font-mono">
                    {newBackupCodes.map((code, index) => (
                      <div key={index} className="text-center py-1">
                        {code}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Disable 2FA */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Disable Two-Factor Authentication</h2>
            <p className="text-gray-600 mb-4">
              Disabling 2FA will make your account less secure. Only disable if you no longer have access to your authenticator device.
            </p>
            
            {!showDisable ? (
              <button
                onClick={() => setShowDisable(true)}
                className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700"
              >
                Disable 2FA
              </button>
            ) : (
              <div className="space-y-4">
                <Form method="post" className="space-y-4">
                  <input type="hidden" name="intent" value="disable_2fa" />
                  
                  <div>
                    <label htmlFor="disable-token" className="block text-sm font-medium text-gray-700 mb-1">
                      Enter verification code to disable 2FA
                    </label>
                    <input
                      type="text"
                      id="disable-token"
                      name="token"
                      placeholder="000000"
                      className="w-32 border border-gray-300 rounded-lg px-3 py-2 text-center font-mono text-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    />
                  </div>
                  
                  <div className="flex space-x-3">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 disabled:opacity-50"
                    >
                      {isSubmitting ? 'Disabling...' : 'Disable 2FA'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDisable(false)}
                      className="bg-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-400"
                    >
                      Cancel
                    </button>
                  </div>
                </Form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}