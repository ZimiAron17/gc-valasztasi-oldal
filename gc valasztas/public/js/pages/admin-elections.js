const EL_STATUS_LABEL = { UPCOMING: 'Még nem kezdődött el', ACTIVE: 'Aktív', CLOSED: 'Lezárt', ARCHIVED: 'Archivált' };

(async function initAdminElections() {
  const user = await Auth.requireRole('ADMIN');
  if (!user) return;

  wireTabs();
  await LiveElections.load();
  await Referendums.load();
  await HistoryElections.load();

  function wireTabs() {
    document.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach((p) => (p.style.display = 'none'));
        tab.classList.add('active');
        document.getElementById(`tab-${tab.dataset.tab}`).style.display = 'block';
      });
    });
  }
})();

// ---------------- Live elections (STANDARD / PRESIDENTIAL) ----------------
const LiveElections = (() => {
  let elections = [];

  async function load() {
    const panel = document.getElementById('tab-live');
    try {
      elections = await Api.get('/api/elections');
    } catch (err) {
      panel.innerHTML = `<div class="alert alert-error">${UI.escapeHtml(err.message)}</div>`;
      return;
    }
    render();
  }

  function render() {
    const panel = document.getElementById('tab-live');
    panel.innerHTML = `
      <button class="btn" id="new-election-btn">+ Új választás</button>
      <div id="election-form-area"></div>
      <div class="card-grid" id="election-list"></div>`;

    document.getElementById('new-election-btn').addEventListener('click', () => showForm());
    document.getElementById('election-list').innerHTML = elections.map(electionCard).join('') || '<div class="empty-state">Nincs választás.</div>';

    elections.forEach((e) => {
      const el = document.getElementById(`edit-${e.id}`);
      if (el) el.addEventListener('click', () => showForm(e));
      const del = document.getElementById(`delete-${e.id}`);
      if (del) del.addEventListener('click', () => onDelete(e));
      const manage = document.getElementById(`manage-${e.id}`);
      if (manage) manage.addEventListener('click', () => showCandidateManager(e));
    });
  }

  function electionCard(e) {
    return `<div class="card">
      <span class="badge ${{ UPCOMING: 'badge-upcoming', ACTIVE: 'badge-active', CLOSED: 'badge-closed', ARCHIVED: 'badge-archived' }[e.status]}">${EL_STATUS_LABEL[e.status]}</span>
      <h3>${UI.escapeHtml(e.title)}</h3>
      <p class="muted">${e.type === 'PRESIDENTIAL' ? 'Elnökválasztás' : 'Normál választás'} · ${e.candidates.length} jelölt</p>
      <p class="muted">${UI.formatDate(e.startDate)} – ${UI.formatDate(e.endDate)}</p>
      <div class="btn-row">
        <button class="btn btn-secondary" id="edit-${e.id}">Szerkesztés</button>
        <button class="btn btn-secondary" id="manage-${e.id}">Jelöltek</button>
        <button class="btn btn-danger" id="delete-${e.id}">Törlés</button>
      </div>
    </div>`;
  }

  function showForm(existing) {
    const area = document.getElementById('election-form-area');
    const isPresidential = existing?.type === 'PRESIDENTIAL';
    area.innerHTML = `
      <form class="form form-wide" id="election-form">
        <h2>${existing ? 'Választás szerkesztése' : 'Új választás'}</h2>
        <div class="field">
          <label>Választás neve</label>
          <input type="text" id="ef-title" required value="${existing ? UI.escapeHtml(existing.title) : ''}">
        </div>
        <div class="field">
          <label>Leírás</label>
          <textarea id="ef-description" rows="2">${existing ? UI.escapeHtml(existing.description || '') : ''}</textarea>
        </div>
        <div class="field-row">
          <div class="field">
            <label>Kezdés</label>
            <input type="datetime-local" id="ef-start" required value="${existing ? toLocalInput(existing.startDate) : ''}">
          </div>
          <div class="field">
            <label>Befejezés</label>
            <input type="datetime-local" id="ef-end" required value="${existing ? toLocalInput(existing.endDate) : ''}">
          </div>
        </div>
        ${
          existing
            ? ''
            : `<div class="field">
                <label>Választási rendszer</label>
                <select id="ef-type">
                  <option value="STANDARD">Normál választás</option>
                  <option value="PRESIDENTIAL">Elnökválasztás (két lista, szorzókkal)</option>
                </select>
              </div>`
        }
        <div class="field-row" id="ef-multipliers" style="${existing && !isPresidential ? 'display:none;' : ''}">
          <div class="field">
            <label>Lista A szorzó</label>
            <input type="number" step="0.1" id="ef-mult-a" value="${existing?.multiplierListA ?? 4}">
          </div>
          <div class="field">
            <label>Lista B szorzó</label>
            <input type="number" step="0.1" id="ef-mult-b" value="${existing?.multiplierListB ?? 1}">
          </div>
        </div>
        <div class="btn-row">
          <button type="submit" class="btn">Mentés</button>
          <button type="button" class="btn btn-secondary" id="ef-cancel">Mégse</button>
        </div>
      </form>`;

    const typeSelect = document.getElementById('ef-type');
    if (typeSelect) {
      typeSelect.addEventListener('change', () => {
        document.getElementById('ef-multipliers').style.display = typeSelect.value === 'PRESIDENTIAL' ? 'flex' : 'none';
      });
      typeSelect.dispatchEvent(new Event('change'));
    }

    document.getElementById('ef-cancel').addEventListener('click', () => (area.innerHTML = ''));
    document.getElementById('election-form').addEventListener('submit', (e) => onSubmit(e, existing));
  }

  async function onSubmit(e, existing) {
    e.preventDefault();
    UI.clearAlert('#alert-container');
    const payload = {
      title: document.getElementById('ef-title').value,
      description: document.getElementById('ef-description').value,
      startDate: new Date(document.getElementById('ef-start').value).toISOString(),
      endDate: new Date(document.getElementById('ef-end').value).toISOString(),
      multiplierListA: Number(document.getElementById('ef-mult-a').value),
      multiplierListB: Number(document.getElementById('ef-mult-b').value),
    };
    if (!existing) payload.type = document.getElementById('ef-type').value;

    try {
      if (existing) {
        await Api.put(`/api/elections/${existing.id}`, payload);
      } else {
        await Api.post('/api/elections', payload);
      }
      document.getElementById('election-form-area').innerHTML = '';
      await load();
    } catch (err) {
      UI.alertBox('#alert-container', err.message, 'error');
    }
  }

  async function onDelete(e) {
    const confirmed = await UI.confirmModal('Választás törlése', `Biztosan törlöd a(z) "${e.title}" választást?`);
    if (!confirmed) return;
    try {
      await Api.delete(`/api/elections/${e.id}`);
      await load();
    } catch (err) {
      UI.alertBox('#alert-container', err.message, 'error');
    }
  }

  function showCandidateManager(election) {
    const area = document.getElementById('election-form-area');
    area.innerHTML = `
      <div class="card">
        <h2>Jelöltek — ${UI.escapeHtml(election.title)}</h2>
        <table class="table" id="candidate-table"></table>
        <h3>Új jelölt hozzáadása</h3>
        <form id="candidate-form">
          <div class="field-row">
            <div class="field">
              <label>Jelölt neve</label>
              <input type="text" id="cf-name" required>
            </div>
            <div class="field">
              <label>Párt neve</label>
              <input type="text" id="cf-party" required>
            </div>
            <div class="field">
              <label>Párt színe</label>
              <input type="color" id="cf-color" value="#1D4ED8">
            </div>
          </div>
          <div class="field">
            <label>Párt logója (opcionális)</label>
            <input type="file" id="cf-logo" accept="image/png,image/jpeg,image/webp,image/svg+xml">
          </div>
          <button type="submit" class="btn">Jelölt hozzáadása</button>
        </form>
        <button type="button" class="btn btn-secondary" id="candidate-manager-close" style="margin-top:1rem;">Bezárás</button>
      </div>`;

    renderCandidateTable(election);
    document.getElementById('candidate-manager-close').addEventListener('click', () => (area.innerHTML = ''));
    document.getElementById('candidate-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const formData = new FormData();
        formData.append('candidateName', document.getElementById('cf-name').value);
        formData.append('partyName', document.getElementById('cf-party').value);
        formData.append('partyColor', document.getElementById('cf-color').value);
        const logo = document.getElementById('cf-logo').files[0];
        if (logo) formData.append('partyLogo', logo);
        await Api.post(`/api/elections/${election.id}/candidates`, formData, { isForm: true });
        const refreshed = await Api.get(`/api/elections/${election.id}`);
        election = refreshed;
        renderCandidateTable(election);
        document.getElementById('candidate-form').reset();
        await load();
      } catch (err) {
        UI.alertBox('#alert-container', err.message, 'error');
      }
    });

    function renderCandidateTable(el) {
      const table = document.getElementById('candidate-table');
      table.innerHTML =
        '<tr><th>Jelölt</th><th>Párt</th><th></th></tr>' +
        (el.candidates.length === 0
          ? '<tr><td class="muted">Nincs jelölt.</td></tr>'
          : el.candidates
              .map(
                (c) => `<tr>
                  <td>${UI.escapeHtml(c.candidateName)}</td>
                  <td>${c.partyLogo ? `<img class="party-logo" src="${c.partyLogo}" alt="">` : `<span class="color-dot" style="background:${c.partyColor}"></span>`}${UI.escapeHtml(c.partyName)}</td>
                  <td><button type="button" class="btn btn-danger" data-remove="${c.id}">Törlés</button></td>
                </tr>`,
              )
              .join(''));

      table.querySelectorAll('[data-remove]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const confirmed = await UI.confirmModal('Jelölt törlése', 'Biztosan törlöd ezt a jelöltet?');
          if (!confirmed) return;
          await Api.delete(`/api/elections/${el.id}/candidates/${btn.dataset.remove}`);
          const refreshed = await Api.get(`/api/elections/${el.id}`);
          renderCandidateTable(refreshed);
          await load();
        });
      });
    }
  }

  function toLocalInput(value) {
    const d = new Date(value);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  return { load };
})();

