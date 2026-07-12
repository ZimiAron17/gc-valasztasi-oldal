const { z } = require('zod');
const { prisma } = require('../lib/prisma');
const { ApiError } = require('../middleware/errorHandler');
const { computeStatus } = require('../utils/electionStatus');

const castVoteSchema = z.object({
  electionId: z.string().uuid('Érvénytelen választás azonosító.'),
  candidateId: z.string().uuid('Érvénytelen jelölt azonosító.'),
  list: z.enum(['A', 'B']).optional(), // only used/required for PRESIDENTIAL elections
});

async function castVote(req, res) {
  const { electionId, candidateId, list } = req.body;
  const userId = req.user.sub;

  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election || election.archived) throw new ApiError(404, 'A választás nem található.');
  if (computeStatus(election.startDate, election.endDate) !== 'ACTIVE') {
    throw new ApiError(400, 'Ez a választás jelenleg nem aktív, így nem lehet szavazni.');
  }

  const candidate = await prisma.electionCandidate.findUnique({ where: { id: candidateId } });
  if (!candidate || candidate.electionId !== electionId) {
    throw new ApiError(400, 'A jelölt nem tartozik ehhez a választáshoz.');
  }

  // A candidate can never vote for themselves — enforced here regardless of
  // election type, and critical for PRESIDENTIAL since the same candidate
  // appears on both lists.
  if (candidate.userId && candidate.userId === userId) {
    throw new ApiError(403, 'Jelöltként nem szavazhatsz saját magadra.');
  }

  let voteList = 'SINGLE';
  if (election.type === 'PRESIDENTIAL') {
    if (!list) throw new ApiError(400, 'Elnökválasztásnál meg kell adni, hogy melyik listán szavazol (A vagy B).');
    voteList = list;
  }

  try {
    const vote = await prisma.vote.create({ data: { userId, electionId, candidateId, list: voteList } });
    res.status(201).json(vote);
  } catch (err) {
    if (err.code === 'P2002') {
      const message =
        election.type === 'PRESIDENTIAL'
          ? `Erre a listára (${voteList}) már leadtad a szavazatodat.`
          : 'A szavazatodat már leadtad.';
      throw new ApiError(409, message);
    }
    throw err;
  }
}

async function getMyVoteStatus(req, res) {
  const { electionId } = req.params;
  const votes = await prisma.vote.findMany({ where: { userId: req.user.sub, electionId } });
  res.json({
    hasVotedSingle: votes.some((v) => v.list === 'SINGLE'),
    hasVotedListA: votes.some((v) => v.list === 'A'),
    hasVotedListB: votes.some((v) => v.list === 'B'),
    votes: votes.map((v) => ({ list: v.list, candidateId: v.candidateId })),
  });
}

module.exports = { castVoteSchema, castVote, getMyVoteStatus };
