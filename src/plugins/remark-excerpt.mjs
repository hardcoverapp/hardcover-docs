/**
 * `<Excerpt>`: show a part of another docs page here, without copying it.
 *
 *     <Excerpt src="/api/getting-started" section="rate-limits" />
 *     <Excerpt src="/api/oauth/getting-started-spa" region="discovery" credit={false} />
 *
 * `section` takes everything under a heading (by its id) up to the next heading
 * of the same or a higher level. `region` takes what the source page wraps in
 * `<ExcerptSource id="…">…</ExcerptSource>`, for text that isn't a whole section.
 * Text lives on one page and everywhere else shows it, so the copies can't drift.
 *
 * This runs on the markdown tree before MDX compiles, so an excerpt becomes part
 * of the page showing it: components render there and read that page's locale,
 * headings join its table of contents (shifted to sit under the heading the
 * excerpt is placed after).
 *
 * By default the excerpt ends with a "From <page>" link and is left out of
 * search, so search sends readers to the page that owns the text. `credit={false}`
 * is for text shared between peer pages (like the steps every OAuth guide has),
 * where the text belongs to each page equally.
 *
 * Mistakes fail the build rather than render nothing: an unknown page, section
 * or region, an excerpt of its own page, an excerpt inside an excerpt, and text
 * that uses something it can't bring along (a value defined on the source page,
 * or the source page's `frontmatter`).
 *
 * Imports the excerpted text uses come along with it. Excerpts read the source
 * file when the showing page renders, and Astro only re-renders a page when its
 * own file changes, so in `astro dev` an edit to a source shows up on the pages
 * excerpting it after a dev server restart. Builds always read the current text.
 */
import {readFileSync, readdirSync} from 'node:fs';
import {dirname, extname, join, relative, resolve, sep} from 'node:path';
import GithubSlugger, {slug as githubSlug} from 'github-slugger';
import remarkSmartypants from 'remark-smartypants';
import {getTranslationNode} from '../lib/translations';

const EXCERPT = 'Excerpt';
const SOURCE = 'ExcerptSource';

/** Fails the build with the file and position, in the same shape every time. */
function fail(file, node, message) {
    const where = node?.position?.start ? `:${node.position.start.line}` : '';
    throw new Error(`Excerpt in ${file}${where}: ${message}`);
}

// ---------------------------------------------------------------------------
// Pages and routes

