const { loadWithMocks } = require('./react-harness.cjs');

module.exports = function publicSite(settings = {}) {
  return loadWithMocks(require.resolve('@/lib/public-site-data'), {
    '@/lib/server-fetch': {
      serverFetch: async path => ({ success: true, data: path === '/public/settings' ? settings : {} }),
    },
  });
};
