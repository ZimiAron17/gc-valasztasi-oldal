const { z } = require('zod');
const { prisma } = require('../lib/prisma');
const { ApiError } = require('../middleware/errorHandler');
const { computeStatus } = require('../utils/electionStatus');

const createReferendumSchema = z
  .object({
    title: z.string().trim().min(2).max(300), // the question itself
    description: z.string().trim().max(2000).optional(),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    options: z.array(z.string().trim().min(1).max(150)).min(2, 'Legalább két válaszlehetőséget adj meg.'),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: 'A befejezés dátuma későbbi kell legyen, mint a kezdés dátuma.',
    path: ['endDate'],
  });

const updateReferendumSchema = z.object({
  title: z.string().trim().min(2).max(300).optional(),
  description: z.string().trim().max(2000).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

function withComputedStatus(referendum) {
  if (referendum.archived) return referendum;
  return { ...referendum, status: computeStatus(referendum.startDate, referendum.endDate) };
}

async function listReferendums(_req, res) {
  const referendums = await prisma.referendum.findMany({
    where: { archived: false },
    include: { options: true },
    orderBy: { startDate: 'desc' },
  });
  res.json(referendums.map(withComputedStatus));
}

async function getReferendum(req, res) {
  const referendum = await prisma.referendum.findUnique({
    where: { id: req.params.id },
    include: { options: true },
  });
  if (!referendum) throw new ApiError(404, 'A népszavazás nem található.');
  res.json(withComputedStatus(referendum));
}

async function createReferendum(req, res) {
  const { options, ...data } = req.body;
  const referendum = await prisma.referendum.create({
    data: {
      ...data,
      status: computeStatus(data.startDate, data.endDate),
      options: { create: options.map((label) => ({ label })) },
    },
    include: { options: true },
  });
  res.status(201).json(withComputedStatus(referendum));
}

async function updateReferendum(req, res) {
  const existing = await prisma.referendum.findUnique({ where: { id: req.params.id } });
  if (!existing) throw new ApiError(404, 'A népszavazás nem található.');
  if (existing.archived) throw new ApiError(400, 'Az archivált népszavazás nem módosítható.');

  const startDate = req.body.startDate ?? existing.startDate;
  const endDate = req.body.endDate ?? existing.endDate;

  const referendum = await prisma.referendum.update({
    where: { id: req.params.id },
    data: { ...req.body, status: computeStatus(startDate, endDate) },
    include: { options: true },
  });
  res.json(withComputedStatus(referendum));
}

async function deleteReferendum(req, res) {
  const existing = await prisma.referendum.findUnique({ where: { id: req.params.id } });
  if (!existing) throw new ApiError(404, 'A népszavazás nem található.');
  await prisma.referendum.delete({ where: { id: req.params.id } });
  res.status(204).send();
}

const castReferendumVoteSchema = z.object({
  optionId: z.string().uuid('Érvénytelen válaszlehetőség azonosító.'),
});

async function castReferendumVote(req, res) {
  const referendum = await prisma.referendum.findUnique({ where: { id: req.params.id } });
  if (!referendum || referendum.archived) throw new ApiError(404, 'A népszavazás nem található.');
  if (computeStatus(referendum.startDate, referendum.endDate) !== 'ACTIVE') {
    throw new ApiError(400, 'Ez a népszavazás jelenleg nem aktív, így nem lehet szavazni.');
  }

  const { optionId } = req.body;
  const option = await prisma.referendumOption.findUnique({ where: { id: optionId } });
  if (!option || option.referendumId !== referendum.id) {
    throw new ApiError(400, 'A válaszlehetőség nem tartozik ehhez a népszavazáshoz.');
  }

  try {
    const vote = await prisma.referendumVote.create({
      data: { userId: req.user.sub, referendumId: referendum.id, optionId },
    });
    res.status(201).json(vote);
  } catch (err) {
    if (err.code === 'P2002') {
      throw new ApiError(409, 'A szavazatodat már leadtad.');
    }
    throw err;
  }
}

async function getMyReferendumVoteStatus(req, res) {
  const vote = await prisma.referendumVote.findUnique({
    where: { userId_referendumId: { userId: req.user.sub, referendumId: req.params.id } },
  });
  res.json({ hasVoted: Boolean(vote), optionId: vote?.optionId ?? null });
}

module.exports = {
  createReferendumSchema,
  updateReferendumSchema,
  castReferendumVoteSchema,
  listReferendums,
  getReferendum,
  createReferendum,
  updateReferendum,
  deleteReferendum,
  castReferendumVote,
  getMyReferendumVoteStatus,
};
