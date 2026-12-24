import base from '../astro.config.mjs';

/** Même site, mais avec une sortie et un cache à part : les exemples fictifs ne touchent jamais au vrai build. */
export default { ...base, outDir: process.env['SORTIE'] ?? './dist-essai', cacheDir: process.env['CACHE'] ?? './.cache-essai' };
