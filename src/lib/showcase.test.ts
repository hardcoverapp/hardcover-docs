import { describe, expect, test } from 'vitest';
import {
    facetLabel,
    getLastActivity,
    hostname,
    isOpenSource,
    isRepoActive,
    linkNeedsLabel,
    linkService,
    repoPath,
    resolveProjectLinks,
} from './showcase.ts';
import type { ShowcaseProject, ShowcaseLink } from '@/components/showcase/types';

function project(overrides: Partial<ShowcaseProject> = {}): ShowcaseProject {
    return {
        name: 'Test',
        slug: 'test',
        summary: 's',
        description: 'd',
        author: { name: 'Kylie' },
        links: [],
        categories: ['Other'],
        platforms: [],
        formats: [],
        features: ['client'],
        connects: [],
        picks: [],
        dateAdded: new Date('2025-01-01'),
        dateUpdated: new Date('2025-06-01'),
        ...overrides,
    };
}

const gh = (url: string): ShowcaseLink => ({ label: 'GitHub', url, type: 'github' });
const web = (url: string): ShowcaseLink => ({ label: 'Site', url, type: 'website' });

describe('repoPath / hostname', () => {
    test('repoPath extracts owner/repo', () => {
        expect(repoPath('https://github.com/owner/repo')).toBe('owner/repo');
        expect(repoPath('https://github.com/owner/repo/')).toBe('owner/repo');
    });
    test('hostname strips www', () => {
        expect(hostname('https://www.example.com/x')).toBe('example.com');
        expect(hostname('https://sub.example.com')).toBe('sub.example.com');
    });
    test('unparseable URLs return empty string, not throw', () => {
        expect(repoPath('not a url')).toBe('');
        expect(hostname('not a url')).toBe('');
    });
});

describe('isOpenSource', () => {
    test('a github link makes a project open source', () => {
        expect(isOpenSource(project({ links: [gh('https://github.com/o/r')] }))).toBe(true);
        expect(isOpenSource(project({ links: [web('https://x.com')] }))).toBe(false);
        expect(isOpenSource(project({ links: [] }))).toBe(false);
    });
});

describe('linkService / linkNeedsLabel', () => {
    const link = (label: string, url: string, type: ShowcaseLink['type']): ShowcaseLink => ({ label, url, type });

    test('services match their domains and subdomains', () => {
        expect(linkService(link('App Store', 'https://apps.apple.com/app/id1', 'store'))).toBe('appstore');
        expect(linkService(link('Discord', 'https://discord.gg/abc', 'social'))).toBe('discord');
        expect(linkService(link('Blog', 'https://someone.substack.com/p/x', 'blog'))).toBe('substack');
        expect(linkService(link('Site', 'https://notdiscord.gg', 'website'))).toBeNull();
    });

    test('labels that only repeat the icon are hidden', () => {
        expect(linkNeedsLabel(link('Website', 'https://myapp.com', 'home'))).toBe(false);
        expect(linkNeedsLabel(link('Google Play', 'https://play.google.com/store/apps', 'store'))).toBe(false);
        expect(linkNeedsLabel(link('TestFlight Beta', 'https://testflight.apple.com/join/x', 'store'))).toBe(true);
        expect(linkNeedsLabel(link('Launch post', 'https://blog.example.com/post', 'article'))).toBe(true);
    });
});

describe('resolveProjectLinks', () => {
    test('OSS project: github is primary, domain is github.com/owner/repo', () => {
        const p = project({ links: [gh('https://github.com/owner/repo'), web('https://demo.app')] });
        const { oss, primaryLink, secondaryLinks, domain } = resolveProjectLinks(p);
        expect(oss).toBe(true);
        expect(primaryLink?.type).toBe('github');
        expect(domain).toBe('github.com/owner/repo');
        expect(secondaryLinks.map((l) => l.type)).toEqual(['website']);
    });

    test('closed project: first site/demo/store is primary, domain is its hostname', () => {
        const p = project({ links: [web('https://www.myapp.com')] });
        const { oss, primaryLink, domain } = resolveProjectLinks(p);
        expect(oss).toBe(false);
        expect(primaryLink?.type).toBe('website');
        expect(domain).toBe('myapp.com');
    });

    test('OSS project with a home link: home is primary, github moves to the secondary links', () => {
        const home = { label: 'Website', url: 'https://www.myapp.com', type: 'home' } as const;
        const { oss, primaryLink, secondaryLinks, domain } = resolveProjectLinks(project({ links: [gh('https://github.com/o/r'), home] }));
        expect(oss).toBe(true);
        expect(primaryLink?.type).toBe('home');
        expect(domain).toBe('myapp.com');
        expect(secondaryLinks.map((l) => l.type)).toEqual(['github']);
    });

    test('closed project: a home link beats other sites', () => {
        const p = project({ links: [web('https://other.com'), { label: 'Website', url: 'https://myapp.com', type: 'home' }] });
        expect(resolveProjectLinks(p).primaryLink?.type).toBe('home');
    });

    test('no links: no primary, domain is null (caller shows a fallback)', () => {
        const { primaryLink, secondaryLinks, domain } = resolveProjectLinks(project({ links: [] }));
        expect(primaryLink).toBeUndefined();
        expect(secondaryLinks).toEqual([]);
        expect(domain).toBeNull();
    });
});

describe('getLastActivity', () => {
    test('OSS uses the repo push date', () => {
        const p = project({ links: [gh('https://github.com/o/r')], stats: { lastPushed: '2026-04-23' } });
        expect(getLastActivity(p)?.toISOString().slice(0, 10)).toBe('2026-04-23');
    });
    test('closed uses the project dateUpdated', () => {
        const p = project({ links: [web('https://x.com')], dateUpdated: new Date('2025-06-01') });
        expect(getLastActivity(p)?.toISOString().slice(0, 10)).toBe('2025-06-01');
    });
});

describe('isRepoActive', () => {
    const now = new Date('2026-07-17').getTime();
    const ossWith = (lastPushed: string) =>
        project({ links: [gh('https://github.com/o/r')], stats: { lastPushed } });

    test('true when pushed within 90 days', () => {
        expect(isRepoActive(ossWith('2026-06-01'), now)).toBe(true);
    });
    test('false when older than 90 days', () => {
        expect(isRepoActive(ossWith('2026-01-01'), now)).toBe(false);
    });
    test('false for closed-source projects regardless of dates', () => {
        expect(isRepoActive(project({ links: [web('https://x.com')] }), now)).toBe(false);
    });
});

describe('facetLabel', () => {
    test('humanizes plain values', () => {
        expect(facetLabel('progress-sync')).toBe('Progress sync');
        expect(facetLabel('audiobook')).toBe('Audiobook');
    });
    test('uses the fixed casing for names humanize gets wrong', () => {
        expect(facetLabel('ios')).toBe('iOS');
        expect(facetLabel('two-way-sync')).toBe('Two-way sync');
    });
});
