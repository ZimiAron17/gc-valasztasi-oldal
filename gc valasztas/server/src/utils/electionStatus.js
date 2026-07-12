// Derives the "real" status of an election/referendum from its dates. The
// stored `status` column is kept in sync with this by the archiving cron job
// (jobs/archiveElections.js), but any read path can call this directly too.
function computeStatus(startDate, endDate, now = new Date()) {
  if (now < startDate) return 'UPCOMING';
  if (now >= startDate && now <= endDate) return 'ACTIVE';
  return 'CLOSED';
}

module.exports = { computeStatus };
