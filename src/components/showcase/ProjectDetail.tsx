import * as React from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { facetLabel, formatPickMonth, getLastActivity, isOpenSource, isRepoActive, linkNeedsLabel, picksNewestFirst, resolveProjectLinks } from '@/lib/showcase';
import { URLS } from '@/Consts';
import { getCategoryIcon, hueFromName, useTranslation as t } from '@/lib/utils';
import { LinkIcon } from './LinkIcon';
import type { ShowcaseProject } from './types';

/**
 * The project detail layout — header, preview carousel, description, meta table
 * and footer CTA. Shared by the modal (over the grid) and the standalone
 * /showcase/<slug> page, which are the same content in different frames.
 *
 * The frame is the caller's job: the modal supplies a DialogContent, the page a
 * plain card. This renders the three sections and nothing around them.
 */
interface ProjectDetailProps {
  project: ShowcaseProject;
  /** Heading element — DialogTitle in the modal, h1 on the page. */
  title: React.ReactNode;
  /** Extra header controls beside Share (the modal's close button). */
  actions?: React.ReactNode;
  /** Omit to render categories/tags/facets as static chips rather than filters. */
  onCategoryClick?: (category: string) => void;
  onTagClick?: (tag: string) => void;
  /** The modal scrolls its own body; a page scrolls normally. */
  scrollBody?: boolean;
}

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function GitHubIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
    </svg>
  );
}

export function ArrowIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

/** UPPERCASE label used by the side facts and the main column's sections. */
function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-[var(--hc-ink-3)]">
      {children}
    </div>
  );
}

function Chips({ chips, display, onClick }: {
  chips: string[];
  display: (chip: string) => string;
  onClick?: (chip: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {chips.map((chip) => (
        <button
          key={chip}
          onClick={() => onClick?.(chip)}
          className={`rounded-full border border-border bg-muted px-[0.5625rem] py-[0.1875rem] text-[0.75rem] text-[var(--hc-ink-2)] transition-colors ${
            onClick ? 'cursor-pointer hover:border-indigo-line hover:text-primary' : 'cursor-default'
          }`}
        >
          {display(chip)}
        </button>
      ))}
    </div>
  );
}

/** One labelled entry in the "At a glance" column. */
function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-border py-4 first:border-t-0 first:pt-0">
      <SectionLabel>{label}</SectionLabel>
      <div className="text-[0.8438rem] text-foreground">{children}</div>
    </div>
  );
}

