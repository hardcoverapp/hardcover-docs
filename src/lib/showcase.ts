import type { ShowcaseProject, ShowcaseLink, ShowcasePick } from '@/components/showcase/types';
import { humanize } from '@/lib/utils';

/**
 * Pure showcase-project logic shared by the detail card/modal. Extracted from
 * ProjectDetail so the link resolution and activity rules are unit-testable.
 */

/** A project is treated as open source if it links to a GitHub repo. */
export function isOpenSource(project: ShowcaseProject): boolean {
  return !!project.links?.some((l) => l.type === 'github');
}

/** "owner/repo" from a GitHub URL, or "" if unparseable. */
export function repoPath(url: string): string {
  try {
    return new URL(url).pathname.replace(/^\/|\/$/g, '');
  } catch {
    return '';
  }
}

/** Bare hostname (no leading www.), or "" if unparseable. */
export function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Known services by domain, so store and social links can show the right logo. */
const LINK_SERVICES = {
  appstore: { name: 'App Store', domains: ['apps.apple.com'] },
  testflight: { name: 'TestFlight', domains: ['testflight.apple.com'] },
  googleplay: { name: 'Google Play', domains: ['play.google.com'] },
  chromewebstore: { name: 'Chrome Web Store', domains: ['chromewebstore.google.com', 'chrome.google.com'] },
  firefox: { name: 'Firefox Add-ons', domains: ['addons.mozilla.org'] },
  fdroid: { name: 'F-Droid', domains: ['f-droid.org'] },
  wordpress: { name: 'WordPress.org', domains: ['wordpress.org'] },
  pypi: { name: 'PyPI', domains: ['pypi.org'] },
  npm: { name: 'npm', domains: ['npmjs.com'] },
  discord: { name: 'Discord', domains: ['discord.com', 'discord.gg'] },
  patreon: { name: 'Patreon', domains: ['patreon.com'] },
  kofi: { name: 'Ko-fi', domains: ['ko-fi.com'] },
  buymeacoffee: { name: 'Buy Me a Coffee', domains: ['buymeacoffee.com'] },
  opencollective: { name: 'Open Collective', domains: ['opencollective.com'] },
  liberapay: { name: 'Liberapay', domains: ['liberapay.com'] },
  mastodon: { name: 'Mastodon', domains: ['mastodon.social', 'mastodon.online', 'fosstodon.org', 'hachyderm.io', 'mstdn.social'] },
  bluesky: { name: 'Bluesky', domains: ['bsky.app'] },
  reddit: { name: 'Reddit', domains: ['reddit.com'] },
  youtube: { name: 'YouTube', domains: ['youtube.com', 'youtu.be'] },
  twitch: { name: 'Twitch', domains: ['twitch.tv'] },
  instagram: { name: 'Instagram', domains: ['instagram.com'] },
  threads: { name: 'Threads', domains: ['threads.net', 'threads.com'] },
  x: { name: 'X', domains: ['x.com', 'twitter.com'] },
  tiktok: { name: 'TikTok', domains: ['tiktok.com'] },
  matrix: { name: 'Matrix', domains: ['matrix.to'] },
  telegram: { name: 'Telegram', domains: ['t.me', 'telegram.me'] },
  substack: { name: 'Substack', domains: ['substack.com'] },
  medium: { name: 'Medium', domains: ['medium.com'] },
} satisfies Record<string, { name: string; domains: string[] }>;

export type LinkService = keyof typeof LINK_SERVICES;

/** The service a link points at, matched on its domain or any subdomain of it. */
export function linkService(link: ShowcaseLink): LinkService | null {
  const host = hostname(link.url);
  for (const [key, { domains }] of Object.entries(LINK_SERVICES)) {
    if (domains.some((d) => host === d || host.endsWith(`.${d}`))) return key as LinkService;
  }
  return null;
}

const DEFAULT_LINK_LABELS: Partial<Record<ShowcaseLink['type'], string[]>> = {
  home: ['website', 'home', 'homepage'],
  website: ['website'],
  github: ['github', 'source', 'source code'],
  blog: ['blog'],
  docs: ['docs', 'documentation'],
  demo: ['demo'],
};

