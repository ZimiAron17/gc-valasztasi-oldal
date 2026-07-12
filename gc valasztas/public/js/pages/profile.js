(async function initProfile() {
  const user = await Auth.requireAuth();
  if (!user) return;

  const forceSection = document.getElementById('force-change-section');
  const profileSection = document.getElementById('profile-section');

  if (user.mustChangePassword) {
    forceSection.style.display = 'block';
    document.getElementById('force-change-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      UI.clearAlert('#alert-container');
      const btn = document.getElementById('fc-submit');
      btn.disabled = true;
      try {
        await Api.post('/api/auth/change-password', {
          currentPassword: document.getElementById('fc-current').value,
          newPassword: document.getElementById('fc-new').value,
        });
        await Auth.getCurrentUser({ force: true });
        window.location.reload();
      } catch (err) {
        UI.alertBox('#alert-container', err.message, 'error');
        btn.disabled = false;
      }
    });
    return;
  }

  profileSection.style.display = 'block';
  renderProfileTable(user);

  document.getElementById('change-password-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    UI.clearAlert('#alert-container');
    const btn = document.getElementById('cp-submit');
    btn.disabled = true;
    btn.textContent = 'Mentés...';
    try {
      await Api.post('/api/auth/change-password', {
        currentPassword: document.getElementById('cp-current').value,
        newPassword: document.getElementById('cp-new').value,
      });
      UI.alertBox('#alert-container', 'Jelszó sikeresen módosítva.', 'success');
      e.target.reset();
    } catch (err) {
      UI.alertBox('#alert-container', err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Jelszó módosítása';
    }
  });

  function renderProfileTable(u) {
    const rows = [
      ['Név', u.name],
      ['Email', u.email],
      ['Azonosító', u.publicId],
      ['Szerepkör', u.role === 'ADMIN' ? 'Admin' : 'Felhasználó'],
      ['Regisztráció dátuma', UI.formatDate(u.createdAt)],
    ];
    document.getElementById('profile-table').innerHTML = rows
      .map(([label, value]) => `<tr><th>${UI.escapeHtml(label)}</th><td>${UI.escapeHtml(String(value))}</td></tr>`)
      .join('');
  }
})();
