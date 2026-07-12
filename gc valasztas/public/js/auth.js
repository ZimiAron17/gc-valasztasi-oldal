// Session helpers shared by every page. Auth state lives server-side in the
// httpOnly JWT cookie; this just asks the server who's currently logged in.
const Auth = (() => {
  let cachedUser = undefined; // undefined = not fetched yet, null = guest

  async function getCurrentUser({ force = false } = {}) {
    if (!force && cachedUser !== undefined) return cachedUser;
    try {
      const data = await Api.get('/api/auth/me');
      cachedUser = data.user;
    } catch {
      cachedUser = null;
    }
    return cachedUser;
  }

  async function logout() {
    try {
      await Api.post('/api/auth/logout');
    } catch {
      // ignore — we're clearing local state regardless
    }
    cachedUser = null;
    window.location.href = '/index.html';
  }

  // Redirects to login if not authenticated; returns the user otherwise.
  async function requireAuth() {
    const user = await getCurrentUser();
    if (!user) {
      window.location.href = `/login.html?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      return null;
    }
    return user;
  }

  async function requireRole(role) {
    const user = await requireAuth();
    if (!user) return null;
    if (user.role !== role) {
      window.location.href = '/index.html';
      return null;
    }
    return user;
  }

  // Blocks pages other than the profile page until the temp password has
  // been replaced.
  async function requirePasswordChanged() {
    const user = await requireAuth();
    if (!user) return null;
    if (user.mustChangePassword) {
      window.location.href = '/profile.html';
      return null;
    }
    return user;
  }

  return { getCurrentUser, logout, requireAuth, requireRole, requirePasswordChanged };
})();
