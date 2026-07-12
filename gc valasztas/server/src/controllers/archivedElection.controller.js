const { z } = require('zod');
const { prisma } = require('../lib/prisma');
const { ApiError } = require('../middleware/errorHandler');
const { computeElectionResults } = require('../utils/scoring');

const hexColor = z
  .string()
  .trim()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'A színt HEX formátumban add meg.');

const archivedCandidateSchema = z.object({
  candidateName: z.string().trim().min(1).max(150),
  partyName: z.string().trim().min(1).max(150),
  partyColor: hexColor,
  partyLogo: z.string().trim().optional().nullable(),
  voteCountA: z.coerce.number().int().min(0).default(0),
  voteCountB: z.coerce.number().int().min(0).default(0),
});

// A "korábbi választás" entered directly by an admin: no live voting ever
// happened, vote counts are typed in by hand and percentages/scores are
// computed automatically — this is why candidates don't need to be chosen
// from the live ElectionCandidate list.
const createArchivedElectionSchema = z.object({
  title: z.string().trim().min(2).max(150),
  description: z.string().trim().max(2000).optional(),
  type: z.enum(['STANDARD', 'PRESIDENTIAL']).default('STANDARD'),
  electionDate: z.coerce.date(),
  multiplierListA: z.coerce.number().positive().default(4),
  multiplierListB: z.coerce.number().positive().default(1),
  candidates: z.array(archivedCandidateSchema).min(1, 'Legalább egy jelöltet adj meg.'),
});

const updateArchivedElectionSchema = createArchivedElectionSchema.partial();

async function listArchivedElections(req, res) {
  const { search, sort } = req.query;
  const elections = await prisma.archivedElection.findMany({
    where: search ? { title: { contains: search } } : undefined,
    orderBy: { electionDate: sort === 'oldest' ? 'asc' : 'desc' },
  });
  res.json(elections);
}

function withResults(election) {
  const votesByCandidate = new Map(
    election.candidates.map((c) => [c.id, { SINGLE: c.voteCountA, A: c.voteCountA, B: c.voteCountB }]),
  );
  const results = computeElectionResults(
    election.type,
    election.candidates,
    votesByCandidate,
    election.multiplierListA,
    election.multiplierListB,
  );
  return { ...election, results };
}

async function getArchivedElection(req, res) {
  const election = await prisma.archivedElection.findUnique({
    where: { id: req.params.id },
    include: { candidates: true },
  });
  if (!election) throw new ApiError(404, 'A korábbi választás nem található.');
  res.json(withResults(election));
}

async function createArchivedElection(req, res) {
  const { candidates, ...data } = req.body;
  const election = await prisma.archivedElection.create({
    data: { ...data, candidates: { create: candidates } },
    include: { candidates: true },
  });
  res.status(201).json(withResults(election));
}

async function updateArchivedElection(req, res) {
  const existing = await prisma.archivedElection.findUnique({ where: { id: req.params.id } });
  if (!existing) throw new ApiError(404, 'A korábbi választás nem található.');

  const { candidates, ...data } = req.body;

  const election = await prisma.$transaction(async (tx) => {
    if (candidates) {
      await tx.archivedElectionCandidate.deleteMany({ where: { archivedElectionId: req.params.id } });
    }
    return tx.archivedElection.update({
      where: { id: req.params.id },
      data: { ...data, candidates: candidates ? { create: candidates } : undefined },
      include: { candidates: true },
    });
  });

  res.json(withResults(election));
}

async function deleteArchivedElection(req, res) {
  const existing = await prisma.archivedElection.findUnique({ where: { id: req.params.id } });
  if (!existing) throw new ApiError(404, 'A korábbi választás nem található.');
  await prisma.archivedElection.delete({ where: { id: req.params.id } });
  res.status(204).send();
}

module.exports = {
  createArchivedElectionSchema,
  updateArchivedElectionSchema,
  listArchivedElections,
  getArchivedElection,
  createArchivedElection,
  updateArchivedElection,
  deleteArchivedElection,
};
