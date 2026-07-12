const REQ_STATUS_LABEL = { PENDING: 'Elbírálás alatt', APPROVED: 'Elfogadva', REJECTED: 'Elutasítva' };

(async function initCandidateApply() {
  const user = await Auth.requirePasswordChanged();
  if (!user) return;

  const formContainer = document.getElementById('form-container');

  let elections;
  try {
    elections = (await Api.get('/api/elections')).filter((e) => e.status === 'UPCOMING');
  } catch (err) {
    UI.alertBox('#alert-container', err.message, 'error');
    return;
  }

  if (elections.length === 0) {
    formContainer.innerHTML = '<div class="empty-state">Jelenleg nincs olyan választás, amelyre jelentkezni lehetne (a jelentkezés csak a kezdés előtt lehetséges).</div>';
  } else {
    formContainer.innerHTML = `
      <form class="form" id="apply-form">
        <div class="field">
          <label for="election">Választás</label>
          <select id="election" required>
            ${elections.map((e) => `<option value="${e.id}">${UI.escapeHtml(e.title)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="partyName">Párt neve</label>
          <input type="text" id="partyName" required maxlength="150">
        </div>
        <div class="field">
          <label for="partyColor">Párt színe</label>
          <input type="color" id="partyColor" value="#1D4ED8">
        </div>
        <div class="field">
          <label>Párt logója (opcionális)</label>
          <div class="dropzone" id="dropzone">Húzd ide a képet, vagy kattints a tallózáshoz</div>
          <input type="file" id="partyLogo" accept="image/png,image/jpeg,image/webp,image/svg+xml" style="display:none;">
        </div>
        <button type="submit" class="btn" id="apply-submit">Jelentkezés beküldése</button>
      </form>`;

    wireDropzone();
    document.getElementById('apply-form').addEventListener('submit', onSubmit);
  }

  loadMyRequests();

  function wireDropzone() {
    const zone = document.getElementById('dropzone');
    const input = document.getElementById('partyLogo');
    zone.addEventListener('click', () => input.click());
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('dragover');
    });
    zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('dragover');
      if (e.dataTransfer.files[0]) {
        input.files = e.dataTransfer.files;
        showPreview(e.dataTransfer.files[0]);
      }
    });
    input.addEventListener('change', () => {
      if (input.files[0]) showPreview(input.files[0]);
    });
    function showPreview(file) {
      const reader = new FileReader();
      reader.onload = () => {
        zone.innerHTML = `<img src="${reader.result}" alt="Előnézet">`;
      };
      reader.readAsDataURL(file);
    }
  }

  async function onSubmit(e) {
    e.preventDefault();
    UI.clearAlert('#alert-container');
    const btn = document.getElementById('apply-submit');
    btn.disabled = true;
    btn.textContent = 'Küldés...';

    try {
      const formData = new FormData();
      formData.append('electionId', document.getElementById('election').value);
      formData.append('partyName', document.getElementById('partyName').value);
      formData.append('partyColor', document.getElementById('partyColor').value);
      const logoFile = document.getElementById('partyLogo').files[0];
      if (logoFile) formData.append('partyLogo', logoFile);

      await Api.post('/api/candidate-request', formData, { isForm: true });
      UI.alertBox('#alert-container', 'Jelentkezésed beküldve, elbírálásra vár.', 'success');
      e.target.reset();
      loadMyRequests();
    } catch (err) {
      UI.alertBox('#alert-container', err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Jelentkezés beküldése';
    }
  }

  async function loadMyRequests() {
    const table = document.getElementById('my-requests-table');
    try {
      const requests = await Api.get('/api/candidate-request');
      if (requests.length === 0) {
        table.innerHTML = '<tr><td class="muted">Még nincs jelentkezésed.</td></tr>';
        return;
      }
      table.innerHTML =
        '<tr><th>Választás</th><th>Párt</th><th>Állapot</th><th>Beküldve</th></tr>' +
        requests
          .map(
            (r) => `<tr>
              <td>${UI.escapeHtml(r.election.title)}</td>
              <td><span class="color-dot" style="background:${r.partyColor}"></span>${UI.escapeHtml(r.partyName)}</td>
              <td>${REQ_STATUS_LABEL[r.status]}</td>
              <td>${UI.formatDate(r.createdAt)}</td>
            </tr>`,
          )
          .join('');
    } catch (err) {
      table.innerHTML = `<tr><td class="alert alert-error">${UI.escapeHtml(err.message)}</td></tr>`;
    }
  }
})();
