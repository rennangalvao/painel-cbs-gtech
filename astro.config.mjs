// @ts-check
import { defineConfig } from 'astro/config';

// BASE_PATH serve a prévia em subcaminho no cortex (http://cortex/painel-cbs/); na publicação fica "/".
export default defineConfig({ base: process.env.BASE_PATH ?? '/' });
