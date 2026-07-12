(async function initAdminUsers() {
  const user = await Auth.requireRole('ADMIN');
  if (!user) return;

  document.getElementById('create-user-form').addEventListener('submit', onCreate);
  await loadUsers();

  async function onCreate(e) {
    e.preventDefault();
    UI.clearAlert('#alert-container');
    const btn = document.getElementById('create-submit');
    btn.disabled = true;
    btn.textContent = 'Létrehozás...';

    try {
      const created = await Api.post('/api/users', {
        name: document.getElementById('name').value,
        email: document.getElementById('email').value,
        birthDate: document.getElementById('birthDate').value,
        role: document.getElementById('role').value,
      });

      document.getElementById('new-user-result').innerHTML = `
        <div class="alert alert-success">
          Felhasználó létrehozva: <strong>${UI.escapeHtml(created.name)}</strong><br>
          Azonosító: <strong>${created.publicId}</strong><br>
          Ideiglenes jelszó: <strong>${UI.escapeHtml(created.tempPassword)}</strong><br>
          <span class="muted">Ezt az adatot csak most látod — add át biztonságosan a felhasználónak.</span>
        </div>`;
      e.target.reset();
      await loadUsers();
    } catch (err) {
      UI.alertBox('#alert-container', err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Létrehozás';
    }
  }

  async function loadUsers() {
    const table = document.getElementById('users-table');
    try {
      const users = await Api.get('/api/users');
      table.innerHTML =
        '<tr><th>Név</th><th>Email</th><th>Azonosító</th><th>Szerepkör</th><th>Ideiglenes jelszó</th><th>Szavazatok</th><th>Regisztráció</th></tr>' +
        users
          .map(
            (u) => `<tr>
              <td>${UI.escapeHtml(u.name)}</td>
              <td>${UI.escapeHtml(u.email)}</td>
              <td>${u.publicId}</td>
              <td>${u.role === 'ADMIN' ? 'Admin' : 'Felhasználó'}</td>
              <td>${u.tempPassword ? `<strong>${UI.escapeHtml(u.tempPassword)}</strong>` : '<span class="muted">(módosítva)</span>'}</td>
              <td>${u.voteCount}</td>
              <td>${UI.formatDate(u.createdAt)}</td>
            </tr>`,
          )
          .join('');
    } catch (err) {
      UI.alertBox('#alert-container', err.message, 'error');
    }
  }
})();
