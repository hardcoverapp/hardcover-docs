import { URLS } from '@/Consts';
import { formatPickMonth, isOpenSource } from '@/lib/showcase';
import { getCategoryIcon, useTranslation as t } from '@/lib/utils';
import type { ShowcasePick, ShowcaseProject } from './types';

interface StaffPickCardProps {
  project: ShowcaseProject;
  pick: ShowcasePick;
  onClick: () => void;
}

/** The wide card for the current staff pick: screenshot beside the pick note. */
export function StaffPickCard({ project, pick, onClick }: StaffPickCardProps) {
  const screenshot = project.screenshots?.[0];
  const oss = isOpenSource(project);

  return (
    <div
      onClick={onClick}
      className="group grid cursor-pointer overflow-hidden rounded-2xl border border-indigo-line bg-card shadow-hc transition-[transform,box-shadow] duration-150 hover:-translate-y-[0.1875rem] hover:shadow-hc-lg md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
    >
      <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden border-b border-border bg-muted md:aspect-auto md:min-h-[18rem] md:border-b-0 md:border-r">
        {screenshot ? (
          <img
            src={screenshot.src}
            alt={screenshot.alt}
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: `center ${screenshot.origin ?? 'top'}` }}
          />
        ) : (
          <div className="text-6xl opacity-40">{getCategoryIcon(project.categories[0])}</div>
        )}
      </div>

      <div className="flex flex-col gap-4 p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-[0.1875rem] text-[0.6562rem] font-semibold uppercase tracking-[0.06em] text-[var(--hc-indigo-ink)]">
            <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d="M8 0c.4 3.6 1.4 4.6 5 5-3.6.4-4.6 1.4-5 5-.4-3.6-1.4-4.6-5-5 3.6-.4 4.6-1.4 5-5z" />
            </svg>
            {t('ui.showcase.card.staffPick')} · {formatPickMonth(pick.month)}
          </span>
          <span className="text-[0.75rem] font-medium uppercase tracking-[0.06em] text-muted-foreground">
            {oss ? t('ui.showcase.card.oss') : t('ui.showcase.card.closed')}
          </span>
        </div>

        <div>
          <div className="font-serif text-[1.875rem] leading-[1.1] tracking-[-0.02em] text-foreground">{project.name}</div>
          <p className="m-0 mt-2 text-[0.9375rem] leading-normal text-[var(--hc-ink-2)]">{project.summary}</p>
        </div>

        <blockquote className="m-0 border-l-2 border-primary pl-4">
          {pick.whyHtml ? (
            <div
              className="hc-prose font-serif text-[1.0625rem] italic leading-[1.55] text-foreground"
              dangerouslySetInnerHTML={{ __html: pick.whyHtml }}
            />
          ) : (
            <p className="m-0 font-serif text-[1.0625rem] italic leading-[1.55] text-foreground">{pick.why}</p>
          )}
          <footer className="mt-3 text-[0.8125rem] text-muted-foreground">
            {t('ui.showcase.detail.pickedBy')}{' '}
            <a
              href={`${URLS.APP}/@${pick.by}`}
              target="_blank"
              rel="noreferrer noopener"
              onClick={(e) => e.stopPropagation()}
              className="text-primary no-underline hover:underline"
            >
              @{pick.by}
            </a>
          </footer>
        </blockquote>
      </div>
    </div>
  );
}
