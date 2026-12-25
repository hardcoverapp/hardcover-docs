import type { ShowcaseLink, ShowcaseProject } from '@/components/showcase/types';
import { absolute, projectUrl } from '@/lib/showcase-feed';

/**
 * Discord component embed for a showcase page's link preview.
 * https://docs.discord.com/developers/link-previews/component-embeds
 *
 * Discord may show no preview at all for an invalid payload, so anything over
 * its limits throws and fails the build instead.
 */

const CONTAINER = 17;
const TEXT_DISPLAY = 10;
const MEDIA_GALLERY = 12;
const ACTION_ROW = 1;
const BUTTON = 2;
const LINK_STYLE = 5;

const ACCENT_COLOR = 0x6366f1;

const MAX_PAYLOAD_BYTES = 3000;
const MAX_BUTTON_URL = 512;
const MAX_ALT = 1024;
// Discord allows 10, but has to fetch every image within its 10 second limit.
const MAX_SCREENSHOTS = 4;
// Discord wraps buttons that don't fit; three with this much label text stay on one row.
const MAX_BUTTONS = 3;
const MAX_ROW_LABEL_CHARS = 32;

/** Ways to visit or get the project come before its code, and its code before reading material. */
const LINK_ORDER: ShowcaseLink['type'][] = [
  'home', 'store', 'demo', 'github', 'website', 'docs', 'social', 'blog', 'article', 'news',
];

export function escapeDiscordMarkdown(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\\*_~`|[\]<>]/g, '\\$&')
    .replace(/^(#|-|\d+(?=\.))/, (start) => (/\d/.test(start) ? `${start}\\` : `\\${start}`));
}

export function buildDiscordEmbed(project: ShowcaseProject, site: string): string {
  const fail = (problem: string): never => {
    throw new Error(`Discord embed for showcase entry "${project.slug}": ${problem}`);
  };

  const button = (label: string, url: string) => {
    if (url.length > MAX_BUTTON_URL) fail(`link URL for "${label}" is over ${MAX_BUTTON_URL} characters`);
    return { type: BUTTON, style: LINK_STYLE, url, label };
  };

  const pageUrl = projectUrl(project.slug, site);
  const buttons = [button('Showcase', pageUrl)];
  let labelChars = 'Showcase'.length;
  const links = project.links
    .filter((link) => /^https?:/i.test(link.url))
    .sort((a, b) => LINK_ORDER.indexOf(a.type) - LINK_ORDER.indexOf(b.type));
  for (const link of links) {
    if (buttons.length === MAX_BUTTONS) break;
    if (labelChars + link.label.length > MAX_ROW_LABEL_CHARS) continue;
    buttons.push(button(link.label, link.url));
    labelChars += link.label.length;
  }

  const screenshots = (project.screenshots ?? []).slice(0, MAX_SCREENSHOTS).map((shot) => {
    if (shot.alt.length > MAX_ALT) fail(`alt text for ${shot.src} is over ${MAX_ALT} characters`);
    return { media: { url: absolute(shot.src, site) }, description: shot.alt };
  });

  // Discord crops images that share a gallery, so the lead screenshot gets its own.
  const galleries = [screenshots.slice(0, 1), screenshots.slice(1)]
    .filter((items) => items.length > 0)
    .map((items) => ({ type: MEDIA_GALLERY, items }));

  const payload = {
    component: {
      type: CONTAINER,
      accent_color: ACCENT_COLOR,
      components: [
        {
          type: TEXT_DISPLAY,
          content: [
            `## [${escapeDiscordMarkdown(project.name)}](${pageUrl})`,
            escapeDiscordMarkdown(project.summary),
            `-# By ${escapeDiscordMarkdown(project.author.name)} · Hardcover Community Showcase`,
          ].join('\n'),
        },
        ...galleries,
        {
          type: ACTION_ROW,
          components: buttons,
        },
      ],
    },
  };

  // Keeps a "</script>" in contributor text from closing the inline script tag.
  const json = JSON.stringify(payload).replace(/</g, '\\u003c');
  const bytes = new TextEncoder().encode(json).length;
  if (bytes > MAX_PAYLOAD_BYTES) {
    fail(`payload is ${bytes} bytes, over Discord's ${MAX_PAYLOAD_BYTES}; shorten the first ${MAX_SCREENSHOTS} screenshots' alt text`);
  }
  return json;
}
