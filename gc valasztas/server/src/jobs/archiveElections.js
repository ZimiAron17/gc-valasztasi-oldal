const cron = require('node-cron');
const { prisma } = require('../lib/prisma');
const { computeStatus } = require('../utils/electionStatus');

// Marks a closed Election as archived. Unlike the manually-entered
// ArchivedElection records, this keeps the original Election/ElectionCandidate/
// Vote rows intact (they're simply excluded from "live" queries via
// `archived: true`) so the real vote history stays auditable.
async function archiveExpiredElections(now) {
  const expired = await prisma.election.findMany({ where: { archived: false, endDate: { lt: now } } });
  for (const election of expired) {
    await prisma.election.update({
      where: { id: election.id },
      data: { archived: true, status: 'ARCHIVED' },
    });
  }
}

async function archiveExpiredReferendums(now) {
  const expired = await prisma.referendum.findMany({ where: { archived: false, endDate: { lt: now } } });
  for (const referendum of expired) {
    await prisma.referendum.update({
      where: { id: referendum.id },
      data: { archived: true, status: 'ARCHIVED' },
    });
  }
}

// Keeps the stored `status` column in sync for elections/referendums that
// are still live (covers UPCOMING -> ACTIVE transitions between reads).
async function syncLiveStatuses(now) {
  const [liveElections, liveReferendums] = await Promise.all([
    prisma.election.findMany({ where: { archived: false } }),
    prisma.referendum.findMany({ where: { archived: false } }),
  ]);

  for (const election of liveElections) {
    const status = computeStatus(election.startDate, election.endDate, now);
    if (status !== election.status) {
      await prisma.election.update({ where: { id: election.id }, data: { status } });
    }
  }
  for (const referendum of liveReferendums) {
    const status = computeStatus(referendum.startDate, referendum.endDate, now);
    if (status !== referendum.status) {
      await prisma.referendum.update({ where: { id: referendum.id }, data: { status } });
    }
  }
}

async function runArchivePass() {
  const now = new Date();
  await archiveExpiredElections(now);
  await archiveExpiredReferendums(now);
  await syncLiveStatuses(now);
}

function startArchiveCronJob() {
  // Runs every minute: cheap query set, keeps "just closed" elections from
  // sitting un-archived for long.
  cron.schedule('* * * * *', () => {
    runArchivePass().catch((err) => {
      // eslint-disable-next-line no-console
      console.error('Archiving job failed:', err);
    });
  });

  // Also run once on boot so a long server downtime doesn't leave stale data.
  runArchivePass().catch((err) => {
    // eslint-disable-next-line no-console
    console.error('Initial archiving pass failed:', err);
  });
}

module.exports = { startArchiveCronJob, runArchivePass };