export function ProjectDetail({
  project,
  title,
  actions,
  onCategoryClick,
  onTagClick,
  scrollBody = false,
}: ProjectDetailProps) {
  const [copied, setCopied] = React.useState(false);
  const [previewIndex, setPreviewIndex] = React.useState(0);
  const [zoomOpen, setZoomOpen] = React.useState(false);
  const [zoomIndex, setZoomIndex] = React.useState(0);

  // Reset the carousel whenever a different project is shown.
  React.useEffect(() => {
    setPreviewIndex(0);
  }, [project.slug]);

  const stars = project.stats?.githubStars;
  const byHandle = project.author.github ? `@${project.author.github}` : project.author.name;
  const screenshots = project.screenshots ?? [];
  const picks = picksNewestFirst(project);
  const hasScreenshots = screenshots.length > 0;

  const { oss, primaryLink, secondaryLinks, domain } = resolveProjectLinks(project);
  const lastActivity = getLastActivity(project);
  const isActive = isRepoActive(project);
  const domainText = domain ?? t('ui.showcase.detail.visitDeveloperSite');

  const handleShare = async () => {
    const url = `${window.location.origin}/showcase/${project.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  return (
    <>
      {/* Header */}
      {/* Phones: badges beside the actions, links under the info. Wider: badges and links stack down the right. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-6 gap-y-3 border-b border-border px-[1.625rem] pb-5 pt-6 text-left [grid-template-areas:'badges_actions''info_info''links_links'] sm:px-9 sm:pb-7 sm:pt-8 @xl:grid-rows-[auto_auto_1fr] @xl:[grid-template-areas:'info_actions''info_badges''info_links']">
          <div className="flex flex-wrap items-center gap-2.5 [grid-area:badges] @xl:justify-end">
            {picks.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-[0.1875rem] text-[0.6562rem] font-semibold uppercase tracking-[0.06em] text-[var(--hc-indigo-ink)]">
                <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path d="M8 0c.4 3.6 1.4 4.6 5 5-3.6.4-4.6 1.4-5 5-.4-3.6-1.4-4.6-5-5 3.6-.4 4.6-1.4 5-5z" />
                </svg>
                {t('ui.showcase.card.staffPick')} · {formatPickMonth(picks[0].month, 'short')}
              </span>
            )}
            {project.featured && (
              <span className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-[0.1875rem] text-[0.6562rem] font-semibold uppercase tracking-[0.06em] text-[var(--hc-indigo-ink)]">
                <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path d="M8 0c.4 3.6 1.4 4.6 5 5-3.6.4-4.6 1.4-5 5-.4-3.6-1.4-4.6-5-5 3.6-.4 4.6-1.4 5-5z" />
                </svg>
                {t('ui.showcase.card.featured')}
              </span>
            )}
            {oss ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-soft px-[0.5625rem] py-[0.1875rem] text-[0.6875rem] font-semibold uppercase tracking-[0.03em] text-primary">
                <GitHubIcon size={12} />
                {t('ui.showcase.card.oss')}
                {stars != null && (
                  <span className="font-medium opacity-70">
                    {' · ★'}
                    {stars >= 1000 ? `${(stars / 1000).toFixed(1)}k` : stars}
                  </span>
                )}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hc-closed-line)] bg-closed-soft px-[0.5625rem] py-[0.1875rem] text-[0.6875rem] font-semibold uppercase tracking-[0.03em] text-closed">
                <svg width="9" height="10" viewBox="0 0 10 12" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                  <rect x="1.5" y="5.5" width="7" height="5.5" rx="0.5" />
                  <path d="M3 5.5V3.5a2 2 0 0 1 4 0v2" />
                </svg>
                {t('ui.showcase.card.closed')}
              </span>
            )}
          </div>
        <div className="flex min-w-0 flex-col gap-2.5 [grid-area:info]">
          {title}
          <div className="flex items-center gap-2">
            <span
              className="grid h-5 w-5 flex-shrink-0 place-items-center rounded-full text-[0.625rem] font-semibold text-white"
              style={{ background: `oklch(0.62 0.13 ${hueFromName(project.name)})` }}
            >
              {project.name.charAt(0).toUpperCase()}
            </span>
            <span className="text-[0.8125rem] text-[var(--hc-ink-2)]">{t('ui.showcase.detail.by')} {byHandle}</span>
          </div>
          <p className="m-0 max-w-[40rem] text-[1rem] leading-[1.5] text-[var(--hc-ink-2)]">{project.summary}</p>
          {primaryLink && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-2">
              <a
                href={primaryLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-shrink-0 items-center gap-2 rounded-[0.625rem] border border-[var(--hc-ink)] bg-[var(--hc-ink)] px-[1.125rem] py-2.5 text-[0.8125rem] font-semibold text-[var(--hc-paper)] no-underline transition-opacity hover:opacity-90"
              >
                {primaryLink.type === 'github' ? (
                  <>
                    <GitHubIcon size={15} />
                    {t('ui.showcase.detail.viewOnGitHub')}
                  </>
                ) : (
                  <>
                    {t('ui.showcase.detail.visitSite')}
                    <ArrowIcon size={14} />
                  </>
                )}
              </a>
              <span className="min-w-0 truncate text-[0.75rem] text-[var(--hc-ink-3)]">{domainText}</span>
            </div>
          )}
        </div>
        {secondaryLinks.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap items-center gap-2 p-0 [grid-area:links] @xl:self-end @xl:justify-end">
            {secondaryLinks.map((link) => {
              const labelled = linkNeedsLabel(link);
              return (
                <li key={link.url}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={link.label}
                    aria-label={labelled ? undefined : link.label}
                    className={`inline-flex h-[2.125rem] items-center justify-center gap-1.5 rounded-[0.5625rem] border border-border bg-card text-[0.7812rem] font-medium text-[var(--hc-ink-2)] no-underline transition-colors hover:border-indigo-line hover:text-primary ${
                      labelled ? 'px-[0.8125rem]' : 'w-[2.125rem]'
                    }`}
                  >
                    <LinkIcon link={link} />
                    {labelled && link.label}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex flex-shrink-0 justify-end gap-2 [grid-area:actions]">
          <button
            onClick={handleShare}
            className="inline-flex h-[2.125rem] items-center gap-1.5 rounded-[0.5625rem] border border-border bg-card px-[0.8125rem] text-[0.7812rem] font-medium text-foreground transition-colors hover:border-indigo-line"
            title={t('ui.showcase.detail.shareTitle')}
          >
            <ArrowIcon size={14} />
            {copied ? t('ui.showcase.detail.copied') : t('ui.showcase.detail.share')}
          </button>
          {actions}
        </div>
      </div>

      {/* Body */}
      <div className={`px-[1.625rem] pb-3 pt-6 sm:px-9 sm:pb-5 sm:pt-8 ${scrollBody ? 'flex-1 overflow-y-auto' : ''}`}>
        <div className="grid gap-x-10 gap-y-9 @[46rem]:grid-cols-[minmax(0,1fr)_15rem] @5xl:gap-x-12 @5xl:grid-cols-[minmax(0,1fr)_17rem]">
          {/* Main column */}
          <div className="min-w-0">
            {/* Preview */}
            <div className="relative mb-8 aspect-[16/10] overflow-hidden rounded-xl border border-border bg-muted">
              {hasScreenshots ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setZoomIndex(previewIndex);
                      setZoomOpen(true);
                    }}
                    className="block h-full w-full cursor-zoom-in"
                    aria-label={t('ui.showcase.detail.viewLarger')}
                  >
                    <img
                      src={screenshots[previewIndex].src}
                      alt={screenshots[previewIndex].alt}
                      className="h-full w-full object-cover"
                      style={{ objectPosition: `center ${screenshots[previewIndex].origin ?? 'top'}` }}
                    />
                  </button>
                  {screenshots.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setPreviewIndex((i) => (i === 0 ? screenshots.length - 1 : i - 1))}
                        className="absolute left-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75"
                        aria-label={t('ui.showcase.detail.previousScreenshot')}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewIndex((i) => (i === screenshots.length - 1 ? 0 : i + 1))}
                        className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75"
                        aria-label={t('ui.showcase.detail.nextScreenshot')}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
                      </button>
                      <span className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-full bg-black/60 px-2 py-0.5 text-[0.6875rem] font-medium text-white">
                        {previewIndex + 1} / {screenshots.length}
                      </span>
                    </>
                  )}
                </>
              ) : (
                <div className="grid h-full place-items-center text-5xl opacity-40">
                  {getCategoryIcon(project.categories[0])}
                </div>
              )}
            </div>

            {picks.map((pick) => (
              <figure key={pick.month} className="m-0 mb-7 rounded-xl border border-indigo-line bg-indigo-soft px-5 py-4 sm:px-6 sm:py-5">
                <figcaption className="mb-2.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-primary">
                  {t('ui.showcase.detail.staffPick')} · {formatPickMonth(pick.month)}
                </figcaption>
                {pick.whyHtml ? (
                  <div
                    className="hc-prose font-serif text-[1.0625rem] italic leading-[1.55] text-foreground"
                    dangerouslySetInnerHTML={{ __html: pick.whyHtml }}
                  />
                ) : (
                  <p className="m-0 font-serif text-[1.0625rem] italic leading-[1.55] text-foreground">{pick.why}</p>
                )}
                <div className="mt-3 text-[0.8125rem] text-[var(--hc-ink-2)]">
                  {t('ui.showcase.detail.pickedBy')}{' '}
                  <a href={`${URLS.APP}/@${pick.by}`} target="_blank" rel="noreferrer noopener" className="text-primary no-underline hover:underline">
                    @{pick.by}
                  </a>
                </div>
              </figure>
            ))}

            <SectionLabel>{t('ui.showcase.detail.about')}</SectionLabel>
            {project.descriptionHtml ? (
              <div
                className="hc-prose text-[0.9375rem] leading-[1.6] text-[var(--hc-ink-2)]"
                dangerouslySetInnerHTML={{ __html: project.descriptionHtml }}
              />
            ) : (
              <p className="m-0 whitespace-pre-wrap text-[0.9375rem] leading-[1.6] text-[var(--hc-ink-2)]">
                {project.description}
              </p>
            )}

            {project.tags && project.tags.length > 0 && (
              <div className="mt-8">
                <SectionLabel>{t('ui.showcase.detail.tags')}</SectionLabel>
                <Chips chips={project.tags} display={(tag) => `#${tag}`} onClick={onTagClick} />
              </div>
            )}
          </div>

          {/* At a glance */}
          <aside className="min-w-0 @[46rem]:border-l @[46rem]:border-border @[46rem]:pl-8">
            {project.connects.length > 0 && (
              <Fact label={t('ui.showcase.detail.builtWith')}>
                <Chips chips={project.connects} display={(c) => t(`ui.showcase.detail.connects.${c}`)} />
              </Fact>
            )}
            {!oss && (
              <Fact label={t('ui.showcase.detail.source')}>
                <span className="inline-flex items-center gap-2">
                  <span className="h-[0.4375rem] w-[0.4375rem] rounded-full bg-closed" />
                  {t('ui.showcase.detail.closedSource')}
                </span>
                <p className="m-0 mt-1.5 text-[0.75rem] leading-snug text-[var(--hc-ink-3)]">{t('ui.showcase.detail.closedNote')}</p>
              </Fact>
            )}
            {project.platforms.length + project.formats.length > 0 && (
              <Fact label={t('ui.showcase.detail.worksWith')}>
                <Chips chips={[...project.platforms, ...project.formats]} display={facetLabel} onClick={onTagClick} />
              </Fact>
            )}
            <Fact label={t('ui.showcase.detail.categories')}>
              <Chips chips={project.categories} display={(c) => c} onClick={onCategoryClick} />
            </Fact>
            <Fact label={t('ui.showcase.detail.features')}>
              <Chips chips={project.features} display={facetLabel} onClick={onTagClick} />
            </Fact>
            <Fact label={t('ui.showcase.detail.createdBy')}>
              <span className="inline-flex items-center gap-2">
                {project.author.github && <GitHubIcon size={14} />}
                {byHandle}
              </span>
              <dl className="m-0 mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[0.75rem] text-[var(--hc-ink-3)]">
                <dt>{t('ui.showcase.detail.dateAdded')}</dt>
                <dd className="m-0 whitespace-nowrap text-[var(--hc-ink-2)]">{formatDate(project.dateAdded)}</dd>
                {lastActivity && (
                  <>
                    <dt>{oss ? t('ui.showcase.detail.lastRepoActivity') : t('ui.showcase.detail.lastUpdated')}</dt>
                    <dd className="m-0 flex flex-wrap items-center gap-x-1.5 text-[var(--hc-ink-2)]">
                      <span className="whitespace-nowrap">{formatDate(lastActivity)}</span>
                      {isActive && (
                        <TooltipProvider delayDuration={150}>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span tabIndex={0} className="ml-1 inline-flex cursor-help items-center gap-1.5 underline decoration-dotted underline-offset-2">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#6fb088]" />
                                {t('ui.showcase.detail.active')}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-[16rem] text-[0.75rem] leading-snug">
                              {t('ui.showcase.detail.activeHint')}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )}
                    </dd>
                  </>
                )}
              </dl>
            </Fact>
          </aside>
        </div>
      </div>

      {/* Fullscreen screenshot viewer */}
      <Dialog open={zoomOpen} onOpenChange={setZoomOpen}>
        <DialogContent showClose className="w-full max-w-4xl border-none bg-black/95 p-0">
          <div className="relative flex min-h-[60vh] items-center justify-center">
            {screenshots.length > 1 && (
              <button
                type="button"
                onClick={() => setZoomIndex((i) => (i === 0 ? screenshots.length - 1 : i - 1))}
                className="absolute left-2 z-10 flex h-12 w-12 items-center justify-center rounded-full text-white transition-colors hover:bg-white/20"
                aria-label={t('ui.showcase.detail.previousScreenshot')}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
              </button>
            )}
            {screenshots[zoomIndex] && (
              <img
                src={screenshots[zoomIndex].src}
                alt={screenshots[zoomIndex].alt}
                className="max-h-[80vh] max-w-full object-contain"
              />
            )}
            {screenshots.length > 1 && (
              <button
                type="button"
                onClick={() => setZoomIndex((i) => (i === screenshots.length - 1 ? 0 : i + 1))}
                className="absolute right-2 z-10 flex h-12 w-12 items-center justify-center rounded-full text-white transition-colors hover:bg-white/20"
                aria-label={t('ui.showcase.detail.nextScreenshot')}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
              </button>
            )}
          </div>
          {screenshots[zoomIndex] && (
            <div className="flex flex-col items-center gap-2 px-4 pb-4">
              {screenshots.length > 1 && (
                <div className="text-sm text-white/70">
                  {zoomIndex + 1} / {screenshots.length}
                </div>
              )}
              <p className="text-center text-sm text-white/70">{screenshots[zoomIndex].alt}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
