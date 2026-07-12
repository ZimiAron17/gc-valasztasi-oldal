(async function initHome() {
  const container = document.getElementById('active-summary');
  if (!container) return;

  try {
    const data = await Api.get('/api/results/current');
    const items = [...data.elections.map((e) => ({ ...e, kind: 'election' })), ...data.referendums.map((r) => ({ ...r, kind: 'referendum' }))];

    if (items.length === 0) {
      container.innerHTML = '<div class="empty-state">Jelenleg nincs aktív választás vagy népszavazás.</div>';
      return;
    }

    container.innerHTML = items
      .map((item) => {
        const title = item.kind === 'election' ? item.election.title : item.referendum.title;
        const href = item.kind === 'election' ? `/vote-election.html?id=${item.election.id}` : `/vote-referendum.html?id=${item.referendum.id}`;
        return `<a class="card" href="${href}">
          <span class="badge badge-active">Aktív</span>
          <h3>${UI.escapeHtml(title)}</h3>
          <p class="muted">${item.kind === 'election' ? 'Választás' : 'Népszavazás'}</p>
        </a>`;
      })
      .join('');
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">${UI.escapeHtml(err.message)}</div>`;
  }
})();
