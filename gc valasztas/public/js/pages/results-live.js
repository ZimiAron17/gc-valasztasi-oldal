(function initResultsLive() {
  const container = document.getElementById('results-container');
  let charts = [];
  let firstLoad = true;

  async function refresh() {
    try {
      const data = await Api.get('/api/results/current');
      renderAll(data.elections, data.referendums);
      UI.clearAlert('#alert-container');
    } catch (err) {
      if (firstLoad) {
        container.innerHTML = '';
      }
      UI.alertBox('#alert-container', err.message, 'error');
    }
    firstLoad = false;
  }

  function renderAll(electionResults, referendumResults) {
    charts.forEach((c) => c.destroy());
    charts = [];

    if (electionResults.length === 0 && referendumResults.length === 0) {
      container.innerHTML = '<div class="empty-state">Jelenleg nincs aktív választás vagy népszavazás.</div>';
      return;
    }

    container.innerHTML = [...electionResults, ...referendumResults]
      .map((_, i) => `<div class="chart-wrap"><h2 id="title-${i}"></h2><canvas id="chart-${i}"></canvas><div id="legend-${i}"></div></div>`)
      .join('');

    let idx = 0;
    for (const { election, results } of electionResults) {
      renderElectionChart(idx, election, results);
      idx++;
    }
    for (const { referendum, results } of referendumResults) {
      renderReferendumChart(idx, referendum, results);
      idx++;
    }
  }

  function renderElectionChart(i, election, results) {
    document.getElementById(`title-${i}`).textContent = `${election.title} (${election.type === 'PRESIDENTIAL' ? 'Elnökválasztás' : 'Normál választás'})`;

    const isPresidential = election.type === 'PRESIDENTIAL';
    const values = isPresidential ? results.map((r) => r.score) : results.map((r) => r.votes);

    const ctx = document.getElementById(`chart-${i}`);
    const chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: results.map((r) => r.candidateName),
        datasets: [
          {
            label: isPresidential ? 'Összesített pontszám' : 'Szavazatok',
            data: values,
            backgroundColor: results.map((r) => r.partyColor),
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const r = results[ctx.dataIndex];
                return isPresidential
                  ? ` ${r.partyName}: ${r.score.toFixed(2)} pont (${r.percentage}%) — A: ${r.votesListA}, B: ${r.votesListB}`
                  : ` ${r.partyName}: ${r.votes} szavazat (${r.percentage}%)`;
              },
            },
          },
        },
        scales: { y: { beginAtZero: true } },
      },
    });
    charts.push(chart);

    document.getElementById(`legend-${i}`).innerHTML = results
      .map(
        (r) =>
          `<span style="margin-right:1rem;">${r.partyLogo ? `<img class="party-logo" src="${r.partyLogo}" alt="">` : `<span class="color-dot" style="background:${r.partyColor}"></span>`}${UI.escapeHtml(r.partyName)}</span>`,
      )
      .join('');
  }

  function renderReferendumChart(i, referendum, results) {
    document.getElementById(`title-${i}`).textContent = `${referendum.title} (Népszavazás)`;

    const colors = results.map((r) => UI.randomColor(r.optionId));
    const ctx = document.getElementById(`chart-${i}`);
    const chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: results.map((r) => r.label),
        datasets: [{ label: 'Szavazatok', data: results.map((r) => r.votes), backgroundColor: colors, borderRadius: 6 }],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const r = results[ctx.dataIndex];
                return ` ${r.label}: ${r.votes} szavazat (${r.percentage}%)`;
              },
            },
          },
        },
        scales: { y: { beginAtZero: true } },
      },
    });
    charts.push(chart);
    document.getElementById(`legend-${i}`).innerHTML = '';
  }

  refresh();
  setInterval(refresh, 5000);
})();
