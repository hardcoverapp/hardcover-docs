// @vitest-environment node
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { compile } from '@mdx-js/mdx';
import remarkExcerpt from './remark-excerpt.mjs';

// A small docs folder per run: each test writes the pages it needs.
let contentDir: string;

beforeAll(() => {
    contentDir = mkdtempSync(join(tmpdir(), 'excerpt-'));
});

afterAll(() => {
    rmSync(contentDir, { recursive: true, force: true });
});

const page = (path: string, text: string) => {
    const file = join(contentDir, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    return file;
};

// Compiles a page and returns its markdown tree right after the excerpts expand.
const expand = async (path: string, text: string, locales: string[] = []) => {
    const file = page(path, text);
    let tree: any;
    await compile(
        { value: text, path: file },
        {
            remarkPlugins: [
                [remarkExcerpt, { contentDir, locales }],
                () => (t: any) => {
                    tree = structuredClone(t);
                },
            ],
        },
    );
    return tree;
};

const find = (node: any, test: (n: any) => boolean): any[] => [
    ...(test(node) ? [node] : []),
    ...(node.children ?? []).flatMap((child: any) => find(child, test)),
];

const text = (node: any): string => node.value ?? (node.children ?? []).map(text).join('');
const excerptOf = (tree: any) => find(tree, (n) => n.name === 'div')[0];
const attr = (node: any, name: string) => node.attributes.find((a: any) => a.name === name);
const headings = (node: any) => find(node, (n) => n.type === 'heading').map((h: any) => `${h.depth}:${text(h)}`);
const imports = (tree: any) => tree.children.filter((n: any) => n.type === 'mdxjsEsm').map((n: any) => n.value);

const GETTING_STARTED = `---
title: Getting Started
---
import { URLS } from "@/Consts";

## Tokens

Make a token.

## Rate Limits

There are three limits, see [the headers](#rate-limit-headers) and [OAuth](./oauth).

<a href={URLS.API_ACCOUNT_URL}>Your usage</a>

### Rate Limit Headers

Read them.

## Limitations

No regex.
`;

describe('section excerpts', () => {
    test('take the section body, up to the next heading at the same level', async () => {
        page('api/Getting-Started.mdx', GETTING_STARTED);
        const tree = await expand('api/FAQ.mdx', `---
title: FAQ
---

## How do limits work?

<Excerpt src="/api/getting-started" section="rate-limits" />
`);
        const excerpt = excerptOf(tree);
        const body = text(excerpt);

        expect(body).toContain('There are three limits');
        expect(body).toContain('Read them.');
        expect(body).not.toContain('No regex.');
        expect(body).not.toContain('Make a token.');
    });

    test('shift headings to sit under the heading the excerpt follows', async () => {
        page('api/Getting-Started.mdx', GETTING_STARTED);
        const tree = await expand('api/FAQ.mdx', `## Limits\n\n### Details\n\n<Excerpt src="/api/getting-started" section="rate-limits" />\n`);

        // Source: ## Rate Limits > ### Rate Limit Headers. Here it follows a ###, so the ### becomes ####.
        expect(headings(excerptOf(tree))).toEqual(['4:Rate Limit Headers']);
    });

    test('credit the source page and keep the copy out of search', async () => {
        page('api/Getting-Started.mdx', GETTING_STARTED);
        const tree = await expand('api/FAQ.mdx', `## Q\n\n<Excerpt src="/api/getting-started/" section="rate-limits" />\n`);
        const excerpt = excerptOf(tree);

        expect(attr(excerpt, 'data-pagefind-ignore')).toBeDefined();
        expect(attr(excerpt, 'data-excerpt').value).toBe('/api/getting-started/#rate-limits');

        const credit = find(excerpt, (n) => n.name === 'p')[0];
        expect(text(credit)).toBe('From Getting Started');
        expect(find(credit, (n) => n.type === 'link')[0].url).toBe('/api/getting-started/#rate-limits');
    });

    test('bring the imports the text uses, once', async () => {
        page('api/Getting-Started.mdx', GETTING_STARTED);
        const tree = await expand('api/FAQ.mdx', `## A\n\n<Excerpt src="/api/getting-started" section="rate-limits" />\n\n## B\n\n<Excerpt src="/api/getting-started" section="rate-limits" />\n`);

        expect(imports(tree)).toEqual(['import { URLS } from "@/Consts";']);
    });

    test('keep an import the page already has', async () => {
        page('api/Getting-Started.mdx', GETTING_STARTED);
        const tree = await expand('api/FAQ.mdx', `import { URLS } from "@/Consts";\n\n## A\n\n<Excerpt src="/api/getting-started" section="rate-limits" />\n`);

        expect(imports(tree)).toEqual(['import { URLS } from "@/Consts";']);
    });

    test('point relative and same-page links at the source page', async () => {
        page('api/Getting-Started.mdx', GETTING_STARTED);
        const tree = await expand('faq.mdx', `## Q\n\n<Excerpt src="/api/getting-started" section="rate-limits" />\n`);
        const urls = find(excerptOf(tree), (n) => n.type === 'link').map((l: any) => l.url);

        expect(urls).toContain('/api/getting-started/#rate-limit-headers');
        expect(urls).toContain('/api/getting-started/oauth');
    });

    test("curl quotes like the rest of the page (Astro does that before this plugin runs)", async () => {
        page('quotes.mdx', `## Step\n\nIt's the provider's "code".\n`);
        const tree = await expand('faq.mdx', `## Q\n\n<Excerpt src="/quotes" section="step" />\n`);

        expect(text(excerptOf(tree))).toContain('It’s the provider’s “code”.');
    });

    test('find pages by their frontmatter slug', async () => {
        page('sdk/typescript/v01.mdx', `---\ntitle: SDK\nslug: sdk/typescript/0.1\n---\n\n## Pacing\n\nThe client waits.\n`);
        const tree = await expand('faq.mdx', `## Q\n\n<Excerpt src="/sdk/typescript/0.1" section="pacing" />\n`);

        expect(text(excerptOf(tree))).toContain('The client waits.');
    });
});

describe('region excerpts', () => {
    const SPA = `---
title: SPA guide
---
import { URLS } from "@/Consts";
export const Examples = (props) => <div {...props} />;

## Step 0: Discovery

<ExcerptSource id="discovery">
To do OAuth, first know where to call. See <a href={URLS.OAUTH_DISCOVERY_URL}>discovery</a>.
</ExcerptSource>

<Examples section="endpoints" />
`;

    test('take what the source page marks, without credit when asked', async () => {
        page('api/oauth/Getting-Started-SPA.mdx', SPA);
        const tree = await expand('api/oauth/Getting-Started-Server.mdx', `## Step 0: Discovery\n\n<Excerpt src="/api/oauth/getting-started-spa" region="discovery" credit={false} />\n`);
        const excerpt = excerptOf(tree);

        expect(text(excerpt)).toContain('first know where to call');
        expect(attr(excerpt, 'data-pagefind-ignore')).toBeUndefined();
        expect(find(excerpt, (n) => n.name === 'p')).toHaveLength(0);
        expect(imports(tree)).toEqual(['import { URLS } from "@/Consts";']);
    });

    test('render the marked text on its own page with no wrapper', async () => {
        const tree = await expand('api/oauth/Getting-Started-SPA.mdx', SPA);

        expect(find(tree, (n) => n.name === 'ExcerptSource')).toHaveLength(0);
        expect(text(tree)).toContain('first know where to call');
    });
});

describe('locales', () => {
    test('prefer the same locale copy of the source, and fall back to the default', async () => {
        page('api/Getting-Started.mdx', GETTING_STARTED);
        page('it/api/Getting-Started.mdx', `---\ntitle: Per iniziare\n---\n\n## Rate Limits\n\nCi sono tre limiti.\n`);
        page('it/api/Tokens.mdx', `---\ntitle: Token\n---\n`);

        const translated = await expand('it/faq.mdx', `## Q\n\n<Excerpt src="/api/getting-started" section="rate-limits" />\n`, ['it']);
        expect(text(excerptOf(translated))).toContain('Ci sono tre limiti.');

        const fallback = await expand('it/faq.mdx', `## Q\n\n<Excerpt src="/api/getting-started" section="limitations" />\n`, ['it']);
        expect(text(excerptOf(fallback))).toContain('No regex.');
    });
});

describe('mistakes fail the build', () => {
    test('an unknown page', async () => {
        await expect(expand('faq.mdx', `<Excerpt src="/nope" section="x" />\n`)).rejects.toThrow('no docs page at /nope');
    });

    test('an unknown section, listing the ones that exist', async () => {
        page('api/Getting-Started.mdx', GETTING_STARTED);
        await expect(expand('faq.mdx', `<Excerpt src="/api/getting-started" section="limits" />\n`))
            .rejects.toThrow(/no section "limits".*rate-limits/);
    });

    test('an unknown region', async () => {
        page('api/Getting-Started.mdx', GETTING_STARTED);
        await expect(expand('faq.mdx', `<Excerpt src="/api/getting-started" region="nope" />\n`))
            .rejects.toThrow('no <ExcerptSource id="nope">');
    });

    test('both section and region, or neither', async () => {
        await expect(expand('faq.mdx', `<Excerpt src="/api/getting-started" />\n`)).rejects.toThrow('exactly one of');
        await expect(expand('faq.mdx', `<Excerpt src="/api/getting-started" section="a" region="b" />\n`)).rejects.toThrow('exactly one of');
    });

    test('an excerpt of its own page, suggesting a link', async () => {
        await expect(expand('api/Getting-Started.mdx', `${GETTING_STARTED}\n<Excerpt src="/api/getting-started" section="tokens" />\n`))
            .rejects.toThrow('Link to it instead: [text](#tokens)');
    });

    test('an excerpt inside excerpted text', async () => {
        page('api/Getting-Started.mdx', GETTING_STARTED);
        page('middle.mdx', `## Part\n\n<Excerpt src="/api/getting-started" section="tokens" />\n`);
        await expect(expand('faq.mdx', `<Excerpt src="/middle" section="part" />\n`))
            .rejects.toThrow('Excerpt the original text directly');
    });

    test('text that uses something defined on its page', async () => {
        page('guide.mdx', `export const Examples = () => null;\n\n## Step\n\n<Examples />\n`);
        await expect(expand('faq.mdx', `<Excerpt src="/guide" section="step" />\n`))
            .rejects.toThrow('uses Examples, which is defined on that page');
    });

    test('text that reads its page frontmatter', async () => {
        page('guide.mdx', `## Step\n\nThis is {frontmatter.title}.\n`);
        await expect(expand('faq.mdx', `<Excerpt src="/guide" section="step" />\n`))
            .rejects.toThrow("reads its page's frontmatter");
    });

    test('an import name this page uses for something else', async () => {
        page('api/Getting-Started.mdx', GETTING_STARTED);
        await expect(expand('faq.mdx', `import { URLS } from "@/OtherConsts";\n\n<Excerpt src="/api/getting-started" section="rate-limits" />\n`))
            .rejects.toThrow('this page imports URLS from "@/OtherConsts"');
    });

    test('a region id used twice on a page', async () => {
        await expect(expand('guide.mdx', `<ExcerptSource id="a">\nOne\n</ExcerptSource>\n\n<ExcerptSource id="a">\nTwo\n</ExcerptSource>\n`))
            .rejects.toThrow('is used twice on this page');
    });
});
