// Shared vote-tallying logic for STANDARD and PRESIDENTIAL elections, used by
// both the live results endpoint and the archiving job so the two can never
// disagree on how a winner is computed.

// `candidates` = [{ id, candidateName, partyName, partyColor, partyLogo }]
// `votesByCandidate` = Map<candidateId, { A: number, B: number, SINGLE: number }>
function computeElectionResults(type, candidates, votesByCandidate, multiplierListA, multiplierListB) {
  const rows = candidates.map((c) => {
    const counts = votesByCandidate.get(c.id) || { SINGLE: 0, A: 0, B: 0 };
    if (type === 'PRESIDENTIAL') {
      const score = counts.A * multiplierListA + counts.B * multiplierListB;
      return {
        candidateId: c.id,
        candidateName: c.candidateName,
        partyName: c.partyName,
        partyColor: c.partyColor,
        partyLogo: c.partyLogo,
        votesListA: counts.A,
        votesListB: counts.B,
        score,
      };
    }
    return {
      candidateId: c.id,
      candidateName: c.candidateName,
      partyName: c.partyName,
      partyColor: c.partyColor,
      partyLogo: c.partyLogo,
      votes: counts.SINGLE,
    };
  });

  if (type === 'PRESIDENTIAL') {
    const totalScore = rows.reduce((sum, r) => sum + r.score, 0);
    return rows
      .map((r) => ({ ...r, percentage: totalScore > 0 ? Number(((r.score / totalScore) * 100).toFixed(2)) : 0 }))
      .sort((a, b) => b.score - a.score);
  }

  const totalVotes = rows.reduce((sum, r) => sum + r.votes, 0);
  return rows
    .map((r) => ({ ...r, percentage: totalVotes > 0 ? Number(((r.votes / totalVotes) * 100).toFixed(2)) : 0 }))
    .sort((a, b) => b.votes - a.votes);
}

module.exports = { computeElectionResults };
