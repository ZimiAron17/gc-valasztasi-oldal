const STATUS_LABEL = { UPCOMING: 'Még nem kezdődött el', ACTIVE: 'Aktív', CLOSED: 'Lezárt', ARCHIVED: 'Archivált' };
const STATUS_BADGE = { UPCOMING: 'badge-upcoming', ACTIVE: 'badge-active', CLOSED: 'badge-closed', ARCHIVED: 'badge-archived' };
const TYPE_LABEL = { STANDARD: 'Normál választás', PRESIDENTIAL: 'Elnökválasztás' };

(async function initElections() {
  const list = document.getElementById('list');
  try {
    const [elections, referendums] = await Promise.all([Api.get('/api/elections'), Api.get('/api/referendums')]);
    const items = [
      ...elections.map((e) => ({ ...e, kind: 'election' })),
      ...referendums.map((r) => ({ ...r, kind: 'referendum' })),
    ].sort((a, b) => new Date(b.startDate) - new Date(a.startDate));

    if (items.length === 0) {
      list.innerHTML = '<div class="empty-state">Jelenleg nincs meghirdetett választás vagy népszavazás.</div>';
      return;
    }

    list.innerHTML = items.map(renderCard).join('');
  } catch (err) {
    UI.alertBox('#alert-container', err.message, 'error');
  }
})();

function renderCard(item) {
  const isElection = item.kind === 'election';
  const href = isElection ? `/vote-election.html?id=${item.id}` : `/vote-referendum.html?id=${item.id}`;
  const typeLabel = isElection ? TYPE_LABEL[item.type] : 'Népszavazás';

  return `<a class="card" href="${href}">
    <span class="badge ${STATUS_BADGE[item.status]}">${STATUS_LABEL[item.status]}</span>
    <h3>${UI.escapeHtml(item.title)}</h3>
    <p class="muted">${typeLabel}</p>
    <p>${UI.escapeHtml(item.description || '')}</p>
    <p class="muted">${UI.formatDate(item.startDate)} – ${UI.formatDate(item.endDate)}</p>
  </a>`;
}
