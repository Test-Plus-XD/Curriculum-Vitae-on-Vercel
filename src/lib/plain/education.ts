import type { Locale } from '@/i18n/routing';
import { ALL_COURSES, PROGRAMME, SEMESTERS, type Course } from '../education';
import { nameLink } from './cv';
import { list, section, type PlainPage } from './markdown';
import { voice } from './voice';

/// The academic record as plain text: the programme, its results, and every course by semester. The newest semester comes first,
/// because it is the one with grades.

// One course with its code, and with its grade and credits where they are published.
function courseLine(course: Course, locale: Locale): string {
  const { say, either, label, phrase } = voice(locale);
  const name = `${course.code} ${say(course.name)}`;
  const credits = course.credits && either(`${course.credits} credits`, `${course.credits} 學分`);
  const results = [course.grade, credits].filter((result) => typeof result === 'string');
  return results.length > 0 ? label(name, phrase(...results)) : name;
}

// The education page in one language.
export function educationPage(locale: Locale): PlainPage {
  const { words, say, either, label, phrase } = voice(locale);
  const { education: labels } = words;
  const { title, institution, code, qfLevel, mode, period, graduated, cgpa, finalTermGpa } = PROGRAMME;
  return {
    title: labels.title,
    what: either(`This is the academic record of ${nameLink(locale)} in plain text`, `這是${nameLink(locale)}學業紀錄的純文字版`),
    body: [
      ...section(
        labels.programme,
        list([
          phrase(say(title), say(institution)),
          label(labels.code, code),
          label(labels.qf, either(`Level ${qfLevel}`, `第 ${qfLevel} 級`)),
          label(labels.mode, say(mode)),
          label(labels.period, say(period)),
          say(graduated),
        ]),
      ),
      ...section(labels.report, [
        ...list([
          label(labels.statCgpa, cgpa.toFixed(1)),
          label(labels.statTermGpa, finalTermGpa.toFixed(1)),
          label(labels.statCourses, String(ALL_COURSES.length)),
          label(labels.statSemesters, String(SEMESTERS.length)),
        ]),
        labels.gradesNote,
      ]),
      ...section(
        either('Courses by semester, newest first', '各學期科目（由新至舊）'),
        [...SEMESTERS].reverse().flatMap((semester) =>
          section(say(semester.label), list(semester.courses.map((course) => courseLine(course, locale))), 3),
        ),
      ),
    ],
  };
}
