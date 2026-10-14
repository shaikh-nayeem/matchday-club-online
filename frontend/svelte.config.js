import adapter from '@sveltejs/adapter-node';

export default {
  kit: {
    adapter: adapter(),
    version: { pollInterval: 60000 }
  }
};
