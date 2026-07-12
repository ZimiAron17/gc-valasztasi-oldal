// Rewrites the top-right corner of the header (login state) on every page.
// The button bar itself is static HTML (same design on every page); this
// only touches the part that depends on who's logged in.
(async function renderNav() {
  const container = document.querySelector('.top-right');
  if (!container) return;

  const user = await Auth.getCurrentUser();

  if (!user) {
    container.innerHTML = `<a href="/login.html">Bejelentkezés</a>`;
    return;
  }

  const links = [`<a href="/profile.html">${escapeHtml(user.name)}</a>`];
  if (user.role === 'ADMIN') {
    links.push(`<a href="/admin/dashboard.html">Admin</a>`);
  }
  links.push(`<a href="#" id="logout-link">Kijelentkezés</a>`);
  container.innerHTML = links.join('');

  document.getElementById('logout-link').addEventListener('click', (e) => {
    e.preventDefault();
    Auth.logout();
  });
})();

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
