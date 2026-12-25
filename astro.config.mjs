import {defineConfig} from 'astro/config';
import starlight from '@astrojs/starlight';
import tailwindcss from '@tailwindcss/vite';

import react from "@astrojs/react";

import {URLS} from './src/Consts';
import {useTranslation} from './src/lib/utils'
import {SOCIAL_LINKS} from './src/lib/social';
import rehypeExternalLinks from './src/plugins/rehype-external-links.mjs';
import remarkExcerpt from './src/plugins/remark-excerpt.mjs';
import {unified} from '@astrojs/markdown-remark';
import {readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {prereleaseLabel} from './src/components/SdkExplorer/lib/releases';

// The one host whose traffic is real. Everything else — preview builds, the
// testing server, a local `astro preview` — must not report into it.
const docsHost = new URL(URLS.DOCS).hostname;

// The SDK minor versions with docs ("0.1"), newest first: one per synced
// catalog (scripts/sync-sdk-catalog.mjs).
function sdkVersions(language) {
    if (language !== 'typescript') return [];

    return readdirSync('./src/components/SdkExplorer/catalogs')
        .filter((file) => file.endsWith('.json'))
        .map((file) => file.replace(/\.json$/, ''))
        .sort((a, b) => {
            const [aMajor, aMinor] = a.split('.').map(Number);
            const [bMajor, bMinor] = b.split('.').map(Number);
            return bMajor - aMajor || bMinor - aMinor;
        });
}

// https://astro.build/config
// Starlight's locales, also handed to the Excerpt plugin so a translated page
// excerpts the same locale's copy of the source when there is one.
const LOCALES = {
        // 'es': {
        //     label: useTranslation('lang.label', 'es'),
        //     lang: useTranslation('lang.code', 'es'),
        // },
        // 'fr': {
        //     label: useTranslation('lang.label', 'fr'),
        //     lang: useTranslation('lang.code', 'fr')
        // },
        // 'it': {
        //     label: useTranslation('lang.label', 'it'),
        //     lang: useTranslation('lang.code', 'it')
        // },
        // 'pl': {
        //     label: useTranslation('lang.label', 'pl'),
        //     lang: useTranslation('lang.code', 'pl')
        // },
        root: {
            label: useTranslation('lang.label', 'en'),
            lang: useTranslation('lang.code', 'en')
        },
    };

export default defineConfig({
    favicon: './src/assets/hardcover.svg',
    integrations: [starlight({
        components: {
            SocialIcons: './src/components/SocialIcons.astro',
            EditLink: './src/components/PageEdit.astro',
            LastUpdated: './src/components/LastUpdated.astro',
            Footer: './src/components/SiteFooter.astro',
            Header: './src/components/SiteHeader.astro',
            MobileMenuFooter: './src/components/MobileMenuFooter.astro',
            SiteTitle: './src/components/SiteTitle.astro'
        },
        customCss: ['./src/styles/tailwind.css', './src/styles/docs-theme.css'],
        defaultLocale: 'root',
        editLink: {
            baseUrl: URLS.GITHUB_EDIT
        },
        head: [
            // Analytics — loaded only on the real host. The tag reports as
            // docs.hardcover.app wherever it runs, so a testing deploy would
            // otherwise land in production's numbers. The check is at runtime
            // because the host isn't knowable at build time: testing deploys are
            // production builds too. Plausible already ignores localhost.
            {
                tag: 'script',
                content: [
                    `if(location.hostname===${JSON.stringify(docsHost)}){`,
                    `var s=document.createElement('script');`,
                    `s.defer=true;`,
                    `s.dataset.domain=${JSON.stringify(docsHost)};`,
                    `s.src='https://plausible.hardcover.app/js/script.js';`,
                    `document.head.appendChild(s);`,
                    `}`,
                ].join(''),
            },
            // Applies the saved text size before first paint so the page doesn't
            // reflow. Theme is handled by Starlight's own ThemeProvider.
            {
                tag: 'script',
                content: `try{var t=localStorage.getItem('hc-text-size');if(t)document.documentElement.dataset.textSize=t}catch(e){}`,
            },
            // Open Graph image for rich link previews (Discord, Slack, etc.)
            {
                tag: 'meta',
                attrs: {
                    property: 'og:image',
                    content: 'https://docs.hardcover.app/og-image.png',
                },
            },
            {
                tag: 'meta',
                attrs: {
                    property: 'og:image:width',
                    content: '1200',
                },
            },
            {
                tag: 'meta',
                attrs: {
                    property: 'og:image:height',
                    content: '630',
                },
            },
            // Twitter/X card meta tags
            {
                tag: 'meta',
                attrs: {
                    name: 'twitter:card',
                    content: 'summary_large_image',
                },
            },
            {
                tag: 'meta',
                attrs: {
                    name: 'twitter:image',
                    content: 'https://docs.hardcover.app/og-image.png',
                },
            },
            // Theme color for Discord embeds
            {
                tag: 'meta',
                attrs: {
                    name: 'theme-color',
                    content: '#6366f1',
                },
            },
        ],
        lastUpdated: true,
        locales: LOCALES,
        logo: {
            src: './src/assets/hardcover.svg'
        },
        sidebar: [
            {
                label: useTranslation('sidebar.community.title', 'en'),
                collapsed: false,
                items: [
                    {
                        label: useTranslation('sidebar.community.showcase', 'en'),
                        slug: 'showcase',
                    }
                ]
            },
            {
                label: useTranslation('sidebar.api.title', 'en'),
                collapsed: true,
                items: [
                    {
                        label: useTranslation('sidebar.api.gettingStarted', 'en'),
                        slug: 'api/getting-started',
                        translations: {
                            es: useTranslation('sidebar.api.gettingStarted', 'es'),
                            fr: useTranslation('sidebar.api.gettingStarted', 'fr'),
                            it: useTranslation('sidebar.api.gettingStarted', 'it'),
                            pl: useTranslation('sidebar.api.gettingStarted', 'pl')
                        }
                    },
                    {
                        label: useTranslation('sidebar.api.faq', 'en'),
                        slug: 'api/faq',
                        translations: {
                            es: useTranslation('sidebar.api.faq', 'es'),
                            fr: useTranslation('sidebar.api.faq', 'fr'),
                            it: useTranslation('sidebar.api.faq', 'it'),
                            pl: useTranslation('sidebar.api.faq', 'pl')
                        }
                    },
                    {
                        label: useTranslation('sidebar.api.authentication', 'en'),
                        translations: {
                            es: useTranslation('sidebar.api.authentication', 'es'),
                            fr: useTranslation('sidebar.api.authentication', 'fr'),
                            it: useTranslation('sidebar.api.authentication', 'it'),
                            pl: useTranslation('sidebar.api.authentication', 'pl')
                        },
                        collapsed: true,
                        items: [
                            {
                                label: useTranslation('sidebar.api.oauth', 'en'),
                                slug: 'api/oauth',
                                translations: {
                                    es: useTranslation('sidebar.api.oauth', 'es'),
                                    fr: useTranslation('sidebar.api.oauth', 'fr'),
                                    it: useTranslation('sidebar.api.oauth', 'it'),
                                    pl: useTranslation('sidebar.api.oauth', 'pl')
                                }
                            },
                            {
                                label: useTranslation('sidebar.api.oauthGuides', 'en'),
                                translations: {
                                    es: useTranslation('sidebar.api.oauthGuides', 'es'),
                                    fr: useTranslation('sidebar.api.oauthGuides', 'fr'),
                                    it: useTranslation('sidebar.api.oauthGuides', 'it'),
                                    pl: useTranslation('sidebar.api.oauthGuides', 'pl')
                                },
                                collapsed: true,
                                items: [{ autogenerate: {directory: 'api/OAuth'} }],
                            },
                            {
                                label: useTranslation('sidebar.api.patLinkBuilder', 'en'),
                                slug: 'api/pat-link-builder',
                                translations: {
                                    es: useTranslation('sidebar.api.patLinkBuilder', 'es'),
                                    fr: useTranslation('sidebar.api.patLinkBuilder', 'fr'),
                                    it: useTranslation('sidebar.api.patLinkBuilder', 'it'),
                                    pl: useTranslation('sidebar.api.patLinkBuilder', 'pl')
                                }
                            }
                        ],
                    },
                    {
                        label: useTranslation('sidebar.api.guides', 'en'),
                        translations: {
                            es: useTranslation('sidebar.api.guides', 'es'),
                            fr: useTranslation('sidebar.api.guides', 'fr'),
                            it: useTranslation('sidebar.api.guides', 'it'),
                            pl: useTranslation('sidebar.api.guides', 'pl')
                        },
                        collapsed: true,
                        items: [{ autogenerate: {directory: 'api/guides'} }],
                    },
                    {
                        label: useTranslation('sidebar.api.reference', 'en'),
                        translations: {
                            es: useTranslation('sidebar.api.reference', 'es'),
                            fr: useTranslation('sidebar.api.reference', 'fr'),
                            it: useTranslation('sidebar.api.reference', 'it'),
                            pl: useTranslation('sidebar.api.reference', 'pl')
                        },
                        collapsed: true,
                        items: [
                            {
                                label: useTranslation('sidebar.api.limits', 'en'),
                                slug: 'api/limits',
                                translations: {
                                    es: useTranslation('sidebar.api.limits', 'es'),
                                    fr: useTranslation('sidebar.api.limits', 'fr'),
                                    it: useTranslation('sidebar.api.limits', 'it'),
                                    pl: useTranslation('sidebar.api.limits', 'pl')
                                }
                            },
                            {
                                label: useTranslation('sidebar.api.errors', 'en'),
                                slug: 'api/errors',
                                translations: {
                                    es: useTranslation('sidebar.api.errors', 'es'),
                                    fr: useTranslation('sidebar.api.errors', 'fr'),
                                    it: useTranslation('sidebar.api.errors', 'it'),
                                    pl: useTranslation('sidebar.api.errors', 'pl')
                                }
                            },
                            {
                                label: useTranslation('sidebar.api.actions', 'en'),
                                slug: 'api/graphql/actions',
                                translations: {
                                    es: useTranslation('sidebar.api.actions', 'es'),
                                    fr: useTranslation('sidebar.api.actions', 'fr'),
                                    it: useTranslation('sidebar.api.actions', 'it'),
                                    pl: useTranslation('sidebar.api.actions', 'pl')
                                }
                            },
                            {
                                label: useTranslation('sidebar.api.atproto', 'en'),
                                slug: 'api/atproto',
                            },
                            {
                                label: useTranslation('sidebar.api.schemas', 'en'),
                                translations: {
                                    es: useTranslation('sidebar.api.schemas', 'es'),
                                    fr: useTranslation('sidebar.api.schemas', 'fr'),
                                    it: useTranslation('sidebar.api.schemas', 'it'),
                                    pl: useTranslation('sidebar.api.schemas', 'pl')
                                },
                                collapsed: true,
                                items: [{ autogenerate: {directory: 'api/GraphQL/Schemas'} }],
                            }
                        ],
                    }
                ]
            },
            {
                label: useTranslation('sidebar.sdk.title', 'en'),
                collapsed: true,
                items: [
                    {
                        label: useTranslation('sidebar.sdk.overview', 'en'),
                        slug: 'sdk',
                    },
                    {
                        label: useTranslation('sidebar.sdk.typescript', 'en'),
                        items: [
                            {
                                label: useTranslation('sidebar.sdk.overview', 'en'),
                                slug: 'sdk/typescript',
                            },
                            {
                                label: useTranslation('sidebar.sdk.changelog', 'en'),
                                slug: 'sdk/typescript/changelog',
                            },
                            // One group per documented minor version, newest first and open.
                            ...sdkVersions('typescript').map((version, i) => ({
                                label: `${version}.x`,
                                // Pre-releases (0.x, or tagged like 1.0.0-beta.2) say so, like the
                                // banner on their pages; the newest stable version is Latest, in green.
                                badge: prereleaseLabel('typescript', version)
                                    ? 'Pre-release'
                                    : i === 0 ? { text: 'Latest', variant: 'success' } : undefined,
                                collapsed: i > 0,
                                items: [
                                    { label: useTranslation('sidebar.sdk.overview', 'en'), slug: `sdk/typescript/${version}` },
                                    { label: useTranslation('sidebar.sdk.gettingStarted', 'en'), slug: `sdk/typescript/${version}/getting-started` },
                                    { label: useTranslation('sidebar.sdk.clientAndHelpers', 'en'), slug: `sdk/typescript/${version}/client-and-helpers` },
                                    {
                                        label: useTranslation('sidebar.sdk.guides', 'en'),
                                        items: [{ autogenerate: { directory: `sdk/typescript/${version}/guides` } }],
                                    },
                                    {
                                        label: useTranslation('sidebar.sdk.resources', 'en'),
                                        collapsed: true,
                                        items: [{ autogenerate: { directory: `sdk/typescript/${version}/resources` } }],
                                    },
                                ],
                            })),
                        ],
                    },
                ],
            },
            {
                label: useTranslation('sidebar.contributing.title', 'en'),
                collapsed: true,
                items: [
                    'contributing/api-docs',
                    'showcase/submit',
                    'contributing/astro-components',
                    'contributing/frontmatter',
                    'contributing/librarian-guides',
                    'contributing/react-components',
                    'contributing/translating-documentation',
                    'contributing/using-translations',
                ],
                translations: {
                    es: useTranslation('sidebar.contributing.title', 'es'),
                    fr: useTranslation('sidebar.contributing.title', 'fr'),
                    it: useTranslation('sidebar.contributing.title', 'it'),
                    pl: useTranslation('sidebar.contributing.title', 'pl')
                }
            },
            {
                label: useTranslation('sidebar.librarians.title', 'en'),
                collapsed: true,
                items: [
                    {
                        label: useTranslation('sidebar.librarians.gettingStarted', 'en'),
                        slug: 'librarians/getting-started',
                    
                        translations: {
                            es: useTranslation('sidebar.librarians.gettingStarted', 'es'),
                            fr: useTranslation('sidebar.librarians.gettingStarted', 'fr'),
                            it: useTranslation('sidebar.librarians.gettingStarted', 'it'),
                            pl: useTranslation('sidebar.librarians.gettingStarted', 'pl')
                        }
                    },
                    // {
                    //     label: useTranslation('sidebar.librarians.editing', 'en'),
                    //     slug: 'librarians/editing',

                    //     translations: {
                    //         es: useTranslation('sidebar.librarians.editing', 'es'),
                    //         fr: useTranslation('sidebar.librarians.editing', 'fr'),
                    //         it: useTranslation('sidebar.librarians.editing', 'it'),
                    //         pl: useTranslation('sidebar.librarians.editing', 'pl')
                    //     }
                    // },
                    {
                        label: useTranslation('sidebar.librarians.faq', 'en'),
                        slug: 'librarians/faq',

                        translations: {
                            es: useTranslation('sidebar.librarians.faq', 'es'),
                            fr: useTranslation('sidebar.librarians.faq', 'fr'),
                            it: useTranslation('sidebar.librarians.faq', 'it'),
                            pl: useTranslation('sidebar.librarians.faq', 'pl')
                        }
                    },
                    {
                        label: useTranslation('sidebar.librarians.resources', 'en'),
                        items: [{ autogenerate: {directory: 'librarians/Resources'} }],

                        translations: {
                            es: useTranslation('sidebar.librarians.resources', 'es'),
                            fr: useTranslation('sidebar.librarians.resources', 'fr'),
                            it: useTranslation('sidebar.librarians.resources', 'it'),
                            pl: useTranslation('sidebar.librarians.resources', 'pl')
                        }
                    },
                    {
                        label: useTranslation('sidebar.librarians.standards', 'en'),
                        items: [{ autogenerate: {directory: 'librarians/Standards'} }],

                        translations: {
                            es: useTranslation('sidebar.librarians.standards', 'es'),
                            fr: useTranslation('sidebar.librarians.standards', 'fr'),
                            it: useTranslation('sidebar.librarians.standards', 'it'),
                            pl: useTranslation('sidebar.librarians.standards', 'pl')
                        }
                    }
                ],

                translations: {
                    es: useTranslation('sidebar.librarians.title', 'es'),
                    fr: useTranslation('sidebar.librarians.title', 'fr'),
                    it: useTranslation('sidebar.librarians.title', 'it'),
                    pl: useTranslation('sidebar.librarians.title', 'pl')
                }
            }
        ],
        // Shared with the SocialIcons override, which renders these itself.
        social: [...SOCIAL_LINKS],
        title: {
            en: useTranslation('site.title', 'en'),
        }
    }), react()],
    markdown: {
        // Sätteri is Astro's default Markdown processor and does not run remark or
        // rehype plugins. Opting into the unified processor is what keeps them
        // working; `markdown.rehypePlugins` on its own is deprecated and, since
        // astro 7.1.x, fails the build outright.
        processor: unified({
            // <Excerpt> shows part of another page here instead of a copy of it.
            remarkPlugins: [[remarkExcerpt, {
                contentDir: fileURLToPath(new URL('./src/content/docs', import.meta.url)),
                locales: Object.keys(LOCALES).filter((locale) => locale !== 'root'),
            }]],
            // Off-site links in prose open in a new tab; markdown has no syntax for it.
            rehypePlugins: [[rehypeExternalLinks, {site: URLS.DOCS}]],
        }),
    },
    site: URLS.DOCS,
    vite: {
        plugins: [tailwindcss()],
        resolve: {
            alias: {
                '@': '/src'
            }
        },
        optimizeDeps: {
            include: []
        }
    }
});
