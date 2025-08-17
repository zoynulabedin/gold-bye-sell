import { redirect } from 'react-router-dom';
import type { Route } from './+types/auth.logout';

export async function action({ request }: Route.ActionArgs) {
  // Clear the authentication cookie
  return redirect('/auth/login', {
    headers: {
      'Set-Cookie': 'token=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax',
    },
  });
}

export async function loader() {
  return redirect('/auth/login');
}