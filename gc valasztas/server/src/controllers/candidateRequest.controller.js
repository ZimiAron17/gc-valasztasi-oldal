const { z } = require('zod');
const { prisma } = require('../lib/prisma');
const { ApiError } = require('../middleware/errorHandler');
const { computeStatus } = require('../utils/electionStatus');

const hexColor = z
  .string()
  .trim()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'A színt HEX formátumban add meg (pl. #1D4ED8).');

const createRequestSchema = z.object({
  electionId: z.string().uuid('Érvénytelen választás azonosító.'),
  partyName: z.string().trim().min(1).max(150),
  partyColor: hexColor,
});

const reviewRequestSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
});

async function createRequest(req, res) {
  const { electionId, partyName, partyColor } = req.body;
  const userId = req.user.sub;

  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election || election.archived) throw new ApiError(404, 'A választás nem található.');
  if (computeStatus(election.startDate, election.endDate) !== 'UPCOMING') {
    throw new ApiError(400, 'Jelöltként csak a választás kezdete előtt lehet jelentkezni.');
  }

  const partyLogo = req.file ? `/uploads/logos/${req.file.filename}` : undefined;

  try {
    const request = await prisma.candidateRequest.create({
      data: { userId, electionId, partyName, partyColor, partyLogo },
    });
    res.status(201).json(request);
  } catch (err) {
    if (err.code === 'P2002') {
      throw new ApiError(409, 'Már jelentkeztél erre a választásra.');
    }
    throw err;
  }
}

// Admins see every request (optionally filtered); regular users only ever
// see their own, regardless of what query params they pass.
async function listRequests(req, res) {
  const { status, electionId } = req.query;
  const isAdmin = req.user.role === 'ADMIN';

  const requests = await prisma.candidateRequest.findMany({
    where: {
      status: status || undefined,
      electionId: electionId || undefined,
      userId: isAdmin ? undefined : req.user.sub,
    },
    include: { user: { select: { id: true, name: true, email: true, publicId: true } }, election: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(requests);
}

// Approving auto-creates the ElectionCandidate row so "only an approved
// applicant can run" is enforced structurally, not just by convention.
async function reviewRequest(req, res) {
  const { status } = req.body;
  const request = await prisma.candidateRequest.findUnique({ where: { id: req.params.id }, include: { user: true } });
  if (!request) throw new ApiError(404, 'A jelentkezés nem található.');
  if (request.status !== 'PENDING') throw new ApiError(400, 'Ez a jelentkezés már elbírálásra került.');

  const updated = await prisma.$transaction(async (tx) => {
    const reviewed = await tx.candidateRequest.update({
      where: { id: request.id },
      data: { status, reviewedAt: new Date(), reviewedBy: req.user.sub },
    });

    if (status === 'APPROVED') {
      await tx.electionCandidate.create({
        data: {
          electionId: request.electionId,
          userId: request.userId,
          candidateName: request.user.name,
          partyName: request.partyName,
          partyColor: request.partyColor,
          partyLogo: request.partyLogo,
        },
      });
    }

    return reviewed;
  });

  res.json(updated);
}

module.exports = { createRequestSchema, reviewRequestSchema, createRequest, listRequests, reviewRequest };