// ---------------- Referendums ----------------
const Referendums = (() => {
  let referendums = [];

  async function load() {
    const panel = document.getElementById('tab-referendum');
    try {
      referendums = await Api.get('/api/referendums');
    } catch (err) {
      panel.innerHTML = `<div class="alert alert-error">${UI.escapeHtml(err.message)}</div>`;
      return;
    }
    render();
  }

  function render() {
    const panel = document.getElementById('tab-referendum');
    panel.innerHTML = `
      <button class="btn" id="new-referendum-btn">+ Új népszavazás</button>
      <div id="referendum-form-area"></div>
      <div class="card-grid" id="referendum-list"></div>`;

    document.getElementById('new-referendum-btn').addEventListener('click', () => showForm());
    document.getElementById('referendum-list').innerHTML =
      referendums.map(referendumCard).join('') || '<div class="empty-state">Nincs népszavazás.</div>';

    referendums.forEach((r) => {
      document.getElementById(`ref-delete-${r.id}`)?.addEventListener('click', () => onDelete(r));
    });
  }

  function referendumCard(r) {
    return `<div class="card">
      <span class="badge ${{ UPCOMING: 'badge-upcoming', ACTIVE: 'badge-active', CLOSED: 'badge-closed', ARCHIVED: 'badge-archived' }[r.status]}">${EL_STATUS_LABEL[r.status]}</span>
      <h3>${UI.escapeHtml(r.title)}</h3>
      <p class="muted">${r.options.length} válaszlehetőség</p>
      <p class="muted">${UI.formatDate(r.startDate)} – ${UI.formatDate(r.endDate)}</p>
      <div class="btn-row">
        <button class="btn btn-danger" id="ref-delete-${r.id}">Törlés</button>
      </div>
    </div>`;
  }

  function showForm() {
    const area = document.getElementById('referendum-form-area');
    area.innerHTML = `
      <form class="form form-wide" id="referendum-form">
        <h2>Új népszavazás</h2>
        <div class="field">
          <label>Kérdés</label>
          <input type="text" id="rf-title" required>
        </div>
        <div class="field">
          <label>Leírás</label>
          <textarea id="rf-description" rows="2"></textarea>
        </div>
        <div class="field-row">
          <div class="field">
            <label>Kezdés</label>
            <input type="datetime-local" id="rf-start" required>
          </div>
          <div class="field">
            <label>Befejezés</label>
            <input type="datetime-local" id="rf-end" required>
          </div>
        </div>
        <div class="field">
          <label>Válaszlehetőségek (soronként egy)</label>
          <textarea id="rf-options" rows="4" placeholder="Igen&#10;Nem" required></textarea>
        </div>
        <div class="btn-row">
          <button type="submit" class="btn">Mentés</button>
          <button type="button" class="btn btn-secondary" id="rf-cancel">Mégse</button>
        </div>
      </form>`;

    document.getElementById('rf-cancel').addEventListener('click', () => (area.innerHTML = ''));
    document.getElementById('referendum-form').addEventListener('submit', onSubmit);
  }

  async function onSubmit(e) {
    e.preventDefault();
    UI.clearAlert('#alert-container');
    const options = document
      .getElementById('rf-options')
      .value.split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await Api.post('/api/referendums', {
        title: document.getElementById('rf-title').value,
        description: document.getElementById('rf-description').value,
        startDate: new Date(document.getElementById('rf-start').value).toISOString(),
        endDate: new Date(document.getElementById('rf-end').value).toISOString(),
        options,
      });
      document.getElementById('referendum-form-area').innerHTML = '';
      await load();
    } catch (err) {
      UI.alertBox('#alert-container', err.message, 'error');
    }
  }

  async function onDelete(r) {
    const confirmed = await UI.confirmModal('Népszavazás törlése', `Biztosan törlöd a(z) "${r.title}" népszavazást?`);
    if (!confirmed) return;
    try {
      await Api.delete(`/api/referendums/${r.id}`);
      await load();
    } catch (err) {
      UI.alertBox('#alert-container', err.message, 'error');
    }
  }

  return { load };
})();

