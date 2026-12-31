const config = require('../config');

let impl = null;

/**
 * Initialise the storage layer.
 * - If MONGODB_URI is set, use MongoDB through Mongoose.
 * - Otherwise use the built-in JSON file store (zero external services).
 * Both implement the exact same interface, so routes are storage-agnostic.
 */
async function init() {
  if (config.mongoUri) {
    impl = await require('./mongoStore').init();
    console.log('[db] storage: MongoDB (Mongoose)');
  } else {
    impl = await require('./fileStore').init();
    console.log(`[db] storage: local JSON file store at ${config.dataDir}`);
  }
  return impl;
}

function getStore() {
  if (!impl) throw new Error('Database not initialised. Call db.init() first.');
  return impl;
}

module.exports = { init, getStore };