/** The content collection's id for a file, the way Astro's glob loader makes it. */
function idForFile(contentDir, file) {
    const rel = relative(contentDir, file);
    const withoutExt = rel.slice(0, -extname(rel).length);
    return withoutExt.split(sep).map((segment) => githubSlug(segment)).join('/').replace(/(^|\/)index$/, '');
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

/** A plain `key: value` from frontmatter; enough for `title` and `slug`. */
function frontmatterValue(text, key) {
    const block = FRONTMATTER.exec(text)?.[1] ?? '';
    const line = new RegExp(`^${key}:\\s*(.+?)\\s*$`, 'm').exec(block)?.[1];
    return line?.replace(/^(['"])(.*)\1$/, '$2');
}

/** Every docs page by route id. Read per build of a page that has an excerpt. */
function pagesById(contentDir) {
    const pages = new Map();

    const walk = (dir) => {
        for (const entry of readdirSync(dir, {withFileTypes: true})) {
            const path = join(dir, entry.name);
            if (entry.isDirectory()) walk(path);
            else if (/\.mdx?$/.test(entry.name)) {
                const text = readFileSync(path, 'utf8');
                const slug = frontmatterValue(text, 'slug');
                pages.set(slug ? slug.replace(/^\/|\/$/g, '') : idForFile(contentDir, path), path);
            }
        }
    };

    walk(contentDir);
    return pages;
}

/** `/api/getting-started/` → `api/getting-started`. */
const routeId = (src) => src.trim().replace(/^\/+|\/+$/g, '').toLowerCase();

// ---------------------------------------------------------------------------
// Tree helpers

/** Calls `visit(node, parent, index)` for every node, depth first. */
function walk(node, visit, parent = null, index = null) {
    visit(node, parent, index);
    node.children?.forEach((child, i) => walk(child, visit, node, i));
}

const textOf = (node) => node.value ?? (node.children ?? []).map(textOf).join('');

const isElement = (node, name) =>
    (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') && node.name === name;

/** A string attribute, a `{true}` / `{false}` expression as a boolean, or undefined. */
function attribute(node, name) {
    const attr = node.attributes?.find((a) => a.type === 'mdxJsxAttribute' && a.name === name);
    if (!attr) return undefined;
    if (attr.value === null) return true;
    if (typeof attr.value === 'string') return attr.value;
    const expression = attr.value.value.trim();
    if (expression === 'true') return true;
    if (expression === 'false') return false;
    return expression;
}

/** Heading ids for a tree, in document order, as Astro assigns them. */
function headingIds(tree) {
    const slugger = new GithubSlugger();
    const ids = new Map();
    walk(tree, (node) => {
        if (node.type === 'heading') ids.set(node, slugger.slug(textOf(node)));
    });
    return ids;
}

/** Depth of the last top-level heading before `offset`, or 1 (the page title). */
function depthBefore(tree, offset) {
    let depth = 1;
    for (const node of tree.children) {
        if (node.position?.start.offset >= offset) break;
        if (node.type === 'heading') depth = node.depth;
    }
    return depth;
}

/** Names the JSX and expressions in `nodes` refer to (over-collects; that's fine). */
function namesUsed(nodes) {
    const names = new Set();

    const fromEstree = (estree) => {
        const visit = (value) => {
            if (!value || typeof value !== 'object') return;
            if (Array.isArray(value)) return value.forEach(visit);
            if (value.type === 'Identifier') names.add(value.name);
            if (value.type === 'JSXIdentifier' && /^[A-Z]/.test(value.name)) names.add(value.name);
            for (const [key, child] of Object.entries(value)) {
                if (key !== 'loc' && key !== 'range' && key !== 'position') visit(child);
            }
        };
        visit(estree);
    };

    for (const root of nodes) {
        walk(root, (node) => {
            if (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') {
                const base = node.name?.split('.')[0];
                if (base && /^[A-Z]/.test(base)) names.add(base);
                for (const attr of node.attributes ?? []) {
                    fromEstree(attr.data?.estree ?? attr.value?.data?.estree);
                }
            }
            if (node.type === 'mdxFlowExpression' || node.type === 'mdxTextExpression') {
                fromEstree(node.data?.estree);
            }
        });
    }

    return names;
}

/** `local name → {from, statement}` for a page's imports, plus its own definitions. */
function bindings(tree) {
    const imports = new Map();
    const defined = new Set();

    for (const node of tree.children) {
        if (node.type !== 'mdxjsEsm') continue;
        for (const statement of node.data?.estree?.body ?? []) {
            if (statement.type === 'ImportDeclaration') {
                for (const spec of statement.specifiers) {
                    imports.set(spec.local.name, {
                        from: statement.source.value,
                        imported: spec.type === 'ImportSpecifier' ? spec.imported.name
                            : spec.type === 'ImportDefaultSpecifier' ? 'default' : '*',
                    });
                }
            } else {
                // `export const X = …`, `export function X`, and plain declarations.
                const declaration = statement.declaration ?? statement;
                for (const d of declaration.declarations ?? []) {
                    if (d.id?.name) defined.add(d.id.name);
                }
                if (declaration.id?.name) defined.add(declaration.id.name);
            }
        }
    }

    return {imports, defined};
}

/** The import line for one binding, written for the page that will show it. */
function importLine(name, {from, imported}) {
    if (imported === 'default') return `import ${name} from ${JSON.stringify(from)};`;
    if (imported === '*') return `import * as ${name} from ${JSON.stringify(from)};`;
    const spec = imported === name ? name : `${imported} as ${name}`;
    return `import { ${spec} } from ${JSON.stringify(from)};`;
}

// ---------------------------------------------------------------------------
// The plugin

/**
 * @param {object} options
 * @param {string} options.contentDir  Absolute path to `src/content/docs`.
 * @param {string[]} [options.locales] Locale folders (`it`, `es`…); a page in one
 *   prefers that locale's copy of the source and falls back to the default.
 * @param {boolean | object} [options.smartypants] Match Astro's `smartypants`
 *   setting. Astro curls quotes before plugins like this one run, so excerpted
 *   text gets the same treatment here.
 */
export default function remarkExcerpt({contentDir, locales = [], smartypants = true} = {}) {
    const processor = this;
    const parse = (text) => processor.parse(text);
    const typography = smartypants === false ? null
        : remarkSmartypants(typeof smartypants === 'object' ? smartypants : {});

    return (tree, vfile) => {
        const hostFile = vfile.path ? resolve(vfile.path) : '(unknown file)';
        const hostName = vfile.path ? relative(contentDir, hostFile) : hostFile;

        // Source pages keep their marked text; the marker itself renders nothing.
        unwrapSources(tree, hostName);

        const excerpts = [];
        walk(tree, (node, parent, index) => {
            if (isElement(node, EXCERPT)) excerpts.push({node, parent, index});
        });
        if (excerpts.length === 0) return;

        const pages = pagesById(contentDir);
        const host = bindings(tree);
        const hostLocale = locales.find((l) => hostName.startsWith(l + sep));
        const added = new Map();

        // Replace from the end, so earlier indexes stay valid.
        for (const {node, parent, index} of excerpts.reverse()) {
            const replacement = expand(node);
            parent.children.splice(index, 1, ...replacement);
        }

        // New imports go first, after the page's own.
        const esm = [...added.values()].map((line) => parse(line).children[0]);
        tree.children.unshift(...esm);

        function expand(node) {
            const src = attribute(node, 'src');
            const section = attribute(node, 'section');
            const region = attribute(node, 'region');
            const credit = attribute(node, 'credit') ?? true;

            if (typeof src !== 'string' || !src.startsWith('/')) {
                fail(hostName, node, 'needs src="/route/of/the/page" (a site path starting with /).');
            }
            if ((section === undefined) === (region === undefined)) {
                fail(hostName, node, 'needs exactly one of section="heading-id" or region="name".');
            }

            const id = routeId(src);
            const anchor = section ?? region;
            const candidates = [hostLocale && pages.get(`${hostLocale}/${id}`), pages.get(id)].filter(Boolean);
            if (candidates.length === 0) fail(hostName, node, `no docs page at ${src}.`);
            if (candidates.includes(hostFile)) {
                fail(hostName, node, `points to its own page (${anchor}). Link to it instead: [text](#${anchor})`);
            }

            // A translated page that doesn't have this part yet falls back to the default copy.
            let picked = null;
            let missing = null;
            for (const file of candidates) {
                const text = readFileSync(file, 'utf8');
                // Blank lines keep positions, so line numbers in errors stay right.
                const tree = parse(text.replace(FRONTMATTER, (m) => m.replace(/[^\n]/g, '')));
                const slice = section !== undefined ? sliceSection(tree, section) : sliceRegion(tree, region);
                if (slice.nodes) {
                    picked = {file, text, tree, ...slice};
                    break;
                }
                missing = {file, known: slice.known};
            }
            if (!picked) {
                const what = section !== undefined ? `no section "${section}"` : `no <${SOURCE} id="${region}">`;
                const known = missing.known.length ? ` On that page: ${missing.known.join(', ')}` : '';
                fail(hostName, node, `${relative(contentDir, missing.file)} has ${what}.${known}`);
            }

            const {file: sourceFile, text: sourceText, tree: source, nodes, contextDepth} = picked;
            const sourceName = relative(contentDir, sourceFile);

            walk({type: 'root', children: nodes}, (inner) => {
                if (isElement(inner, EXCERPT)) {
                    fail(sourceName, inner, `is inside text excerpted by ${hostName}. Excerpt the original text directly instead.`);
                }
            });
            unwrapSources({type: 'root', children: nodes}, sourceName);

            bringImports(nodes, source, sourceFile, sourceName, node);
            shiftHeadings(nodes, depthBefore(tree, node.position?.start.offset ?? Infinity) - contextDepth);
            rebaseLinks(nodes, sourceFile, hostFile, `/${id}/`);
            typography?.({type: 'root', children: nodes});

            const title = frontmatterValue(sourceText, 'title') ?? id;
            const href = section !== undefined ? `/${id}/#${section}` : `/${id}/`;
            return [wrap(nodes, {src: `/${id}/`, anchor, credit, title, href})];
        }

        /** Imports the excerpt uses that this page doesn't have yet. */
        function bringImports(nodes, source, sourceFile, sourceName, node) {
            const from = bindings(source);
            const used = namesUsed(nodes);

            if (used.has('frontmatter')) {
                fail(hostName, node, `the text from ${sourceName} reads its page's frontmatter, which would be this page's here.`);
            }

            for (const name of used) {
                if (from.defined.has(name)) {
                    fail(hostName, node, `the text from ${sourceName} uses ${name}, which is defined on that page. Excerpt around it, or move it to a component.`);
                }
                const binding = from.imports.get(name);
                if (!binding) continue;

                // Relative imports are rewritten to point at the same file from here.
                const target = binding.from.startsWith('.')
                    ? {...binding, from: relativeSpecifier(hostFile, resolve(dirname(sourceFile), binding.from))}
                    : binding;

                const mine = host.imports.get(name);
                if (mine) {
                    const same = mine.imported === target.imported &&
                        resolveSpecifier(mine.from, hostFile) === resolveSpecifier(target.from, hostFile);
                    if (!same) {
                        fail(hostName, node, `the text from ${sourceName} uses ${name} from "${binding.from}", but this page imports ${name} from "${mine.from}".`);
                    }
                    continue;
                }
                if (host.defined.has(name)) {
                    fail(hostName, node, `the text from ${sourceName} uses ${name}, which this page also defines.`);
                }

                added.set(name, importLine(name, target));
                host.imports.set(name, target);
            }
        }

        /** Wraps the excerpt: marks it for styling, search and debugging, adds the credit. */
        function wrap(nodes, {src, anchor, credit, title, href}) {
            const attributes = [
                {type: 'mdxJsxAttribute', name: 'class', value: 'excerpt'},
                {type: 'mdxJsxAttribute', name: 'data-excerpt', value: `${src}#${anchor}`},
            ];
            const children = [...nodes];

            if (credit) {
                attributes.push({type: 'mdxJsxAttribute', name: 'data-pagefind-ignore', value: null});
                children.push(creditLine(title, href));
            }

            return {type: 'mdxJsxFlowElement', name: 'div', attributes, children};
        }

        /** "From <a>Title</a>", in this page's language. */
        function creditLine(title, href) {
            const phrase = String(getTranslationNode('ui.excerpt.from', hostLocale ?? 'en'));
            const [before, after = ''] = phrase.split('<page/>');
            const link = {type: 'link', url: href, children: [{type: 'text', value: title}]};
            return {
                type: 'mdxJsxFlowElement',
                name: 'p',
                attributes: [{type: 'mdxJsxAttribute', name: 'class', value: 'excerpt-credit'}],
                children: [
                    {type: 'text', value: before},
                    link,
                    {type: 'text', value: after},
                ].filter((n) => n.type !== 'text' || n.value),
            };
        }
    };
}

/** A `./` or `../` path from `fromFile`'s folder to `target`, with forward slashes. */
function relativeSpecifier(fromFile, target) {
    const path = relative(dirname(fromFile), target).split(sep).join('/');
    return path.startsWith('.') ? path : './' + path;
}

/** Same import target? Aliases and bare packages compare as written; relative ones by file. */
function resolveSpecifier(specifier, fromFile) {
    return specifier.startsWith('.') ? resolve(dirname(fromFile), specifier) : specifier;
}

/** Replaces each `<ExcerptSource>` with its children; ids must be unique on a page. */
function unwrapSources(tree, fileName) {
    const seen = new Set();
    const found = [];
    walk(tree, (node, parent, index) => {
        if (isElement(node, SOURCE)) found.push({node, parent, index});
    });

    for (const {node} of found) {
        const id = attribute(node, 'id');
        if (typeof id !== 'string' || !id) fail(fileName, node, `<${SOURCE}> needs an id="…".`);
        if (seen.has(id)) fail(fileName, node, `<${SOURCE} id="${id}"> is used twice on this page.`);
        seen.add(id);
    }

    // Deepest and last first, so parents' indexes stay valid.
    for (const {node, parent, index} of found.reverse()) {
        parent.children.splice(index, 1, ...node.children);
    }
}

/** Everything under the heading with this id, to the next heading at its level or above. */
function sliceSection(source, section) {
    const ids = headingIds(source);
    const start = source.children.findIndex((n) => n.type === 'heading' && ids.get(n) === section);
    if (start === -1) return {nodes: null, known: [...ids.values()]};

    const depth = source.children[start].depth;
    let end = start + 1;
    while (end < source.children.length) {
        const n = source.children[end];
        if (n.type === 'heading' && n.depth <= depth) break;
        end++;
    }

    return {nodes: source.children.slice(start + 1, end), contextDepth: depth};
}

/** What `<ExcerptSource id="…">` wraps on the source page. */
function sliceRegion(source, region) {
    let found = null;
    const known = [];
    walk(source, (node) => {
        if (isElement(node, SOURCE)) {
            known.push(attribute(node, 'id'));
            if (attribute(node, 'id') === region) found = node;
        }
    });
    if (!found) return {nodes: null, known};

    return {nodes: found.children, contextDepth: depthBefore(source, found.position?.start.offset ?? 0)};
}

/** Moves headings so the excerpt's top level sits one below the showing page's heading. */
function shiftHeadings(nodes, by) {
    if (by === 0) return;
    walk({type: 'root', children: nodes}, (node) => {
        if (node.type === 'heading') node.depth = Math.min(6, Math.max(2, node.depth + by));
    });
}

/** Links written relative to the source page keep pointing where they did. */
function rebaseLinks(nodes, sourceFile, hostFile, sourceRoute) {
    const base = new URL(sourceRoute, 'https://docs.invalid');
    const rebase = (url) => {
        if (!url || /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('/')) return url;
        const next = new URL(url, base);
        return next.pathname + next.search + next.hash;
    };

    walk({type: 'root', children: nodes}, (node) => {
        if (node.type === 'link' || node.type === 'definition') node.url = rebase(node.url);
        if (isElement(node, 'a')) {
            const href = node.attributes.find((a) => a.type === 'mdxJsxAttribute' && a.name === 'href');
            if (href && typeof href.value === 'string') href.value = rebase(href.value);
        }
        // Markdown images resolve from the file, so point them at the same image from here.
        if (node.type === 'image' && node.url && !/^([a-z][a-z0-9+.-]*:|\/)/i.test(node.url)) {
            node.url = relativeSpecifier(hostFile, resolve(dirname(sourceFile), node.url));
        }
    });
}
