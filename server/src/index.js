require('dotenv').config();
const config = require('./config');
const db = require('./db');
const createApp = require('./app');

(async () => {
  await db.init();
  const app = createApp();
  app.listen(config.port, '0.0.0.0', () => {
    console.log(
      `[server] listening on http://0.0.0.0:${config.port} (${
        config.mongoUri ? 'MongoDB' : 'local JSON file'
      } storage)`
    );
  });
})().catch((e) => {
  console.error('[server] failed to start:', e);
  process.exit(1);
});
