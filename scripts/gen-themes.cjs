/* eslint-env node */
// Generates ember-ui addon/styles/layout/themes.css from the confirmed Receivx-based tokens.
const fs = require('fs');
const out = process.argv[2];

const tokens = {
    light: `--bg:#f6f5f1; --surface:#ffffff; --surface-2:#faf9f6; --surface-3:#f0eee8;
  --border:#e6e3dc; --border-bright:#d4d0c6;
  --text:#1a1d20; --text-dim:#5a626c; --text-muted:#8a8f97;
  --accent:#1e40af; --accent-bg:#e6ecfa; --accent-hover:#1e3a8a; --accent-fg:#ffffff;
  --pending:#b86e00; --pending-bg:#fdf4e3; --pending-border:#f0d896;
  --progress:#1f6fb8; --progress-bg:#e3eef9; --progress-border:#b8d2eb;
  --complete:#2d7d4f; --complete-bg:#e7f3ec; --complete-border:#b3d9c0;
  --closed:#5a626c; --closed-bg:#eeece6; --closed-border:#d4d0c6;
  --over:#c0392b; --danger:var(--over); --danger-bg:#fbeceb;
  --product:#2563eb; --sk-base:#d9d3c6; --sk-hi:rgba(255,255,255,.95);
  --sc-cat-1:#2f6fb5; --sc-cat-2:#7a4fc4; --sc-cat-3:#1f8a7a; --sc-cat-4:#c47611; --sc-cat-5:#c2416b; --sc-cat-6:#5f7d2a;
  --shadow-sm:0 1px 2px rgba(20,22,24,.04); --shadow-md:0 4px 16px rgba(20,22,24,.06); --shadow-lg:0 20px 60px rgba(20,22,24,.12);`,
    slate: `--bg:#eef1f4; --surface:#ffffff; --surface-2:#f7f9fb; --surface-3:#e9edf2;
  --border:#dce2e9; --border-bright:#c5cdd6;
  --text:#1c2530; --text-dim:#4a5562; --text-muted:#7d8794;
  --accent:#2563eb; --accent-bg:#e3ebfb; --accent-hover:#1d4ed8; --accent-fg:#ffffff;
  --pending:#c47611; --pending-bg:#fef0dc; --pending-border:#f0cb89;
  --progress:#1e6fc4; --progress-bg:#e0edfa; --progress-border:#a8c8e8;
  --complete:#2d8a5d; --complete-bg:#e0f0e7; --complete-border:#a8d2bb;
  --closed:#6b7480; --closed-bg:#e9edf2; --closed-border:#c5cdd6;
  --over:#c43b3b; --danger:var(--over); --danger-bg:#fbeaea;
  --product:#2563eb; --sk-base:#cdd5df; --sk-hi:rgba(255,255,255,.95);
  --sc-cat-1:#2f6fb5; --sc-cat-2:#7a4fc4; --sc-cat-3:#1f8a7a; --sc-cat-4:#c47611; --sc-cat-5:#c2416b; --sc-cat-6:#5f7d2a;
  --shadow-sm:0 1px 3px rgba(28,37,48,.05); --shadow-md:0 4px 18px rgba(28,37,48,.08); --shadow-lg:0 24px 64px rgba(28,37,48,.15);`,
    midnight: `--bg:#0e1116; --surface:#161a21; --surface-2:#1c2128; --surface-3:#232932;
  --border:#2a313c; --border-bright:#3a4250;
  --text:#e6e8ea; --text-dim:#9aa3b0; --text-muted:#6b7382;
  --accent:#60a5fa; --accent-bg:rgba(96,165,250,.13); --accent-hover:#3b8ef0; --accent-fg:#0e1116;
  --pending:#f0a73a; --pending-bg:rgba(240,167,58,.12); --pending-border:rgba(240,167,58,.3);
  --progress:#5aa8e8; --progress-bg:rgba(90,168,232,.12); --progress-border:rgba(90,168,232,.3);
  --complete:#5fd49a; --complete-bg:rgba(95,212,154,.12); --complete-border:rgba(95,212,154,.3);
  --closed:#7a8090; --closed-bg:rgba(122,128,144,.12); --closed-border:rgba(122,128,144,.3);
  --over:#ff6b6b; --danger:var(--over); --danger-bg:rgba(255,107,107,.12);
  --product:#60a5fa; --sk-base:#323b4a; --sk-hi:rgba(96,165,250,.28);
  --sc-cat-1:#5aa8e8; --sc-cat-2:#a88bf0; --sc-cat-3:#4fc7b4; --sc-cat-4:#f0a73a; --sc-cat-5:#f07ca0; --sc-cat-6:#a6c75a;
  --shadow-sm:0 1px 2px rgba(0,0,0,.3); --shadow-md:0 4px 16px rgba(0,0,0,.4); --shadow-lg:0 20px 60px rgba(0,0,0,.6);`,
    // ShipCode QMS's own Light Paper, value for value (QMS wwwroot/css/app.css :root, 2026-12): its green accent too.
    // Below --danger-bg: the tokens QMS does not have, as in the light theme.
    green: `--bg:#f6f5f1; --surface:#ffffff; --surface-2:#fbfaf7; --surface-3:#f0eee8;
  --border:#e6e3dc; --border-bright:#d4d0c6;
  --text:#1a1d20; --text-dim:#5a626c; --text-muted:#8a8f97;
  --accent:#1f4d2b; --accent-bg:#e8f0ea; --accent-hover:#163a20; --accent-fg:#ffffff;
  --pending:#b86e00; --pending-bg:#fdf4e3; --pending-border:#f0d896;
  --progress:#1f6fb8; --progress-bg:#e3eef9; --progress-border:#b8d2eb;
  --complete:#2d7d4f; --complete-bg:#e7f3ec; --complete-border:#b3d9c0;
  --closed:#5a626c; --closed-bg:#eeece6; --closed-border:#d4d0c6;
  --over:#c0392b; --danger:#c0392b; --danger-bg:#fbeceb;
  --product:#0d9488; --sk-base:#d9d3c6; --sk-hi:rgba(255,255,255,.95);
  --sc-cat-1:#2f6fb5; --sc-cat-2:#7a4fc4; --sc-cat-3:#1f8a7a; --sc-cat-4:#c47611; --sc-cat-5:#c2416b; --sc-cat-6:#5f7d2a;
  --shadow-sm:0 1px 2px rgba(20,22,24,.04); --shadow-md:0 4px 16px rgba(20,22,24,.06); --shadow-lg:0 20px 60px rgba(20,22,24,.12);`,
};

