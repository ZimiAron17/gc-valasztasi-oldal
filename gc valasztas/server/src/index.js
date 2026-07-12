const { createApp } = require('./app');
const { env } = require('./config/env');
const { startArchiveCronJob } = require('./jobs/archiveElections');

const app = createApp();

startArchiveCronJob();

app.listen(env.port, () => {
  // eslint-disable-next-line no-console
  console.log(`Groupchat Választási Iroda szerver fut: http://localhost:${env.port} (${env.nodeEnv})`);
});
