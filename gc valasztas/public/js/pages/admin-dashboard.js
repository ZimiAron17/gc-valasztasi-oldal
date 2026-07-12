(async function initAdminDashboard() {
  const user = await Auth.requireRole('ADMIN');
  if (!user) return;

  const stats = document.getElementById('stats');
  try {
    const [users, elections, referendums, requests, history] = await Promise.all([
      Api.get('/api/users'),
      Api.get('/api/elections'),
      Api.get('/api/referendums'),
      Api.get('/api/candidate-request?status=PENDING'),
      Api.get('/api/results/history'),
    ]);

    const tiles = [
      { label: 'Felhasználók', value: users.length },
      { label: 'Aktív választások', value: elections.filter((e) => e.status === 'ACTIVE').length },
      { label: 'Népszavazások', value: referendums.length },
      { label: 'Elbírálásra váró jelentkezések', value: requests.length },
      { label: 'Korábbi választások', value: history.length },
    ];

    stats.innerHTML = tiles.map((t) => `<div class="stat-tile"><span class="stat-value">${t.value}</span>${t.label}</div>`).join('');
  } catch (err) {
    UI.alertBox('#alert-container', err.message, 'error');
  }
})();
