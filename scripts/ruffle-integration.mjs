import { createRequire } from 'node:module';
import { mkdir, readdir, rm, copyFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);

function resolveRuffleDir() {
    try {
        return dirname(require.resolve('@ruffle-rs/ruffle/package.json'));
    } catch {
        return dirname(require.resolve('@ruffle-rs/ruffle'));
    }
}

export default function ruffleSelfhosted() {
    return {
        name: 'ruffle-selfhosted',
        hooks: {
            'astro:config:setup': async () => {
                const src = resolveRuffleDir();
                const dest = join(process.cwd(), 'public', 'assets', 'ruffle');
                await mkdir(dest, { recursive: true });
                for (const file of await readdir(dest)) {
                    if (file === 'ruffle.js' || file.endsWith('.wasm')) {
                        await rm(join(dest, file));
                    }
                }
                const files = (await readdir(src)).filter(
                    file => file === 'ruffle.js' || file.endsWith('.wasm')
                );
                await Promise.all(files.map(file => copyFile(join(src, file), join(dest, file))));
            },
        },
    };
}