// Tailwind gray 50..900 per theme, mapped onto each theme's surfaces / borders / text. Light themes: 50-300
// surfaces and borders, 400 muted, 600 dim, 900 text. Midnight keeps Tailwind's direction (dark: classes use
// gray-700..900 as surfaces, gray-100..400 as text): 900 bg, 800 surface, 700 border, 100 text.
const grays = {
    light: { 50: '#faf9f6', 100: '#f0eee8', 200: '#e6e3dc', 300: '#d4d0c6', 400: '#8a8f97', 500: '#6f767f', 600: '#5a626c', 700: '#3a4048', 800: '#262a2f', 900: '#1a1d20' },
    green: { 50: '#fbfaf7', 100: '#f0eee8', 200: '#e6e3dc', 300: '#d4d0c6', 400: '#8a8f97', 500: '#6f767f', 600: '#5a626c', 700: '#3a4048', 800: '#262a2f', 900: '#1a1d20' },
    slate: { 50: '#f7f9fb', 100: '#e9edf2', 200: '#dce2e9', 300: '#c5cdd6', 400: '#7d8794', 500: '#646e7b', 600: '#4a5562', 700: '#36404b', 800: '#27303a', 900: '#1c2530' },
    midnight: { 50: '#f3f4f6', 100: '#e6e8ea', 200: '#d6dbe1', 300: '#c3c9d1', 400: '#9aa3b0', 500: '#6b7382', 600: '#3a4250', 700: '#2a313c', 800: '#161a21', 900: '#0e1116' },
};

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const ch = (rgb) => rgb.join(' ');
const accentOf = (t) => t.match(/--accent:(#[0-9a-fA-F]{6})/)[1];
const hoverOf = (t) => t.match(/--accent-hover:(#[0-9a-fA-F]{6})/)[1];

function accentRamp(name) {
    const a = hex(accentOf(tokens[name]));
    const white = [255, 255, 255];
    const dark = name === 'midnight' ? hex('#0e1116') : [0, 0, 0];
    return {
        50: mix(a, white, 0.94),
        100: mix(a, white, 0.88),
        200: mix(a, white, 0.74),
        300: mix(a, white, 0.55),
        400: mix(a, white, 0.28),
        500: a,
        600: hex(hoverOf(tokens[name])),
        700: mix(a, dark, name === 'midnight' ? 0.45 : 0.3),
        800: mix(a, dark, name === 'midnight' ? 0.65 : 0.45),
        900: mix(a, dark, name === 'midnight' ? 0.8 : 0.6),
    };
}

let css = `/*
 * Ship Code themes (generated by scripts/gen-themes.cjs - edit the tokens there).
 * html[data-theme] = light (Light Paper) | slate (default) | midnight | green. Tokens shared with ShipCode QMS; the accents are
 * the TMS blues, except in green, which is QMS's Light Paper with its own green accent. Tailwind's gray, blue and sky palettes read the --sc-gray-* and --sc-accent-* channels below, so
 * existing utility classes follow the theme. Midnight also keeps
 * body[data-theme="dark"] / .dark-theme (set by the theme service) for components that only know dark:.
 */
`;
for (const name of ['slate', 'light', 'midnight', 'green']) {
    const sel = name === 'slate' ? ':root,\nhtml[data-theme="slate"]' : `html[data-theme="${name}"]`;
    const g = Object.entries(grays[name])
        .map(([k, v]) => `--sc-gray-${k}:${ch(hex(v))};`)
        .join(' ');
    const a = Object.entries(accentRamp(name))
        .map(([k, v]) => `--sc-accent-${k}:${ch(v)};`)
        .join(' ');
    css += `\n${sel} {\n  ${tokens[name]}\n  ${g}\n  ${a}\n  color-scheme: ${name === 'midnight' ? 'dark' : 'light'};\n}\n`;
}
// Shape, control sizes and fonts are the same in every theme (ShipCode QMS): 2px corners everywhere, only avatars and
// dots are round. Tailwind's rounded-sm/DEFAULT/md/lg/xl/2xl/3xl read these (ember-ui tailwind.config.js).
css += `\n:root {
  --radius:2px; --radius-sm:2px;
  --control-h:38px; --control-h-sm:30px; --control-h-grid:34px;
  --mono:"Roboto Mono", "Anuphan", ui-monospace, monospace;
}\n`;
fs.writeFileSync(out, css);
console.log('wrote', out, css.length, 'bytes');
