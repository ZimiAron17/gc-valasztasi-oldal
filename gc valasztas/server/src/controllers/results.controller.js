const { prisma } = require('../lib/prisma');
const { ApiError } = require('../middleware/errorHandler');
const { computeElectionResults } = require('../utils/scoring');

async function tallyElection(election) {
  const votes = await prisma.vote.groupBy({
    by: ['candidateId', 'list'],
    where: { electionId: election.id },
    _count: { _all: true },
  });

  const votesByCandidate = new Map();
  for (const row of votes) {
    const entry = votesByCandidate.get(row.candidateId) || { SINGLE: 0, A: 0, B: 0 };
    entry[row.list] = row._count._all;
    votesByCandidate.set(row.candidateId, entry);
  }

  return computeElectionResults(election.type, election.candidates, votesByCandidate, election.multiplierListA, election.multiplierListB);
}

async function tallyReferendum(referendum) {
  const votes = await prisma.referendumVote.groupBy({
    by: ['optionId'],
    where: { referendumId: referendum.id },
    _count: { _all: true },
  });
  const countByOption = new Map(votes.map((v) => [v.optionId, v._count._all]));
  const totalVotes = votes.reduce((sum, v) => sum + v._count._all, 0);

  return referendum.options
    .map((o) => {
      const voteCount = countByOption.get(o.id) || 0;
      return {
        optionId: o.id,
        label: o.label,
        votes: voteCount,
        percentage: totalVotes > 0 ? Number(((voteCount / totalVotes) * 100).toFixed(2)) : 0,
      };
    })
    .sort((a, b) => b.votes - a.votes);
}

// All currently-active elections and referendums with live tallies, for the
// "Élő eredmények" page.
async function getCurrentResults(_req, res) {
  const now = new Date();

  const [elections, referendums] = await Promise.all([
    prisma.election.findMany({
      where: { archived: false, startDate: { lte: now }, endDate: { gte: now } },
      include: { candidates: true },
    }),
    prisma.referendum.findMany({
      where: { archived: false, startDate: { lte: now }, endDate: { gte: now } },
      include: { options: true },
    }),
  ]);

  const electionResults = await Promise.all(
    elections.map(async (e) => ({ election: e, results: await tallyElection(e) })),
  );
  const referendumResults = await Promise.all(
    referendums.map(async (r) => ({ referendum: r, results: await tallyReferendum(r) })),
  );

  res.json({ elections: electionResults, referendums: referendumResults });
}

async function getElectionResults(req, res) {
  const election = await prisma.election.findUnique({
    where: { id: req.params.id },
    include: { candidates: true },
  });
  if (!election) throw new ApiError(404, 'A választás nem található.');
  const results = await tallyElection(election);
  res.json({ election, results });
}

async function getReferendumResults(req, res) {
  const referendum = await prisma.referendum.findUnique({
    where: { id: req.params.id },
    include: { options: true },
  });
  if (!referendum) throw new ApiError(404, 'A népszavazás nem található.');
  const results = await tallyReferendum(referendum);
  res.json({ referendum, results });
}

// Merged summary list for "Korábbi választások": archived live elections +
// admin-entered historical elections + archived referendums.
async function getHistorySummary(_req, res) {
  const [archivedElections, archivedElectionRecords, archivedReferendums] = await Promise.all([
    prisma.election.findMany({ where: { archived: true }, orderBy: { endDate: 'desc' } }),
    prisma.archivedElection.findMany({ orderBy: { electionDate: 'desc' } }),
    prisma.referendum.findMany({ where: { archived: true }, orderBy: { endDate: 'desc' } }),
  ]);

  const items = [
    ...archivedElections.map((e) => ({ kind: 'ELECTION', id: e.id, title: e.title, date: e.endDate, type: e.type })),
    ...archivedElectionRecords.map((e) => ({ kind: 'ARCHIVED_ELECTION', id: e.id, title: e.title, date: e.electionDate, type: e.type })),
    ...archivedReferendums.map((r) => ({ kind: 'REFERENDUM', id: r.id, title: r.title, date: r.endDate, type: 'REFERENDUM' })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  res.json(items);
}

module.exports = { getCurrentResults, getElectionResults, getReferendumResults, getHistorySummary };
