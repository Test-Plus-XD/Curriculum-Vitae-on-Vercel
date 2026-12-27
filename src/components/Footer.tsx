import { getLocale, getTranslations } from 'next-intl/server';
import { WISH } from '@/lib/glance';
import { pick } from '@/lib/i18n-text';
import { CONTACTS, SITE, contactLabel, type ContactKind } from '@/lib/profile';
import { PAGE_PATHS } from '@/lib/seo';
import { getYesterday } from '@/lib/yesterday';
import FooterName from './FooterName';
import PlainLink from './PlainLink';
import Year from './Year';
import { Rip } from './collage/Paper';
import MorseCodeTicker from './fx/MorseCodeTicker';
import { Github, Linkedin, MessageCircle, Phone, Youtube } from './icons';
import TransitionLink from './transition/TransitionLink';

// The e-mail address is set large above the others, so it has no icon.
const ICONS: Partial<Record<ContactKind, typeof Phone>> = {
  phone: Phone,
  github: Github,
  linkedin: Linkedin,
  youtube: Youtube,
  discord: MessageCircle,
};

const PAGES = [
  { href: '/', label: 'cv' },
  { href: '/education', label: 'education' },
  { href: '/projects', label: 'projects' },
] as const;

// The end of every page: the paper is torn away and there is nothing but ink behind it. On it stand what the owner is looking for, the
// ways to reach him, and his name from edge to edge.
export default async function Footer() {
  const t = await getTranslations('footer');
  const tn = await getTranslations('nav');
  const locale = await getLocale();
  const email = CONTACTS.find((contact) => contact.kind === 'email')!;

  return (
    <footer className="site-footer no-print">
      <Rip seed="footer" />
      <div className="footer-inner">
        <section className="footer-notice" aria-labelledby="footer-notice">
          <h2 id="footer-notice" className="footer-label">
            {t('notice')}
          </h2>
          <p className="footer-wish font-title">{pick(WISH.sentence, locale)}</p>
          <ul className="footer-pages">
            {PAGES.map(({ href, label }) => (
              <li key={href}>
                <TransitionLink href={href} label={tn(label)}>
                  {tn(label)}
                </TransitionLink>
              </li>
            ))}
            <li>
              <PlainLink pages={PAGE_PATHS} />
            </li>
          </ul>
        </section>
        <section className="footer-contact" aria-labelledby="footer-contact">
          <h2 id="footer-contact" className="footer-label">
            {t('contact')}
          </h2>
          <a href={email.href} className="footer-email font-title">
            {email.label}
          </a>
          <ul className="footer-links">
            {CONTACTS.filter((contact) => contact.kind !== 'email').map((contact) => {
              const Icon = ICONS[contact.kind]!;
              const external = contact.href.startsWith('http');
              return (
                <li key={contact.kind}>
                  <a href={contact.href} className="footer-link" {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                    <Icon size={17} />
                    <span className="sr-only">{`${t(`kinds.${contact.kind}`)}: `}</span>
                    {contactLabel(contact, locale)}
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <FooterName />
      <p className="footer-base">
        <span>
          © <Year printed={getYesterday()} /> NG Yu Ham Baldwin 吳宇涵
        </span>{' '}
        <span>{t('built')}</span>{' '}
        <a href={SITE.source} target="_blank" rel="noopener noreferrer">
          {t('source')}
        </a>
      </p>
      <MorseCodeTicker messages={['NG YU HAM BALDWIN', 'SOFTWARE DEVELOPER', 'HONG KONG']} />
    </footer>
  );
}