/**
 * Links show as bare icons when the icon says it all. A label that adds
 * something ("Launch post", "TestFlight Beta") is shown next to the icon.
 */
export function linkNeedsLabel(link: ShowcaseLink): boolean {
  const label = link.label.trim().toLowerCase();
  const service = linkService(link);
  if (service && LINK_SERVICES[service].name.toLowerCase() === label) return false;
  return !(DEFAULT_LINK_LABELS[link.type] ?? []).includes(label);
}

export interface ProjectLinks {
  oss: boolean;
  githubLink?: ShowcaseLink;
  /** The main CTA target: the repo for OSS, else the first site/demo/store link. */
  primaryLink?: ShowcaseLink;
  /** Everything else, kept reachable so no link is dropped. */
  secondaryLinks: ShowcaseLink[];
  /** Footer domain text, or null when there's no link (show a fallback). */
  domain: string | null;
}

export function resolveProjectLinks(project: ShowcaseProject): ProjectLinks {
  const oss = isOpenSource(project);
  const githubLink = project.links.find((l) => l.type === 'github');
  // The showcase is for readers more than developers, so a project's own site beats its repo.
  const primaryLink =
    project.links.find((l) => l.type === 'home') ??
    githubLink ??
    project.links.find((l) => l.type === 'website' || l.type === 'demo' || l.type === 'store') ??
    project.links[0];
  const secondaryLinks = project.links.filter((l) => l !== primaryLink);

  const domain =
    primaryLink?.type === 'github'
      ? `github.com/${repoPath(primaryLink.url)}`
      : primaryLink
        ? hostname(primaryLink.url)
        : null;

  return { oss, githubLink, primaryLink, secondaryLinks, domain };
}

/** The date shown as "last activity": repo push for OSS, else the project's own update. */
export function getLastActivity(project: ShowcaseProject): Date | undefined {
  if (isOpenSource(project)) {
    return project.stats?.lastPushed ? new Date(project.stats.lastPushed) : undefined;
  }
  return project.dateUpdated;
}

/** OSS repo pushed within the last 90 days. `now` is injectable for tests. */
export function isRepoActive(project: ShowcaseProject, now: number = Date.now()): boolean {
  if (!isOpenSource(project) || !project.stats?.lastPushed) return false;
  return (now - new Date(project.stats.lastPushed).getTime()) / 86400000 <= 90;
}

// Names whose casing or punctuation humanize() can't work out.
const FACET_LABELS: Record<string, string> = {
  ios: 'iOS',
  ipados: 'iPadOS',
  macos: 'macOS',
  koreader: 'KOReader',
  trmnl: 'TRMNL',
  mcp: 'MCP',
  'ai-assistant': 'AI assistant',
  'self-hosted': 'Self-hosted',
  'two-way-sync': 'Two-way sync',
};

/** Display label for a platform, format or feature value. */
export function facetLabel(value: string): string {
  return FACET_LABELS[value] ?? humanize(value);
}

/**
 * The month of the current staff pick: the newest month anything was picked, not
 * the calendar month. There's at most one pick a month, with gaps between, so the
 * latest pick stays up until the next one replaces it.
 */
export function currentPickMonth(projects: ShowcaseProject[]): string | null {
  return projects.flatMap((p) => p.picks.map((pick) => pick.month)).sort().at(-1) ?? null;
}

/** A project's picks, newest month first. */
export function picksNewestFirst(project: ShowcaseProject): ShowcasePick[] {
  return [...project.picks].sort((a, b) => b.month.localeCompare(a.month));
}

/** "December 2026" (long) or "Dec 2026" (short) from a YYYY-MM pick month. */
export function formatPickMonth(month: string, style: 'long' | 'short' = 'long'): string {
  const [year, monthIndex] = month.split('-').map(Number);
  return new Date(Date.UTC(year, monthIndex - 1)).toLocaleDateString('en-US', {
    month: style,
    year: 'numeric',
    timeZone: 'UTC',
  });
}
