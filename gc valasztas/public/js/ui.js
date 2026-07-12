// Minimal shared UI helpers (no framework): inline alert banners, a
// confirm-before-delete modal, and date formatting used across pages.
const UI = (() => {
  function alertBox(container, message, type = 'error') {
    if (typeof container === 'string') container = document.querySelector(container);
    if (!container) return;
    container.innerHTML = '';
    const box = document.createElement('div');
    box.className = `alert alert-${type}`;
    box.textContent = message;
    container.appendChild(box);
  }

  function clearAlert(container) {
    if (typeof container === 'string') container = document.querySelector(container);
    if (container) container.innerHTML = '';
  }

  function formatDate(value) {
    return new Date(value).toLocaleString('hu-HU');
  }

  function formatDateOnly(value) {
    return new Date(value).toLocaleDateString('hu-HU');
  }

  // Returns a Promise<boolean> resolved once the user picks confirm/cancel.
  function confirmModal(title, message) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      overlay.innerHTML = `
        <div class="modal-box">
          <h3>${escapeHtml(title)}</h3>
          <p>${escapeHtml(message)}</p>
          <div class="modal-actions">
            <button type="button" class="btn btn-secondary" data-action="cancel">Mégse</button>
            <button type="button" class="btn btn-danger" data-action="confirm">Törlés</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);

      overlay.addEventListener('click', (e) => {
        const action = e.target.dataset?.action;
        if (action === 'confirm') {
          resolve(true);
          overlay.remove();
        } else if (action === 'cancel' || e.target === overlay) {
          resolve(false);
          overlay.remove();
        }
      });
    });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function randomColor(seed) {
    // Deterministic-ish pastel color from a string seed, used for referendum
    // bars that don't have an admin-assigned party color.
    let hash = 0;
    for (let i = 0; i < seed.length; i++) hash = seed.charCodeAt(i) + ((hash << 5) - hash);
    const hue = Math.abs(hash) % 360;
    return `hsl(${hue}, 65%, 55%)`;
  }

  return { alertBox, clearAlert, formatDate, formatDateOnly, confirmModal, escapeHtml, randomColor };
})();
