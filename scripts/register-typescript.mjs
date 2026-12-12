// Node 24 local diagnostic runner only; application bundling is unchanged.
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, nextResolve) {
  try { return nextResolve(specifier, context); }
  catch (error) {
    const localSource = ['../packages/', '../apps/web/lib/'].some(root => context.parentURL?.startsWith(new URL(root, import.meta.url).href));
    if (error.code === 'ERR_MODULE_NOT_FOUND' && specifier.startsWith('.') && localSource && !/\.[a-z]+$/i.test(specifier)) return nextResolve(`${specifier}.ts`, context);
    throw error;
  }
} });
