const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:5000';

/**
 * Thin fetch wrapper: builds the full URL, attaches JSON headers and an
 * optional bearer token, and throws a plain Error with the server's message
 * on a non-OK response so callers can just try/catch.
 */
export async function apiFetch(path, { method = 'GET', body, token } = {}) {
  let response;
  try {
    response = await fetch(`${SERVER_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  if (response.status === 204) return null;

  let data = null;
  try {
    data = await response.json();
  } catch {
    // No JSON body (e.g. some error pages) - fall through with data=null.
  }

  if (!response.ok) {
    const message = data?.error?.message || 'Something went wrong.';
    const error = new Error(message);
    error.code = data?.error?.code;
    error.status = response.status;
    throw error;
  }

  return data;
}
