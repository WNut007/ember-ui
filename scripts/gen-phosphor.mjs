// Writes addon/utils/phosphor-paths.js (only the icons used) and addon/utils/fa-to-phosphor.js. Run from the ember-ui root.
// Usage: node gen-phosphor.mjs <phosphor assets dir> <fa-names.txt> <ember-ui dir>
import fs from 'node:fs';
import path from 'node:path';
import { FA_TO_PHOSPHOR } from './fa-map.mjs';

const [assets, namesFile, emberUi] = process.argv.slice(2);
const pathsFile = path.join(emberUi, 'addon/utils/phosphor-paths.js');
const mapFile = path.join(emberUi, 'addon/utils/fa-to-phosphor.js');

const fileFor = (name) => {
    const m = /^(.*)-(bold|fill|light|thin|duotone)$/.exec(name);
    const [base, weight] = m ? [m[1], m[2]] : [name, 'regular'];
    return path.join(assets, weight, weight === 'regular' ? `${base}.svg` : `${base}-${weight}.svg`);
};
const pathOf = (name) => {
    const file = fileFor(name);
    if (!fs.existsSync(file)) return null;
    const svg = fs.readFileSync(file, 'utf8');
    const ds = [...svg.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
    return ds.length ? ds.join('') : null;
};

// 1. FA names in use -> Phosphor
const faNames = fs.readFileSync(namesFile, 'utf8').trim().split('\n').map((l) => l.trim().split(/\s+/)[1]).filter(Boolean);
const map = {};
const unmapped = [];
for (const fa of faNames) {
    const target = FA_TO_PHOSPHOR[fa] ?? fa;
    if (pathOf(target)) map[fa] = target;
    else unmapped.push(fa);
}

// 2. icons: existing keys + mapped targets + extra names used directly by PhIcon / the new components
const existing = Object.keys((await import(pathToUrl(pathsFile))).PHOSPHOR_PATHS);
const extra = (process.env.EXTRA_ICONS || '').split(/[\s,]+/).filter(Boolean);
const names = [...new Set([...existing, ...Object.values(map), ...extra])].sort();
const missing = names.filter((n) => !pathOf(n));
const entries = names.filter((n) => pathOf(n)).map((n) => `    '${n}': '${pathOf(n)}',`);

fs.writeFileSync(
    pathsFile,
    `/**
 * Phosphor icon path data (viewBox 0 0 256 256), copied unchanged from @phosphor-icons/core 2.1.1
 * (assets/<weight>/<name>.svg). Names without a suffix are the regular weight; "-bold" / "-fill" are those weights.
 * Phosphor Icons, MIT License, Copyright (c) 2023 Phosphor Icons - https://github.com/phosphor-icons/core
 * Generated (only the icons the console uses): fleetbase scratch gen-phosphor.mjs. Add an icon: add it there or copy
 * its <path d> here under its file name.
 */
export const PHOSPHOR_PATHS = {
${entries.join('\n')}
};
`
);
fs.writeFileSync(
    mapFile,
    `/**
 * FontAwesome icon name -> Phosphor icon name, for every FA icon the console, Fleet-Ops and Ledger use. <FaIcon>
 * (addon/components/fa-icon.js) renders the Phosphor icon for a mapped name and falls back to FontAwesome otherwise.
 */
export const FA_TO_PHOSPHOR = ${JSON.stringify(map, null, 4).replace(/"/g, "'")};

export default function phosphorNameFor(icon) {
    const name = Array.isArray(icon) ? icon[icon.length - 1] : typeof icon === 'object' && icon ? icon.iconName : icon;
    return FA_TO_PHOSPHOR[name] ?? null;
}
`
);
const bytes = fs.statSync(pathsFile).size;
console.log(`mapped ${Object.keys(map).length}/${faNames.length} FA names; ${entries.length} Phosphor icons, ${(bytes / 1024).toFixed(1)} KB`);
console.log('unmapped (FontAwesome fallback): ' + (unmapped.join(' ') || 'none'));
console.log('missing Phosphor files: ' + (missing.join(' ') || 'none'));

function pathToUrl(p) {
    return 'file:///' + path.resolve(p).replace(/\\/g, '/');
}
