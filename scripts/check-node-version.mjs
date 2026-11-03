// Runs as `preinstall`, so it must not import any npm dependencies.
import fs from 'fs';
import path from 'path';
import url from 'url';
import util from 'util';

// util.styleText is unavailable on very old Node versions; fall back to plain text
const style = util.styleText ?? ((_format, text) => text);

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const fileName = path.resolve(__dirname, '../package.json');
const pkg = loadPackageJson(fileName);
const requiredNodeVersion = pkg?.engines?.node;

if (!pkg) {
    console.warn(style(['yellow', 'bold'], `\nUnable to load package.json at ${fileName}\n`));
} else if (!requiredNodeVersion) {
    console.warn(
        style(
            ['yellow', 'bold'],
            'No Node version specified in package.json. For more info, please visit https://docs.npmjs.com/cli/v8/configuring-npm/package-json#engines'
        )
    );
} else if (!satisfies(process.version, requiredNodeVersion)) {
    console.error(
        style(
            ['red', 'bold'],
            `Required Node version is ${requiredNodeVersion}, but you are using version ${process.version}.\nPlease use Node Version Manager (nvm) to switch to a compatible version.`
        )
    );
    // Exit the process with a non-zero code to indicate failure
    process.exit(1);
} else {
    console.log(style(['green', 'bold'], `Node version ${process.version} is compatible 👍`));
}

function loadPackageJson(fileName) {
    try {
        const stat = fs.statSync(fileName, { throwIfNoEntry: false });
        if (stat) {
            return JSON.parse(fs.readFileSync(fileName, 'utf8'));
        }
    } catch (e) {
        console.log(e);
    }
    return null;
}

// Minimal semver range matching (no prerelease support), covering the syntax commonly
// used in `engines`: `||`, space-separated comparators (AND), hyphen ranges,
// ^, ~, >=, >, <=, <, =, partial versions and x/* wildcards.
function satisfies(version, range) {
    const v = parseVersion(version).map(n => n ?? 0);
    return range.split('||').some(set => {
        const comparators = set
            .trim()
            .replace(/\s+-\s+/g, ' - ')
            .replace(/([<>=~^]+)\s+/g, '$1')
            .split(/\s+/)
            .filter(Boolean);
        const hyphen = comparators.indexOf('-');
        if (hyphen > 0) {
            const [from, to] = [comparators[hyphen - 1], comparators[hyphen + 1]];
            comparators.splice(hyphen - 1, 3, `>=${from}`, `<=${to}`);
        }
        return comparators.every(c => testComparator(v, c));
    });
}

function testComparator(v, comparator) {
    const [, op = '', rest] = comparator.match(/^([<>=~^]*)(.*)$/);
    const parts = parseVersion(rest);
    const [major, minor, patch] = parts;
    const len = parts.findIndex(n => n === undefined);
    const fixed = len === -1 ? 3 : len;
    const lower = parts.map(n => n ?? 0);
    const cmp = compare(v, lower);
    if (fixed === 0) return op === '' || op === '>=' || op === '<=' || op === '=';
    switch (op) {
        case '>':
            return fixed === 3 ? cmp > 0 : compare(v, bump(lower, fixed - 1)) >= 0;
        case '>=':
            return cmp >= 0;
        case '<':
            return cmp < 0;
        case '<=':
            return fixed === 3 ? cmp <= 0 : compare(v, bump(lower, fixed - 1)) < 0;
        case '~':
            return cmp >= 0 && compare(v, bump(lower, fixed === 1 ? 0 : 1)) < 0;
        case '^': {
            // Bump the first non-zero fixed part (or the last fixed part if all are zero)
            let idx = [major, minor, patch].findIndex((n, i) => i < fixed && n !== 0);
            if (idx === -1) idx = fixed - 1;
            return cmp >= 0 && compare(v, bump(lower, idx)) < 0;
        }
        default:
            return cmp >= 0 && compare(v, bump(lower, fixed - 1)) < 0;
    }
}

function parseVersion(str) {
    const parts = str.replace(/^v/, '').split('-')[0].split('.');
    return [0, 1, 2].map(i => {
        const p = parts[i];
        return p === undefined || p === '' || /^[xX*]$/.test(p) ? undefined : Number(p);
    });
}

function bump(parts, index) {
    return parts.map((n, i) => (i < index ? n : i === index ? n + 1 : 0));
}

function compare(a, b) {
    for (let i = 0; i < 3; i++) {
        if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
    }
    return 0;
}
