'use client';

import { useRef } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { gsap, useGSAP, ScrollTrigger, FULL_MOTION, STILL_EDITION, prefersReducedMotion } from '@/lib/gsap';
import { markReady, playOnReveal } from '@/lib/reveal';
import { pick } from '@/lib/i18n-text';
import type { Semester } from '@/lib/education';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const TRAVEL = `(min-width: 1024px) and ${FULL_MOTION}`;

// The four semesters as four fields of paper: ink, newsprint printed in red, kraft and plain. Their inks are the colours of
// the squares in the tower.
// On wide screens with full motion the section pins and the fields travel across the window as one long slanted poster,
// while the row of squares along the foot, one for each course, fills up. Elsewhere the fields stack. The CSS uses the same
// media query, so layout and animation always agree. A machine gets the stacked fields with every course in place.
export default function SemesterTrack({ semesters }: { semesters: Semester[] }) {
  const locale = useLocale();
  const t = useTranslations('education');
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      if (STILL_EDITION) {
        markReady(root);
        return;
      }
      const mm = gsap.matchMedia();

      mm.add({ travel: TRAVEL, stacked: `not all and ${TRAVEL}` }, (ctx, contextSafe) => {
        const { travel } = ctx.conditions as { travel: boolean; stacked: boolean };
        const q = gsap.utils.selector(root);
        const track = q('[data-track]')[0] as HTMLElement;
        const panels = q('[data-panel]') as HTMLElement[];
        const cards = q('[data-course]') as HTMLElement[];
        const groups = q('[data-group]') as HTMLElement[];
        const reduced = prefersReducedMotion();

        if (travel) {
          // Pin + horizontal travel, created synchronously so the pin spacing exists before later triggers.
          const distance = () => Math.max(0, track.scrollWidth - root.clientWidth);
          const fill = (progress: number) => {
            const current = Math.round(progress * (panels.length - 1));
            groups.forEach((group, index) => {
              group.classList.toggle('is-current', index === current);
              group.classList.toggle('is-filled', index <= current);
            });
          };
          const tween = gsap.to(track, {
            x: () => -distance(),
            ease: 'none',
            scrollTrigger: {
              trigger: root,
              pin: true,
              start: 'top top',
              end: () => `+=${distance()}`,
              scrub: 0.6,
              invalidateOnRefresh: true,
              anticipatePin: 1,
              onUpdate: (self) => fill(self.progress),
              onRefresh: (self) => fill(self.progress),
            },
          });
          // The great numerals run a little slower than their fields, so they seem to stand further back.
          panels.forEach((panel, index) => {
            gsap.fromTo(
              panel.querySelector('[data-numeral]'),
              { x: index === 0 ? 0 : -240 },
              {
                x: 240,
                ease: 'none',
                scrollTrigger: { trigger: panel, containerAnimation: tween, start: index === 0 ? 'left left' : 'left right', end: 'right left', scrub: true },
              },
            );
          });
          gsap.set(cards, { opacity: 0, x: 90, y: 60, rotation: () => gsap.utils.random(-9, 9) });
          gsap.set(q('[data-numeral-ink]'), { yPercent: 70 });
          markReady(root);

          return playOnReveal(contextSafe, () => {
            panels.forEach((panel, index) => {
              gsap
                .timeline({
                  scrollTrigger:
                    index === 0
                      ? { trigger: root, start: 'top 60%', once: true }
                      : { trigger: panel, containerAnimation: tween, start: 'left 78%', once: true },
                })
                .to(panel.querySelector('[data-numeral-ink]'), { yPercent: 0, duration: 1.1, ease: 'expo.out' })
                .to(panel.querySelectorAll('[data-course]'), { opacity: 1, x: 0, y: 0, rotation: 0, duration: 0.8, stagger: 0.06, ease: 'back.out(1.5)' }, 0.12);
            });
          });
        }

        // Stacked layout: narrow screens, or reduced motion on wide screens.
        gsap.set(cards, reduced ? { opacity: 0 } : { opacity: 0, x: 44, y: 30, rotation: () => gsap.utils.random(-6, 6) });
        markReady(root);
        return playOnReveal(contextSafe, () => {
          ScrollTrigger.batch(cards, {
            start: 'top 92%',
            once: true,
            onEnter: (batch) =>
              gsap.to(
                batch,
                reduced
                  ? { opacity: 1, duration: 0.5, stagger: 0.04 }
                  : { opacity: 1, x: 0, y: 0, rotation: 0, duration: 0.7, stagger: 0.06, ease: 'back.out(1.4)' },
              ),
          });
        });
      });
    },
    { scope: rootRef },
  );

  return (
    <div ref={rootRef} className="semester-track" data-fx-hide="">
      <ol className="track" data-track="">
        {semesters.map((semester, index) => (
          <li key={semester.id} className="semester-panel" data-panel="" aria-labelledby={`sem-${semester.id}`}>
            <span className="panel-numeral font-title" data-numeral="" aria-hidden="true">
              <span data-numeral-ink="" data-glyphs={ROMAN[index]} />
            </span>
            <div className="panel-body">
              <h3 id={`sem-${semester.id}`} className="panel-title font-title">
                {pick(semester.label, locale)}
              </h3>
              <p className="panel-count">
                <span className="panel-squares" aria-hidden="true">
                  {semester.courses.map((course) => (
                    <i key={course.code} />
                  ))}
                </span>
                {t('courseCount', { count: semester.courses.length })}
              </p>
              <ul className="course-grid">
                {semester.courses.map((course) => (
                  <li key={course.code} className="course-card" data-course="">
                    <span className="course-code">{course.code}</span> <span className="course-name">{pick(course.name, locale)}</span>{' '}
                    <span className="course-alt" lang={locale === 'zh-hk' ? 'en-GB' : 'zh-HK'}>
                      {pick(course.name, locale === 'zh-hk' ? 'en' : 'zh-hk')}
                    </span>{' '}
                    {course.grade && (
                      <span className="course-grade">
                        <span className="sr-only">{t('grade')}: </span>
                        <span className="font-title course-grade-value">{course.grade}</span>{' '}
                        <span className="course-credits">{t('credits', { count: course.credits ?? 0 })}</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
      <div className="track-foot no-print" aria-hidden="true">
        {semesters.map((semester, index) => (
          <span key={semester.id} data-group="" className="track-group">
            <b className="font-title" data-glyphs={ROMAN[index]} />
            {semester.courses.map((course, step) => (
              <i key={course.code} className={`brick-${index + 1}`} style={{ transitionDelay: `${step * 60}ms` }} />
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}
