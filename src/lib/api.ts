import { auth } from './firebase.ts';

let memoryGuestToken: string | null = null;

export function setMemoryGuestToken(token: string | null): void {
  memoryGuestToken = token;
}

export async function resolveFirebaseIdToken(): Promise<string | null> {
  try {
    await auth.authStateReady();
    const fbUser = auth.currentUser;
    if (fbUser) {
      return await fbUser.getIdToken();
    }
  } catch {
    return null;
  }
  return null;
}

export async function apiFetch<T = unknown>(
  url: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'StudentHub');

  if (!headers.has('Authorization')) {
    const firebaseToken = await resolveFirebaseIdToken();
    if (firebaseToken) {
      headers.set('Authorization', `Bearer ${firebaseToken}`);
    }
  }

  if (memoryGuestToken && !headers.has('X-Guest-Token')) {
    headers.set('X-Guest-Token', memoryGuestToken);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...init,
    headers,
    credentials: 'include',
  });

  const guestHeader = response.headers.get('X-Guest-Token');
  if (guestHeader) {
    memoryGuestToken = guestHeader;
  }

  const text = await response.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    const errObj = (data ?? {}) as Record<string, unknown>;
    const message =
      typeof errObj['error'] === 'string'
        ? errObj['error']
        : `Request failed (${response.status})`;
    const err = new Error(message) as Error & {
      status?: number;
      code?: string;
      payload?: unknown;
    };
    err.status = response.status;
    if (typeof errObj['code'] === 'string') {
      err.code = errObj['code'];
    }
    err.payload = data;
    throw err;
  }

  return data as T;
}
