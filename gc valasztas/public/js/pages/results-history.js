const KIND_LABEL = { ELECTION: 'Választás', ARCHIVED_ELECTION: 'Választás (korábbi rögzítés)', REFERENDUM: 'Népszavazás' };

(async function initResultsHistory() {
  const list = document.getElementById('list');
  const searchInput = document.getElementById('search');
  const sortSelect = document.getElementById('sort');

  let items = [];
  try {
    items = await Api.get('/api/results/history');
  } catch (err) {
    UI.alertBox('#alert-container', err.message, 'error');
    return;
  }

  render();
  searchInput.addEventListener('input', render);
  sortSelect.addEventListener('change', render);

  function render() {
    const search = searchInput.value.trim().toLowerCase();
    const sort = sortSelect.value;

    let filtered = items.filter((i) => i.title.toLowerCase().includes(search));
    filtered.sort((a, b) => (sort === 'oldest' ? new Date(a.date) - new Date(b.date) : new Date(b.date) - new Date(a.date)));

    if (filtered.length === 0) {
      list.innerHTML = '<div class="empty-state">Nincs találat.</div>';
      return;
    }

    list.innerHTML = filtered
      .map(
        (i) => `<a class="card" href="/results-history-detail.html?kind=${i.kind}&id=${i.id}">
          <span class="badge badge-archived">${KIND_LABEL[i.kind]}</span>
          <h3>${UI.escapeHtml(i.title)}</h3>
          <p class="muted">${UI.formatDateOnly(i.date)}</p>
        </a>`,
      )
      .join('');
  }
})();
