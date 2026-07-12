const REF_STATUS_LABEL = { UPCOMING: 'Még nem kezdődött el', ACTIVE: 'Aktív', CLOSED: 'Lezárt', ARCHIVED: 'Archivált' };

(async function initVoteReferendum() {
  const referendumId = new URLSearchParams(window.location.search).get('id');
  const content = document.getElementById('content');
  if (!referendumId) {
    content.innerHTML = '<div class="alert alert-error">Hiányzó népszavazás azonosító.</div>';
    return;
  }

  let referendum;
  try {
    referendum = await Api.get(`/api/referendums/${referendumId}`);
  } catch (err) {
    content.innerHTML = `<div class="alert alert-error">${UI.escapeHtml(err.message)}</div>`;
    return;
  }

  const user = await Auth.getCurrentUser();
  let voteStatus = { hasVoted: false };
  if (user) {
    try {
      voteStatus = await Api.get(`/api/referendums/${referendumId}/vote/status`);
    } catch {
      // ignore
    }
  }

  const badgeClass = { UPCOMING: 'badge-upcoming', ACTIVE: 'badge-active', CLOSED: 'badge-closed', ARCHIVED: 'badge-archived' }[
    referendum.status
  ];

  const header = `
    <div class="page-header">
      <div>
        <span class="badge ${badgeClass}">${REF_STATUS_LABEL[referendum.status]}</span>
        <h1>${UI.escapeHtml(referendum.title)}</h1>
        <p class="muted">${UI.escapeHtml(referendum.description || '')}</p>
        <p class="muted">${UI.formatDate(referendum.startDate)} – ${UI.formatDate(referendum.endDate)}</p>
      </div>
    </div>`;

  if (referendum.status !== 'ACTIVE') {
    content.innerHTML = header + '<div class="alert alert-info">Ez a népszavazás jelenleg nem aktív, így nem lehet szavazni.</div>';
    return;
  }

  if (!user) {
    content.innerHTML =
      header +
      `<div class="alert alert-info"><a href="/login.html?next=${encodeURIComponent(window.location.pathname + window.location.search)}">Jelentkezz be</a> a szavazáshoz.</div>`;
    return;
  }

  if (voteStatus.hasVoted) {
    content.innerHTML = header + '<div class="alert alert-success">A szavazatodat már leadtad.</div>';
    return;
  }

  content.innerHTML =
    header +
    `<div id="option-list">${referendum.options
      .map((o) => `<div class="candidate-choice" data-id="${o.id}"><strong>${UI.escapeHtml(o.label)}</strong></div>`)
      .join('')}</div>
     <div id="vote-alert"></div>
     <button class="btn" id="submit-vote" disabled>Szavazat leadása</button>`;

  const listEl = document.getElementById('option-list');
  const submitBtn = document.getElementById('submit-vote');
  let selectedId = null;

  listEl.addEventListener('click', (e) => {
    const choice = e.target.closest('.candidate-choice');
    if (!choice) return;
    listEl.querySelectorAll('.candidate-choice').forEach((el) => el.classList.remove('selected'));
    choice.classList.add('selected');
    selectedId = choice.dataset.id;
    submitBtn.disabled = false;
  });

  submitBtn.addEventListener('click', async () => {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Feldolgozás...';
    try {
      await Api.post(`/api/referendums/${referendumId}/vote`, { optionId: selectedId });
      UI.alertBox('#vote-alert', 'Szavazatod sikeresen leadva!', 'success');
      setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      UI.alertBox('#vote-alert', err.message, 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Szavazat leadása';
    }
  });
})();
