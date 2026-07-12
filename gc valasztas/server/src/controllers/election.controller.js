const { z } = require('zod');
const { prisma } = require('../lib/prisma');
const { ApiError } = require('../middleware/errorHandler');
const { computeStatus } = require('../utils/electionStatus');

const hexColor = z
  .string()
  .trim()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'A színt HEX formátumban add meg (pl. #1D4ED8).');

const createElectionSchema = z
  .object({
    title: z.string().trim().min(2).max(150),
    description: z.string().trim().max(2000).optional(),
    type: z.enum(['STANDARD', 'PRESIDENTIAL']).default('STANDARD'),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    multiplierListA: z.coerce.number().positive().default(4),
    multiplierListB: z.coerce.number().positive().default(1),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: 'A befejezés dátuma későbbi kell legyen, mint a kezdés dátuma.',
    path: ['endDate'],
  });

const updateElectionSchema = z
  .object({
    title: z.string().trim().min(2).max(150).optional(),
    description: z.string().trim().max(2000).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    multiplierListA: z.coerce.number().positive().optional(),
    multiplierListB: z.coerce.number().positive().optional(),
  })
  .refine((data) => !data.startDate || !data.endDate || data.endDate > data.startDate, {
    message: 'A befejezés dátuma későbbi kell legyen, mint a kezdés dátuma.',
    path: ['endDate'],
  });

const addCandidateSchema = z.object({
  candidateName: z.string().trim().min(1).max(150),
  partyName: z.string().trim().min(1).max(150),
  partyColor: hexColor,
  userId: z.string().uuid().optional(),
});

function withComputedStatus(election) {
  if (election.archived) return election;
  return { ...election, status: computeStatus(election.startDate, election.endDate) };
}

async function listElections(_req, res) {
  const elections = await prisma.election.findMany({
    where: { archived: false },
    include: { candidates: true },
    orderBy: { startDate: 'desc' },
  });
  res.json(elections.map(withComputedStatus));
}

async function getActiveElections(_req, res) {
  const now = new Date();
  const elections = await prisma.election.findMany({
    where: { archived: false, startDate: { lte: now }, endDate: { gte: now } },
    include: { candidates: true },
    orderBy: { startDate: 'desc' },
  });
  res.json(elections.map(withComputedStatus));
}

async function getElection(req, res) {
  const election = await prisma.election.findUnique({
    where: { id: req.params.id },
    include: { candidates: true },
  });
  if (!election) throw new ApiError(404, 'A választás nem található.');
  res.json(withComputedStatus(election));
}

async function createElection(req, res) {
  const election = await prisma.election.create({
    data: { ...req.body, status: computeStatus(req.body.startDate, req.body.endDate) },
    include: { candidates: true },
  });
  res.status(201).json(withComputedStatus(election));
}

async function updateElection(req, res) {
  const existing = await prisma.election.findUnique({ where: { id: req.params.id } });
  if (!existing) throw new ApiError(404, 'A választás nem található.');
  if (existing.archived) throw new ApiError(400, 'Az archivált választás nem módosítható.');

  const startDate = req.body.startDate ?? existing.startDate;
  const endDate = req.body.endDate ?? existing.endDate;

  const election = await prisma.election.update({
    where: { id: req.params.id },
    data: { ...req.body, status: computeStatus(startDate, endDate) },
    include: { candidates: true },
  });
  res.json(withComputedStatus(election));
}

async function deleteElection(req, res) {
  const existing = await prisma.election.findUnique({ where: { id: req.params.id } });
  if (!existing) throw new ApiError(404, 'A választás nem található.');
  await prisma.election.delete({ where: { id: req.params.id } });
  res.status(204).send();
}

// Lets an admin add a candidate directly (without going through the
// candidate-request approval flow) — e.g. for elections set up before the
// public application window, or candidates who aren't platform users.
async function addCandidate(req, res) {
  const election = await prisma.election.findUnique({ where: { id: req.params.id } });
  if (!election) throw new ApiError(404, 'A választás nem található.');
  if (election.archived) throw new ApiError(400, 'Archivált választáshoz nem adható jelölt.');

  const partyLogo = req.file ? `/uploads/logos/${req.file.filename}` : undefined;

  const candidate = await prisma.electionCandidate.create({
    data: { electionId: election.id, ...req.body, partyLogo },
  });
  res.status(201).json(candidate);
}

async function removeCandidate(req, res) {
  const candidate = await prisma.electionCandidate.findUnique({ where: { id: req.params.candidateId } });
  if (!candidate || candidate.electionId !== req.params.id) throw new ApiError(404, 'A jelölt nem található.');
  await prisma.electionCandidate.delete({ where: { id: candidate.id } });
  res.status(204).send();
}

module.exports = {
  createElectionSchema,
  updateElectionSchema,
  addCandidateSchema,
  listElections,
  getActiveElections,
  getElection,
  createElection,
  updateElection,
  deleteElection,
  addCandidate,
  removeCandidate,
};