// ---------------- Historical (manually recorded) elections ----------------
const HistoryElections = (() => {
  let items = [];
  let candidateRows = [];

  async function load() {
    const panel = document.getElementById('tab-history');
    try {
      items = await Api.get('/api/archived-elections');
    } catch (err) {
      panel.innerHTML = `<div class="alert alert-error">${UI.escapeHtml(err.message)}</div>`;
      return;
    }
    render();
  }

  function render() {
    const panel = document.getElementById('tab-history');
    panel.innerHTML = `
      <button class="btn" id="new-history-btn">+ Új korábbi választás</button>
      <div id="history-form-area"></div>
      <div class="card-grid" id="history-list"></div>`;

    document.getElementById('new-history-btn').addEventListener('click', () => showForm());
    document.getElementById('history-list').innerHTML = items.map(historyCard).join('') || '<div class="empty-state">Nincs rögzített korábbi választás.</div>';

    items.forEach((i) => {
      document.getElementById(`hist-delete-${i.id}`)?.addEventListener('click', () => onDelete(i));
    });
  }

  function historyCard(i) {
    return `<div class="card">
      <h3>${UI.escapeHtml(i.title)}</h3>
      <p class="muted">${i.type === 'PRESIDENTIAL' ? 'Elnökválasztás' : 'Normál választás'}</p>
      <p class="muted">${UI.formatDateOnly(i.electionDate)}</p>
      <div class="btn-row">
        <button class="btn btn-danger" id="hist-delete-${i.id}">Törlés</button>
      </div>
    </div>`;
  }

  function showForm() {
    candidateRows = [{ candidateName: '', partyName: '', partyColor: '#1D4ED8', voteCountA: 0, voteCountB: 0 }];
    const area = document.getElementById('history-form-area');
    area.innerHTML = `
      <form class="form form-wide" id="history-form">
        <h2>Új korábbi választás</h2>
        <div class="field-row">
          <div class="field">
            <label>Választás neve</label>
            <input type="text" id="hf-title" required>
          </div>
          <div class="field">
            <label>Dátum</label>
            <input type="date" id="hf-date" required>
          </div>
        </div>
        <div class="field">
          <label>Leírás</label>
          <textarea id="hf-description" rows="2"></textarea>
        </div>
        <div class="field">
          <label>Típus</label>
          <select id="hf-type">
            <option value="STANDARD">Normál választás</option>
            <option value="PRESIDENTIAL">Elnökválasztás</option>
          </select>
        </div>
        <div class="field-row" id="hf-multipliers" style="display:none;">
          <div class="field">
            <label>Lista A szorzó</label>
            <input type="number" step="0.1" id="hf-mult-a" value="4">
          </div>
          <div class="field">
            <label>Lista B szorzó</label>
            <input type="number" step="0.1" id="hf-mult-b" value="1">
          </div>
        </div>

        <h3>Jelöltek</h3>
        <div id="hf-candidates"></div>
        <button type="button" class="btn btn-secondary" id="hf-add-candidate">+ Jelölt hozzáadása</button>

        <div class="btn-row" style="margin-top:1rem;">
          <button type="submit" class="btn">Mentés</button>
          <button type="button" class="btn btn-secondary" id="hf-cancel">Mégse</button>
        </div>
      </form>`;

    const typeSelect = document.getElementById('hf-type');
    typeSelect.addEventListener('change', () => {
      document.getElementById('hf-multipliers').style.display = typeSelect.value === 'PRESIDENTIAL' ? 'flex' : 'none';
      renderCandidateRows();
    });

    document.getElementById('hf-add-candidate').addEventListener('click', () => {
      candidateRows.push({ candidateName: '', partyName: '', partyColor: '#1D4ED8', voteCountA: 0, voteCountB: 0 });
      renderCandidateRows();
    });
    document.getElementById('hf-cancel').addEventListener('click', () => (area.innerHTML = ''));
    document.getElementById('history-form').addEventListener('submit', onSubmit);

    renderCandidateRows();
  }

  function renderCandidateRows() {
    const isPresidential = document.getElementById('hf-type').value === 'PRESIDENTIAL';
    const container = document.getElementById('hf-candidates');
    container.innerHTML = candidateRows
      .map(
        (row, i) => `<div class="field-row" data-row="${i}">
          <div class="field"><label>Jelölt neve</label><input type="text" class="hc-name" value="${UI.escapeHtml(row.candidateName)}" required></div>
          <div class="field"><label>Párt neve</label><input type="text" class="hc-party" value="${UI.escapeHtml(row.partyName)}" required></div>
          <div class="field"><label>Párt színe</label><input type="color" class="hc-color" value="${row.partyColor}"></div>
          <div class="field"><label>${isPresidential ? 'A lista szavazatok' : 'Szavazatok száma'}</label><input type="number" min="0" class="hc-votes-a" value="${row.voteCountA}" required></div>
          ${isPresidential ? `<div class="field"><label>B lista szavazatok</label><input type="number" min="0" class="hc-votes-b" value="${row.voteCountB}" required></div>` : ''}
          ${candidateRows.length > 1 ? `<button type="button" class="btn btn-danger" data-remove-row="${i}">Eltávolítás</button>` : ''}
        </div>`,
      )
      .join('');

    container.querySelectorAll('[data-remove-row]').forEach((btn) => {
      btn.addEventListener('click', () => {
        candidateRows.splice(Number(btn.dataset.removeRow), 1);
        renderCandidateRows();
      });
    });
  }

  function collectCandidateRows() {
    const isPresidential = document.getElementById('hf-type').value === 'PRESIDENTIAL';
    return Array.from(document.querySelectorAll('#hf-candidates [data-row]')).map((rowEl) => ({
      candidateName: rowEl.querySelector('.hc-name').value,
      partyName: rowEl.querySelector('.hc-party').value,
      partyColor: rowEl.querySelector('.hc-color').value,
      voteCountA: Number(rowEl.querySelector('.hc-votes-a').value),
      voteCountB: isPresidential ? Number(rowEl.querySelector('.hc-votes-b').value) : 0,
    }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    UI.clearAlert('#alert-container');

    try {
      await Api.post('/api/archived-elections', {
        title: document.getElementById('hf-title').value,
        description: document.getElementById('hf-description').value,
        electionDate: new Date(document.getElementById('hf-date').value).toISOString(),
        type: document.getElementById('hf-type').value,
        multiplierListA: Number(document.getElementById('hf-mult-a').value),
        multiplierListB: Number(document.getElementById('hf-mult-b').value),
        candidates: collectCandidateRows(),
      });
      document.getElementById('history-form-area').innerHTML = '';
      await load();
    } catch (err) {
      UI.alertBox('#alert-container', err.message, 'error');
    }
  }

  async function onDelete(item) {
    const confirmed = await UI.confirmModal('Korábbi választás törlése', `Biztosan törlöd a(z) "${item.title}" bejegyzést?`);
    if (!confirmed) return;
    try {
      await Api.delete(`/api/archived-elections/${item.id}`);
      await load();
    } catch (err) {
      UI.alertBox('#alert-container', err.message, 'error');
    }
  }

  return { load };
})();
