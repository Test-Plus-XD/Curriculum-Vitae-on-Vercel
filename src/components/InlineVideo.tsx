'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { useLocale, useTranslations } from 'next-intl';
import { Play, X } from './icons';
import { gsap, useGSAP, prefersReducedMotion } from '@/lib/gsap';
import { formatDate, pick } from '@/lib/i18n-text';
import { embedUrl, parseYouTube, stillSet, thumbnailUrl } from '@/lib/youtube';
import type { Video } from '@/lib/projects';

// A YouTube thumbnail that opens a player. The player frame grows out of the thumbnail (FLIP: measured from the thumbnail's
// rectangle to its final one), the iframe loads only once the frame has landed, and closing shrinks it back. Escape, the
// backdrop and the close button all close it.
// The thumbnail is a link to the video on YouTube, so its address can be read, copied and opened in a tab of its own, and it
// works without JavaScript. Only a plain click opens the player instead. The link has a full name of its own, which screen
// readers speak in place of what is inside it; the picture's alt text is for programs that keep the words of a page and drop
// such names.
// `press` is the bare thumbnail (picture and play mark only) for a newspaper photograph.
export default function InlineVideo({ video, variant = 'card' }: { video: Video; variant?: 'card' | 'press' }) {
  const locale = useLocale();
  const t = useTranslations('controls');
  const tp = useTranslations('project');
  const youtube = parseYouTube(video.url);
  const title = pick(video.title, locale);
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const thumbRef = useRef<HTMLAnchorElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closingRef = useRef(false);

  const { contextSafe } = useGSAP({ scope: modalRef, dependencies: [open] });

  // Opening: runs once the portal has mounted.
  useGSAP(
    () => {
      if (!open) return;
      const modal = modalRef.current;
      const thumb = thumbRef.current;
      const frame = modal?.querySelector<HTMLElement>('[data-frame]');
      if (!modal || !thumb || !frame) return;
      document.documentElement.classList.add('is-modal-open');
      closeRef.current?.focus({ preventScroll: true });
      if (prefersReducedMotion()) {
        setPlaying(true);
        return;
      }
      const from = thumb.getBoundingClientRect();
      const to = frame.getBoundingClientRect();
      gsap
        .timeline({ onComplete: () => setPlaying(true) })
        .fromTo(modal.querySelector('[data-backdrop]'), { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power2.out' })
        .fromTo(
          frame,
          {
            x: from.left - to.left,
            y: from.top - to.top,
            scaleX: from.width / to.width,
            scaleY: from.height / to.height,
            transformOrigin: '0 0',
          },
          { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.7, ease: 'expo.inOut' },
          0,
        )
        .fromTo(modal.querySelectorAll('[data-chrome]'), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.35, stagger: 0.05 }, 0.5);
    },
    { dependencies: [open], scope: modalRef },
  );

  const close = contextSafe(() => {
    const modal = modalRef.current;
    const thumb = thumbRef.current;
    const frame = modal?.querySelector<HTMLElement>('[data-frame]');
    const finish = () => {
      closingRef.current = false;
      setPlaying(false);
      setOpen(false);
      document.documentElement.classList.remove('is-modal-open');
    };
    if (closingRef.current) return;
    closingRef.current = true;
    if (!modal || !thumb || !frame || prefersReducedMotion()) {
      finish();
      return;
    }
    setPlaying(false);
    const from = frame.getBoundingClientRect();
    const to = thumb.getBoundingClientRect();
    gsap
      .timeline({ onComplete: finish })
      .to(modal.querySelectorAll('[data-chrome]'), { opacity: 0, duration: 0.2 })
      .to(
        frame,
        {
          x: to.left - from.left,
          y: to.top - from.top,
          scaleX: to.width / from.width,
          scaleY: to.height / from.height,
          transformOrigin: '0 0',
          duration: 0.55,
          ease: 'expo.inOut',
        },
        0.05,
      )
      .to(modal.querySelector('[data-backdrop]'), { opacity: 0, duration: 0.4 }, 0.15);
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  // While the player is open, the page behind it can be neither reached nor read out. Watching the Tab key would not do: the film
  // sits in a frame of another site, and what is typed there never arrives here. Afterwards the thumbnail has the focus again.
  useEffect(() => {
    if (!open) return;
    const thumb = thumbRef.current;
    const behind = [...document.body.children].filter((element): element is HTMLElement => element instanceof HTMLElement && element !== modalRef.current && !element.inert);
    for (const element of behind) element.inert = true;
    return () => {
      for (const element of behind) element.inert = false;
      thumb?.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => () => document.documentElement.classList.remove('is-modal-open'), []);

  if (!youtube) return null;

  // Plays the video here on a plain click. Any other click, such as one for a new tab, stays an ordinary click on a link.
  const play = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setOpen(true);
  };

  return (
    <>
      <a
        ref={thumbRef}
        href={`https://www.youtube.com/watch?v=${youtube.id}`}
        className={variant === 'press' ? 'press-thumb' : `video-thumb ${youtube.isShort ? 'is-short' : ''}`}
        onClick={play}
        aria-label={t('play', { title })}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- YouTube CDN thumbnail */}
        <img
          src={thumbnailUrl(youtube.id)}
          srcSet={stillSet(youtube.id)}
          sizes={variant === 'press' ? '(min-width: 1024px) 640px, 92vw' : '(min-width: 700px) 320px, 92vw'}
          alt={title}
          loading="lazy"
          decoding="async"
        />
        <span className="video-thumb-play" aria-hidden="true">
          <Play size={20} fill="currentColor" />
        </span>
        {variant === 'card' && (
          <span className="video-thumb-meta" aria-hidden="true">
            <span className={`badge badge-kind-${video.kind}`}>
              {tp(video.kind)}
            </span>
          </span>
        )}
      </a>

      {open &&
        createPortal(
          <div ref={modalRef} className="video-modal" role="dialog" aria-modal="true" aria-label={title}>
            <div data-backdrop className="video-backdrop" onClick={close} />
            <div className="video-stage">
              <div data-frame className={`video-frame ${youtube.isShort ? 'is-short' : ''}`}>
                {playing ? (
                  <iframe
                    src={embedUrl(youtube.id)}
                    title={title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- poster while the frame animates
                  <img src={thumbnailUrl(youtube.id)} alt="" />
                )}
              </div>
              <div className="video-chrome">
                <p data-chrome className="video-caption">
                  <span className="font-title">{title}</span>
                  <span className="video-caption-meta">
                    {tp(video.kind)} · {formatDate(video.date, locale)}
                  </span>
                </p>
                <button ref={closeRef} data-chrome type="button" className="icon-button video-close" onClick={close} aria-label={t('close')}>
                  <X size={20} />
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
