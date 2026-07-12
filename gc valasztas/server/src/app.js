const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { env } = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimit');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const electionRoutes = require('./routes/election.routes');
const archivedElectionRoutes = require('./routes/archivedElection.routes');
const referendumRoutes = require('./routes/referendum.routes');
const voteRoutes = require('./routes/vote.routes');
const candidateRequestRoutes = require('./routes/candidateRequest.routes');
const resultsRoutes = require('./routes/results.routes');

const PUBLIC_DIR = path.join(__dirname, '..', '..', 'public');

function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      // Chart.js is loaded from a CDN with an SRI hash; everything else is
      // same-origin, so a fairly strict default CSP is safe here.
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
        },
      },
    }),
  );
  app.use(cors({ origin: env.corsOrigin, credentials: true }));
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use('/api', apiLimiter);

  app.use('/uploads', express.static(path.join(process.cwd(), env.uploadDir)));
  app.use(express.static(PUBLIC_DIR));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/elections', electionRoutes);
  app.use('/api/archived-elections', archivedElectionRoutes);
  app.use('/api/referendums', referendumRoutes);
  app.use('/api/vote', voteRoutes);
  app.use('/api/candidate-request', candidateRequestRoutes);
  app.use('/api/results', resultsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
