const STATUS_LABEL = { UPCOMING: 'Még nem kezdődött el', ACTIVE: 'Aktív', CLOSED: 'Lezárt', ARCHIVED: 'Archivált' };

(async function initVoteElection() {
  const electionId = new URLSearchParams(window.location.search).get('id');
  const content = document.getElementById('content');
  if (!electionId) {
    content.innerHTML = '<div class="alert alert-error">Hiányzó választás azonosító.</div>';
    return;
  }

  let election;
  try {
    election = await Api.get(`/api/elections/${electionId}`);
  } catch (err) {
    content.innerHTML = `<div class="alert alert-error">${UI.escapeHtml(err.message)}</div>`;
    return;
  }

  const user = await Auth.getCurrentUser();
  let voteStatus = { hasVotedSingle: false, hasVotedListA: false, hasVotedListB: false };
  if (user) {
    try {
      voteStatus = await Api.get(`/api/vote/status/${electionId}`);
    } catch {
      // ignore — treat as not voted yet
    }
  }

  render(election, user, voteStatus);

  function render(election, user, voteStatus) {
    const header = `
      <div class="page-header">
        <div>
          <span class="badge ${badgeClass(election.status)}">${STATUS_LABEL[election.status]}</span>
          <h1>${UI.escapeHtml(election.title)}</h1>
          <p class="muted">${UI.escapeHtml(election.description || '')}</p>
          <p class="muted">${UI.formatDate(election.startDate)} – ${UI.formatDate(election.endDate)}</p>
        </div>
      </div>`;

    if (election.candidates.length === 0) {
      content.innerHTML = header + '<div class="empty-state">Ehhez a választáshoz még nincsenek jelöltek.</div>';
      return;
    }

    if (election.status !== 'ACTIVE') {
      content.innerHTML =
        header +
        `<div class="alert alert-info">Ez a választás jelenleg nem aktív, így nem lehet szavazni.</div>` +
        renderCandidateList(election.candidates, null, false);
      return;
    }

    if (!user) {
      content.innerHTML =
        header +
        `<div class="alert alert-info"><a href="/login.html?next=${encodeURIComponent(window.location.pathname + window.location.search)}">Jelentkezz be</a> a szavazáshoz.</div>` +
        renderCandidateList(election.candidates, null, false);
      return;
    }

    if (election.type === 'PRESIDENTIAL') {
      content.innerHTML = header + renderPresidential(election, user, voteStatus);
      wirePresidential(election);
    } else {
      content.innerHTML = header + renderStandard(election, user, voteStatus);
      wireStandard(election);
    }
  }

  function badgeClass(status) {
    return { UPCOMING: 'badge-upcoming', ACTIVE: 'badge-active', CLOSED: 'badge-closed', ARCHIVED: 'badge-archived' }[status];
  }

  function renderCandidateList(candidates) {
    return `<div>${candidates
      .map(
        (c) => `<div class="candidate-choice" data-id="${c.id}">
          ${c.partyLogo ? `<img class="party-logo" src="${c.partyLogo}" alt="">` : ''}
          <div>
            <strong>${UI.escapeHtml(c.candidateName)}</strong>
            <div class="muted"><span class="color-dot" style="background:${c.partyColor}"></span>${UI.escapeHtml(c.partyName)}</div>
          </div>
        </div>`,
      )
      .join('')}</div>`;
  }

  function renderStandard(election, user, voteStatus) {
    if (voteStatus.hasVotedSingle) {
      return '<div class="alert alert-success">A szavazatodat már leadtad.</div>';
    }
    return (
      `<div id="candidate-list">${election.candidates
        .map((c) => candidateChoiceHtml(c, user))
        .join('')}</div>` +
      `<div id="vote-alert"></div>` +
      `<button class="btn" id="submit-vote" disabled>Szavazat leadása</button>`
    );
  }

  function candidateChoiceHtml(c, user) {
    const isSelf = user && c.userId === user.id;
    return `<div class="candidate-choice${isSelf ? ' candidate-choice-disabled' : ''}" data-id="${c.id}" data-self="${isSelf}">
      ${c.partyLogo ? `<img class="party-logo" src="${c.partyLogo}" alt="">` : ''}
      <div>
        <strong>${UI.escapeHtml(c.candidateName)}</strong>
        <div class="muted"><span class="color-dot" style="background:${c.partyColor}"></span>${UI.escapeHtml(c.partyName)}</div>
        ${isSelf ? '<div class="muted">Jelöltként nem szavazhatsz saját magadra.</div>' : ''}
      </div>
    </div>`;
  }

  function wireStandard(election) {
    const listEl = document.getElementById('candidate-list');
    const submitBtn = document.getElementById('submit-vote');
    if (!listEl) return;
    let selectedId = null;

    listEl.addEventListener('click', (e) => {
      const choice = e.target.closest('.candidate-choice');
      if (!choice || choice.dataset.self === 'true') return;
      listEl.querySelectorAll('.candidate-choice').forEach((el) => el.classList.remove('selected'));
      choice.classList.add('selected');
      selectedId = choice.dataset.id;
      submitBtn.disabled = false;
    });

    submitBtn.addEventListener('click', async () => {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Feldolgozás...';
      try {
        await Api.post('/api/vote', { electionId: election.id, candidateId: selectedId });
        UI.alertBox('#vote-alert', 'Szavazatod sikeresen leadva!', 'success');
        setTimeout(() => window.location.reload(), 1200);
      } catch (err) {
        UI.alertBox('#vote-alert', err.message, 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Szavazat leadása';
      }
    });
  }

  function renderPresidential(election, user, voteStatus) {
    const info = `<div class="alert alert-info">Elnökválasztás: mindkét listán szavazhatsz. Lista A szorzó: x${election.multiplierListA}, Lista B szorzó: x${election.multiplierListB}.</div>`;
    return (
      info +
      `<div class="field-row">
        <div>
          <h2>Lista A</h2>
          ${
            voteStatus.hasVotedListA
              ? '<div class="alert alert-success">Erre a listára már szavaztál.</div>'
              : `<div id="list-a">${election.candidates.map((c) => candidateChoiceHtml(c, user)).join('')}</div>
                 <div id="alert-a"></div>
                 <button class="btn" id="submit-a" disabled>Szavazat leadása (A lista)</button>`
          }
        </div>
        <div>
          <h2>Lista B</h2>
          ${
            voteStatus.hasVotedListB
              ? '<div class="alert alert-success">Erre a listára már szavaztál.</div>'
              : `<div id="list-b">${election.candidates.map((c) => candidateChoiceHtml(c, user)).join('')}</div>
                 <div id="alert-b"></div>
                 <button class="btn" id="submit-b" disabled>Szavazat leadása (B lista)</button>`
          }
        </div>
      </div>`
    );
  }

  function wirePresidential(election) {
    wireList('list-a', 'submit-a', 'alert-a', 'A');
    wireList('list-b', 'submit-b', 'alert-b', 'B');

    function wireList(listId, btnId, alertId, list) {
      const listEl = document.getElementById(listId);
      const submitBtn = document.getElementById(btnId);
      if (!listEl || !submitBtn) return;
      let selectedId = null;

      listEl.addEventListener('click', (e) => {
        const choice = e.target.closest('.candidate-choice');
        if (!choice || choice.dataset.self === 'true') return;
        listEl.querySelectorAll('.candidate-choice').forEach((el) => el.classList.remove('selected'));
        choice.classList.add('selected');
        selectedId = choice.dataset.id;
        submitBtn.disabled = false;
      });

      submitBtn.addEventListener('click', async () => {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Feldolgozás...';
        try {
          await Api.post('/api/vote', { electionId: election.id, candidateId: selectedId, list });
          UI.alertBox(`#${alertId}`, 'Szavazatod sikeresen leadva!', 'success');
          setTimeout(() => window.location.reload(), 1200);
        } catch (err) {
          UI.alertBox(`#${alertId}`, err.message, 'error');
          submitBtn.disabled = false;
          submitBtn.textContent = `Szavazat leadása (${list} lista)`;
        }
      });
    }
  }
})();
