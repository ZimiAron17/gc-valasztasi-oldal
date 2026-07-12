(async function initResultsHistoryDetail() {
  const params = new URLSearchParams(window.location.search);
  const kind = params.get('kind');
  const id = params.get('id');
  const content = document.getElementById('content');

  if (!kind || !id) {
    content.innerHTML = '<div class="alert alert-error">Hiányzó azonosító.</div>';
    return;
  }

  try {
    let title;
    let description;
    let date;
    let results;
    let isReferendum = false;

    if (kind === 'ELECTION') {
      const data = await Api.get(`/api/results/election/${id}`);
      title = data.election.title;
      description = data.election.description;
      date = data.election.endDate;
      results = data.results;
    } else if (kind === 'ARCHIVED_ELECTION') {
      const data = await Api.get(`/api/archived-elections/${id}`);
      title = data.title;
      description = data.description;
      date = data.electionDate;
      results = data.results;
    } else if (kind === 'REFERENDUM') {
      const data = await Api.get(`/api/results/referendum/${id}`);
      title = data.referendum.title;
      description = data.referendum.description;
      date = data.referendum.endDate;
      results = data.results;
      isReferendum = true;
    } else {
      content.innerHTML = '<div class="alert alert-error">Ismeretlen típus.</div>';
      return;
    }

    content.innerHTML = `
      <h1>${UI.escapeHtml(title)}</h1>
      <p class="muted">${UI.escapeHtml(description || '')}</p>
      <p class="muted">${UI.formatDateOnly(date)}</p>
      <div class="chart-wrap"><canvas id="chart"></canvas></div>
      <table class="table" id="results-table"></table>`;

    renderChart(results, isReferendum);
    renderTable(results, isReferendum);
  } catch (err) {
    content.innerHTML = `<div class="alert alert-error">${UI.escapeHtml(err.message)}</div>`;
  }

  function renderChart(results, isReferendum) {
    const ctx = document.getElementById('chart');
    if (isReferendum) {
      new Chart(ctx, {
        type: 'bar',
        data: {
          labels: results.map((r) => r.label),
          datasets: [{ label: 'Szavazatok', data: results.map((r) => r.votes), backgroundColor: results.map((r) => UI.randomColor(r.optionId)), borderRadius: 6 }],
        },
        options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } },
      });
    } else {
      const isPresidential = results[0] && 'score' in results[0];
      new Chart(ctx, {
        type: 'bar',
        data: {
          labels: results.map((r) => r.candidateName),
          datasets: [
            {
              label: isPresidential ? 'Összesített pontszám' : 'Szavazatok',
              data: results.map((r) => (isPresidential ? r.score : r.votes)),
              backgroundColor: results.map((r) => r.partyColor),
              borderRadius: 6,
            },
          ],
        },
        options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } },
      });
    }
  }

  function renderTable(results, isReferendum) {
    const table = document.getElementById('results-table');
    if (isReferendum) {
      table.innerHTML =
        '<tr><th>Válasz</th><th>Szavazatok</th><th>Százalék</th></tr>' +
        results.map((r) => `<tr><td>${UI.escapeHtml(r.label)}</td><td>${r.votes}</td><td>${r.percentage}%</td></tr>`).join('');
      return;
    }
    const isPresidential = results[0] && 'score' in results[0];
    table.innerHTML =
      `<tr><th>Jelölt</th><th>Párt</th>${isPresidential ? '<th>A lista</th><th>B lista</th><th>Pontszám</th>' : '<th>Szavazatok</th>'}<th>Százalék</th></tr>` +
      results
        .map(
          (r) => `<tr>
            <td>${UI.escapeHtml(r.candidateName)}</td>
            <td><span class="color-dot" style="background:${r.partyColor}"></span>${UI.escapeHtml(r.partyName)}</td>
            ${isPresidential ? `<td>${r.votesListA}</td><td>${r.votesListB}</td><td>${r.score.toFixed(2)}</td>` : `<td>${r.votes}</td>`}
            <td>${r.percentage}%</td>
          </tr>`,
        )
        .join('');
  }
})();
