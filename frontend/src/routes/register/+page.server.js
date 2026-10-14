import { fail } from '@sveltejs/kit';
import { apiBase } from '$lib/server-api';

export const actions = {
  default: async ({ request, fetch }) => {
    const form = await request.formData();
    const name = String(form.get('name') || '').trim();
    const email = String(form.get('email') || '').trim();
    const password = String(form.get('password') || '');
    let r;
    try {
      r = await fetch(apiBase() + '/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });
    } catch {
      return fail(503, { message: 'Club server unavailable. Please try again.', name, email });
    }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      return fail(r.status, {
        message: Array.isArray(data.message) ? data.message.join('. ') : data.message || 'Registration failed.',
        name, email
      });
    }
    return { success: true };
  }
};
