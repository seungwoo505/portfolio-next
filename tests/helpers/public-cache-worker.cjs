const { serverFetch } = require('../../src/lib/server-fetch.ts');

process.on('message', async ({ path, options, count = 1 }) => {
  try {
    const batch = await Promise.all(Array.from({ length: count }, () => serverFetch(path, options)));
    process.send({ response: batch[0], batch });
  } catch (error) {
    process.send({ status: error.status, error: error.message });
  }
});
