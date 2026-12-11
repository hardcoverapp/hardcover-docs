import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import rehypeExternalLinks from '@/plugins/rehype-external-links.mjs';
import { URLS } from '@/Consts';
import type { ShowcasePick } from '@/components/showcase/types';

// Showcase text (descriptions, pick notes) arrives as Markdown in YAML, outside
// the content pipeline, so it's rendered here at build time.
const processor = await createMarkdownProcessor({
  syntaxHighlight: false,
  rehypePlugins: [[rehypeExternalLinks, { site: URLS.DOCS }]],
});

export async function renderMarkdown(markdown: string): Promise<string> {
  return (await processor.render(markdown)).code;
}

/** Adds rendered HTML for a showcase project's description and pick notes. */
export async function withRenderedMarkdown<T extends { description: string; picks: ShowcasePick[] }>(project: T) {
  return {
    ...project,
    descriptionHtml: await renderMarkdown(project.description),
    picks: await Promise.all(project.picks.map(async (pick) => ({ ...pick, whyHtml: await renderMarkdown(pick.why) }))),
  };
}
