import { describe, expect, test } from 'vitest';
import { buildDiscordEmbed, escapeDiscordMarkdown } from './showcase-discord.ts';
import type { ShowcaseProject } from '@/components/showcase/types';

const SITE = 'https://docs.hardcover.app';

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

const build = (overrides: Partial<ShowcaseProject> = {}) =>
    JSON.parse(buildDiscordEmbed(project(overrides), SITE)).component;

const shots = (count: number, alt = 'a') =>
    Array.from({ length: count }, (_, i) => ({ src: `/showcase/test/${i}.webp`, alt }));

describe('buildDiscordEmbed', () => {
    test('leaves out the gallery without screenshots and always links the showcase page', () => {
        const embed = build();
        expect(embed.type).toBe(17);
        expect(embed.components.map((c: { type: number }) => c.type)).toEqual([10, 1]);
        expect(embed.components[1].components).toEqual([
            { type: 2, style: 5, url: 'https://docs.hardcover.app/showcase/test', label: 'Showcase' },
        ]);
    });

    test('gives the lead screenshot its own gallery and caps the total at four', () => {
        const [, lead, rest] = build({ screenshots: shots(6) }).components;
        expect(lead).toEqual({
            type: 12,
            items: [{ media: { url: 'https://docs.hardcover.app/showcase/test/0.webp' }, description: 'a' }],
        });
        expect(rest.type).toBe(12);
        expect(rest.items).toHaveLength(3);
    });

    test('has a single gallery for a single screenshot', () => {
        const embed = build({ screenshots: shots(1) });
        expect(embed.components.map((c: { type: number }) => c.type)).toEqual([10, 12, 1]);
    });

    const labels = (links: ShowcaseProject['links']) =>
        build({ links }).components[1].components.map((b: { label: string }) => b.label);

    test('orders links by type, skips non-web links and stops at three buttons', () => {
        expect(labels([
            { label: 'Mail', url: 'mailto:a@example.com', type: 'home' },
            { label: 'Docs', url: 'https://example.com/docs', type: 'docs' },
            { label: 'GitHub', url: 'https://github.com/a/b', type: 'github' },
            { label: 'App Store', url: 'https://apps.apple.com/a', type: 'store' },
            { label: 'Website', url: 'https://example.com', type: 'home' },
        ])).toEqual(['Showcase', 'Website', 'App Store']);
    });

    test('passes over a label too long for the row in favor of the next link', () => {
        expect(labels([
            { label: 'Chrome Web Store', url: 'https://example.com/chrome', type: 'store' },
            { label: 'Firefox Add-ons', url: 'https://example.com/firefox', type: 'store' },
            { label: 'GitHub', url: 'https://github.com/a/b', type: 'github' },
        ])).toEqual(['Showcase', 'Chrome Web Store', 'GitHub']);
    });

    test('cannot close the inline script tag', () => {
        expect(buildDiscordEmbed(project({ summary: '</script>' }), SITE)).not.toContain('<');
    });

    test('fails on anything over Discord\'s limits, naming the entry', () => {
        expect(() => build({ screenshots: shots(4, 'é'.repeat(400)) })).toThrow(/"test".*3000/);
        expect(() => build({ links: [{ label: 'x', url: `https://example.com/${'x'.repeat(512)}`, type: 'home' }] }))
            .toThrow(/"test".*512 characters/);
    });
});

describe('escapeDiscordMarkdown', () => {
    test('escapes formatting, links and line-start markers', () => {
        expect(escapeDiscordMarkdown('a *b* [c]\n# d')).toBe('a \\*b\\* \\[c\\] # d');
        expect(escapeDiscordMarkdown('# d')).toBe('\\# d');
        expect(escapeDiscordMarkdown('- d')).toBe('\\- d');
        expect(escapeDiscordMarkdown('1. d')).toBe('1\\. d');
    });
});
