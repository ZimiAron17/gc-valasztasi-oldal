CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  publicId TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  birthDate DATETIME NOT NULL,
  email TEXT UNIQUE NOT NULL,
  passwordHash TEXT NOT NULL,
  tempPasswordPlain TEXT,
  mustChangePassword BOOLEAN DEFAULT 1,
  roleId INTEGER NOT NULL,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (roleId) REFERENCES roles(id)
);

CREATE TABLE IF NOT EXISTS elections (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  type TEXT DEFAULT 'STANDARD',
  startDate DATETIME NOT NULL,
  endDate DATETIME NOT NULL,
  status TEXT DEFAULT 'UPCOMING',
  archived BOOLEAN DEFAULT 0,
  multiplierListA REAL DEFAULT 4,
  multiplierListB REAL DEFAULT 1,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS election_candidates (
  id TEXT PRIMARY KEY,
  electionId TEXT NOT NULL,
  userId TEXT,
  candidateName TEXT NOT NULL,
  partyName TEXT NOT NULL,
  partyColor TEXT NOT NULL,
  partyLogo TEXT,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (electionId) REFERENCES elections(id) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS votes (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  electionId TEXT NOT NULL,
  candidateId TEXT NOT NULL,
  list TEXT DEFAULT 'SINGLE',
  votedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (electionId) REFERENCES elections(id) ON DELETE CASCADE,
  FOREIGN KEY (candidateId) REFERENCES election_candidates(id) ON DELETE CASCADE,
  UNIQUE(userId, electionId, list)
);

CREATE TABLE IF NOT EXISTS candidate_requests (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  electionId TEXT NOT NULL,
  partyName TEXT NOT NULL,
  partyColor TEXT NOT NULL,
  partyLogo TEXT,
  status TEXT DEFAULT 'PENDING',
  reviewedAt DATETIME,
  reviewedBy TEXT,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (electionId) REFERENCES elections(id) ON DELETE CASCADE,
  UNIQUE(userId, electionId)
);

CREATE TABLE IF NOT EXISTS referendums (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  startDate DATETIME NOT NULL,
  endDate DATETIME NOT NULL,
  status TEXT DEFAULT 'UPCOMING',
  archived BOOLEAN DEFAULT 0,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS referendum_options (
  id TEXT PRIMARY KEY,
  referendumId TEXT NOT NULL,
  label TEXT NOT NULL,
  FOREIGN KEY (referendumId) REFERENCES referendums(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS referendum_votes (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  referendumId TEXT NOT NULL,
  optionId TEXT NOT NULL,
  votedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (referendumId) REFERENCES referendums(id) ON DELETE CASCADE,
  FOREIGN KEY (optionId) REFERENCES referendum_options(id) ON DELETE CASCADE,
  UNIQUE(userId, referendumId)
);

CREATE TABLE IF NOT EXISTS archived_elections (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  type TEXT DEFAULT 'STANDARD',
  electionDate DATETIME NOT NULL,
  multiplierListA REAL DEFAULT 4,
  multiplierListB REAL DEFAULT 1,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS archived_election_candidates (
  id TEXT PRIMARY KEY,
  archivedElectionId TEXT NOT NULL,
  candidateName TEXT NOT NULL,
  partyName TEXT NOT NULL,
  partyColor TEXT NOT NULL,
  partyLogo TEXT,
  voteCountA INTEGER DEFAULT 0,
  voteCountB INTEGER DEFAULT 0,
  FOREIGN KEY (archivedElectionId) REFERENCES archived_elections(id) ON DELETE CASCADE
);

INSERT OR IGNORE INTO roles (id, name) VALUES (1, 'ADMIN');
INSERT OR IGNORE INTO roles (id, name) VALUES (2, 'USER');
