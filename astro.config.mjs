import path from 'node:path';
import crypto from 'node:crypto';
import { defineConfig, fontProviders } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import node from '@astrojs/node';
import ruffleSelfhosted from './scripts/ruffle-integration.mjs';

const isNodeAdapter = process.argv.includes('--node');
const adapter = isNodeAdapter ? node({ mode: 'standalone' }) : vercel();

// https://astro.build/config
export default defineConfig({
    site: 'https://wa.hle.rs',
    devToolbar: { enabled: false },
    integrations: [sitemap(), mdx(), ruffleSelfhosted()],
    output: 'static',
    adapter,
    vite: {
        css: {
            modules: {
                generateScopedName: (name, filename, css) => {
                    const file = filename.split('?')[0];
                    const component = path
                        .basename(file)
                        .replace(/(\.module)?\.css$/, '')
                        .replace(/[^a-zA-Z0-9_-]/g, '_');
                    const i = css.indexOf(`.${name}`);
                    const lineNumber = i !== -1 ? css.slice(0, i).split(/[\r\n]/).length : 1;
                    const hash = crypto.createHash('md5').update(css).digest('hex').slice(0, 5);
                    return `_${component}_${name}_${hash}_${lineNumber}`;
                },
            },
        },
    },
    fonts: [
        {
            provider: fontProviders.local(),
            name: 'Hel',
            cssVariable: '--font-hel',
            fallbacks: ['Arial', 'sans-serif'],
            options: {
                variants: [
                    {
                        weight: '400',
                        style: 'normal',
                        src: ['./src/assets/fonts/HelVF.woff2'],
                    },
                ],
            },
        },
    ],
});
