(function initLogin() {
  const form = document.getElementById('login-form');
  const submitBtn = document.getElementById('submit-btn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    UI.clearAlert('#alert-container');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Bejelentkezés...';

    try {
      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;
      await Api.post('/api/auth/login', { email, password });
      await Auth.getCurrentUser({ force: true });

      const params = new URLSearchParams(window.location.search);
      window.location.href = params.get('next') || '/index.html';
    } catch (err) {
      UI.alertBox('#alert-container', err.message, 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Bejelentkezés';
    }
  });
})();
