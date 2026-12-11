import type { IconType } from 'react-icons';
import { LuBookOpen, LuFileText, LuGlobe, LuHouse, LuNewspaper, LuPenLine, LuPlay, LuShoppingBag, LuUsers } from 'react-icons/lu';
import {
  SiApple, SiAppstore, SiBluesky, SiBuymeacoffee, SiDiscord, SiFdroid, SiFirefoxbrowser,
  SiGithub, SiGooglechrome, SiGoogleplay, SiInstagram, SiKofi, SiLiberapay, SiMastodon, SiMatrix, SiMedium, SiNpm,
  SiOpencollective, SiPatreon, SiPypi, SiReddit, SiSubstack, SiTelegram, SiThreads, SiTiktok, SiTwitch,
  SiWordpress, SiX, SiYoutube,
} from 'react-icons/si';
import { linkService, type LinkService } from '@/lib/showcase';
import type { ShowcaseLink } from './types';

const SERVICE_ICONS: Record<LinkService, IconType> = {
  appstore: SiAppstore,
  testflight: SiApple,
  googleplay: SiGoogleplay,
  chromewebstore: SiGooglechrome,
  firefox: SiFirefoxbrowser,
  fdroid: SiFdroid,
  wordpress: SiWordpress,
  pypi: SiPypi,
  npm: SiNpm,
  discord: SiDiscord,
  patreon: SiPatreon,
  kofi: SiKofi,
  buymeacoffee: SiBuymeacoffee,
  opencollective: SiOpencollective,
  liberapay: SiLiberapay,
  mastodon: SiMastodon,
  bluesky: SiBluesky,
  reddit: SiReddit,
  youtube: SiYoutube,
  twitch: SiTwitch,
  instagram: SiInstagram,
  threads: SiThreads,
  x: SiX,
  tiktok: SiTiktok,
  matrix: SiMatrix,
  telegram: SiTelegram,
  substack: SiSubstack,
  medium: SiMedium,
};

const TYPE_ICONS: Record<ShowcaseLink['type'], IconType> = {
  home: LuHouse,
  github: SiGithub,
  store: LuShoppingBag,
  social: LuUsers,
  docs: LuBookOpen,
  demo: LuPlay,
  blog: LuPenLine,
  article: LuFileText,
  news: LuNewspaper,
  website: LuGlobe,
};

export function LinkIcon({ link, size = 15 }: { link: ShowcaseLink; size?: number }) {
  const service = linkService(link);
  const Icon = (service && SERVICE_ICONS[service]) || TYPE_ICONS[link.type];
  return <Icon size={size} aria-hidden="true" />;
}
