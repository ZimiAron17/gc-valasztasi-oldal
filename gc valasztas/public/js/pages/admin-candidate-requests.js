const REQ_STATUS_LABEL = { PENDING: 'Elbírálás alatt', APPROVED: 'Elfogadva', REJECTED: 'Elutasítva' };

(async function initAdminCandidateRequests() {
  const user = await Auth.requireRole('ADMIN');
  if (!user) return;

  await loadRequests();

  async function loadRequests() {
    const table = document.getElementById('requests-table');
    try {
      const requests = await Api.get('/api/candidate-request');
      if (requests.length === 0) {
        table.innerHTML = '<tr><td class="muted">Nincs jelentkezés.</td></tr>';
        return;
      }
      table.innerHTML =
        '<tr><th>Jelentkező</th><th>Választás</th><th>Párt</th><th>Állapot</th><th>Beküldve</th><th>Művelet</th></tr>' +
        requests
          .map(
            (r) => `<tr>
              <td>${UI.escapeHtml(r.user.name)}<br><span class="muted">${UI.escapeHtml(r.user.email)}</span></td>
              <td>${UI.escapeHtml(r.election.title)}</td>
              <td>${r.partyLogo ? `<img class="party-logo" src="${r.partyLogo}" alt="">` : `<span class="color-dot" style="background:${r.partyColor}"></span>`}${UI.escapeHtml(r.partyName)}</td>
              <td>${REQ_STATUS_LABEL[r.status]}</td>
              <td>${UI.formatDate(r.createdAt)}</td>
              <td>
                ${
                  r.status === 'PENDING'
                    ? `<div class="btn-row">
                        <button class="btn" data-action="approve" data-id="${r.id}">Elfogadás</button>
                        <button class="btn btn-danger" data-action="reject" data-id="${r.id}">Elutasítás</button>
                      </div>`
                    : '<span class="muted">—</span>'
                }
              </td>
            </tr>`,
          )
          .join('');

      table.querySelectorAll('[data-action]').forEach((btn) => {
        btn.addEventListener('click', () => review(btn.dataset.id, btn.dataset.action === 'approve' ? 'APPROVED' : 'REJECTED'));
      });
    } catch (err) {
      UI.alertBox('#alert-container', err.message, 'error');
    }
  }

  async function review(id, status) {
    UI.clearAlert('#alert-container');
    try {
      await Api.patch(`/api/candidate-request/${id}`, { status });
      await loadRequests();
    } catch (err) {
      UI.alertBox('#alert-container', err.message, 'error');
    }
  }
})();
