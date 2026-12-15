// A Tailwind palette (50-900) read from the theme's channel variables (--sc-<name>-<shade>: "r g b").
const themeRamp = (name) => Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((shade) => [shade, `rgb(var(--sc-${name}-${shade}) / <alpha-value>)`]));

/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ['class', '[data-theme="dark"]'],
    content: [
        './app/**/*.{hbs,js}',
        './addon/**/*.{hbs,js}',
        './addon/**/*.css',
        // The addon also configures its host application, so resolve installed
        // packages from the build cwd, matching the local app/addon paths above.
        ...require('./lib/tailwind-content')(),
    ],
    safelist: [
        {
            pattern: /(py|px|mx|my|gap)-[1-9][0-9]?/,
        },
        // Custom field groups build their grid from data (`lg:grid-cols-{{grid_size}}`,
        // `col-span-{{colSpan}}`), which the content scanner cannot see.
        {
            pattern: /grid-cols-[1-3]/,
            variants: ['lg'],
        },
        {
            pattern: /col-span-[1-3]/,
        },
    ],
    theme: {
        extend: {
            // 2px corners everywhere (--radius, themes.css); rounded-full stays for avatars and dots. This config compiles the whole console's CSS (lib/postcss-options.js), so the mapping
            // must live here — the console's own tailwind.config.js is not used for the build.
            borderRadius: {
                sm: 'var(--radius-sm, 2px)',
                DEFAULT: 'var(--radius, 2px)',
                md: 'var(--radius, 2px)',
                lg: 'var(--radius, 2px)',
                xl: 'var(--radius, 2px)',
                '2xl': 'var(--radius, 2px)',
                '3xl': 'var(--radius, 2px)',
            },
            // The host app sets the console font in --sc-font-sans (Ship Code: Anuphan); hosts that do not
            // define it keep the previous stack.
            fontFamily: {
                sans: ['var(--sc-font-sans, "Inter UI", Arial, Helvetica, sans-serif)'],
                mono: ['var(--mono, ui-monospace, monospace)'],
            },
            gridTemplateColumns: {
                span: ['span 1', 'span 2', 'span 3', 'span 4', 'span 5', 'span 6', 'span 7', 'span 8', 'span 9', 'span 10', 'span 11', 'span 12'],
            },
            ringColor: {
                DEFAULT: 'transparent',
            },
            colors: {
                // Theme-driven palettes (addon/styles/layout/themes.css, html[data-theme]): gray follows the theme's
                // surfaces / borders / text, and the primary palettes (sky = primary buttons, blue = active states
                // and links) follow its accent. Opacity modifiers keep working through <alpha-value>.
                gray: themeRamp('gray'),
                sky: themeRamp('accent'),
                blue: themeRamp('accent'),
                // Semantic theme colours for new markup (bg-surface, text-dim, border-line, bg-accent-bg ...).
                bg: 'var(--bg)',
                surface: { DEFAULT: 'var(--surface)', 2: 'var(--surface-2)', 3: 'var(--surface-3)' },
                line: { DEFAULT: 'var(--border)', bright: 'var(--border-bright)' },
                ink: { DEFAULT: 'var(--text)', dim: 'var(--text-dim)', muted: 'var(--text-muted)' },
                accent: { DEFAULT: 'var(--accent)', bg: 'var(--accent-bg)', hover: 'var(--accent-hover)', fg: 'var(--accent-fg)' },
                status: {
                    pending: 'var(--pending)',
                    'pending-bg': 'var(--pending-bg)',
                    progress: 'var(--progress)',
                    'progress-bg': 'var(--progress-bg)',
                    complete: 'var(--complete)',
                    'complete-bg': 'var(--complete-bg)',
                    closed: 'var(--closed)',
                    'closed-bg': 'var(--closed-bg)',
                    over: 'var(--over)',
                },
                nightsky: {
                    100: '#0d2f57',
                    200: '#092340',
                    300: '#06172a',
                    400: '#030b14',
                },
                night: {
                    801: '#222C3C',
                    802: '#202A3A',
                    803: '#1D2737',
                    804: '#1B2535',
                    805: '#182232',
                    901: '#131B2B',
                    902: '#111929',
                    903: '#0E1626',
                    904: '#0C1424',
                    905: '#091121',
                },
                midnight: {
                    100: '#555555',
                    200: '#484848',
                    300: '#3b3b3b',
                    400: '#2e2e2e',
                    500: '#222222',
                    600: '#151515',
                    700: '#080808',
                },
                moregray: {
                    750: '#283345',
                    850: '#212a38',
                },
            },
            boxShadow: {
                xs: '0 0 0 1px rgba(0,0,0, 0.05)',
                'light-xs': '0 0 0 1px rgba(212,220,236, 0.05)',
                'light-sm': '0 1px 2px 0 rgba(212,220,236, 0.05)',
                light: '0 1px 3px 0 rgba(212,220,236, 0.1), 0 1px 2px 0 rgba(212,220,236, 0.06)',
                'light-md': '0 4px 6px -1px rgba(212,220,236, 0.1), 0 2px 4px -1px rgba(212,220,236, 0.06)',
                'light-lg': '0 10px 15px -3px rgba(212,220,236, 0.1), 0 4px 6px -2px rgba(212,220,236, 0.05)',
                'light-xl': '0 20px 25px -5px rgba(212,220,236, 0.1), 0 10px 10px -5px rgba(212,220,236, 0.04)',
                'light-2xl': '0 25px 50px -12px rgba(212,220,236, 0.25)',
                'light-3xl': '0 35px 60px -15px rgba(212,220,236, 0.3)',
                pop: '0 0 2.25rem #d4dcec',
                'pop-less': '0 0 1rem #d4dcec',
                'pop-lesser': '0 0 .5rem #d4dcec',
                'pop-least': '0 0 .25rem #d4dcec',
                'dark-overlay': '-5px 10px 13px 3px rgba(0,0,0,0.3)',
                'dark-overlay-gray': '-5px 10px 13px 3px rgba(26, 32, 44, .5)',
                'overlay-inner': 'inset 0 1px 5px 0 rgba(0, 0, 0, 0.3)',
                'next-nav': 'rgba(0 0 0 / 35%) 0px 7px 32px',
            },
            width: {
                70: '18rem',
                74: '22rem',
                78: '26rem',
                82: '28rem',
                86: '30rem',
            },
            spacing: {
                70: '18rem',
                74: '22rem',
                78: '26rem',
                82: '28rem',
                86: '30rem',
            },
        },
    },
    variants: {
        boxShadow: ['responsive', 'hover', 'focus', 'group-focus', 'dark'],
        backgroundColor: ['responsive', 'hover', 'focus', 'dark', 'dark-hover', 'dark-group-hover', 'dark-even', 'dark-odd'],
        borderColor: ['responsive', 'hover', 'focus', 'dark', 'dark-disabled', 'dark-focus', 'dark-focus-within'],
        border: ['hover', 'focus', 'dark', 'dark-disabled', 'dark-focus'],
        textColor: ['responsive', 'hover', 'focus', 'dark', 'dark-hover', 'dark-active', 'dark-placeholder'],
        maxWidth: ['responsive', 'hover', 'focus'],
    },
    plugins: [require('@tailwindcss/forms')],
};
