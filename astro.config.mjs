// @ts-check
import { defineConfig } from 'astro/config';

// BASE_PATH serve a prévia em subcaminho no cortex (http://cortex/painel-cbs/); na publicação fica "/".
// assetsInlineLimit 0: nenhum script embutido no HTML, senão o CSP de public/_headers o bloqueia.
export default defineConfig({ base: process.env.BASE_PATH ?? '/', vite: { build: { assetsInlineLimit: 0 } } });
