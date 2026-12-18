const { serverFetch } = require('../../src/lib/server-fetch.ts');

process.on('message', async ({ path, options }) => {
  try {
    process.send({ response: await serverFetch(path, options) });
  } catch (error) {
    process.send({ status: error.status, error: error.message });
  }
});
