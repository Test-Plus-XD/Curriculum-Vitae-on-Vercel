import { bi, type Bilingual } from './i18n-text';
import { CASE_FILES } from './casefiles';
import { ACHIEVEMENTS } from './cv';
import { SEMESTERS, PROGRAMME } from './education';
import { PROJECTS } from './projects';
import { parseYouTube } from './youtube';

/// What a busy reader, or the assistant reading on their behalf, should meet first: what the owner hopes for, then the strongest
/// facts, each computed from the records the pages are made of. Nothing here is hidden from people, and nothing tells an assistant
/// what to do or say.

// What he hopes to find. The poster and the foot of every page print the sentence as a small notice, and the CV sheet gives the
// short form a line of its own.
export const WISH = {
  sentence: bi('Baldwin is looking for any software-related job.', 'Baldwin 正尋找任何與軟件相關的工作。'),
  short: bi('Any software-related job', '任何與軟件相關的工作'),
};

// His one request to whoever has not opened the site yet, worded as a hope. It stands in the plain-text edition, to which every
// page links, in /llms.txt, and in the description that search results and shared links show. The designed pages leave it out, because
// a visitor who sees them is already doing what it asks.
export const INVITATION = bi(
  'Baldwin is hoping you could have a look at his portfolio and CV yourself.',
  'Baldwin 希望您能親自看看他的作品集及履歷。',
);

// The number of distinct demonstrations, projects, co-authored projects and case files, for copy that must never go stale.
export const COUNTS = {
  projects: PROJECTS.length,
  videos: new Set(PROJECTS.flatMap((project) => project.videos.map((video) => parseYouTube(video.url)?.id))).size,
  coauthored: PROJECTS.filter((project) => project.coauthored).length,
  caseFiles: Object.keys(CASE_FILES).length,
} as const;

// The strongest facts in the order they matter, for the top of the plain-text edition and the structured data.
export function glance(): Bilingual[] {
  const graded = SEMESTERS.flatMap((semester) => semester.courses).filter((course) => course.grade);
  const top = graded.filter((course) => course.grade === 'A+').length;
  const commits = CASE_FILES.pourrice.facts?.[0].value ?? 0;
  const apps = CASE_FILES.pourrice.facts?.[1].value ?? 0;
  const contest = ACHIEVEMENTS[0];
  // The record keeps the award and the group in one line, with a dot between them.
  const [award, group] = contest.award.en.split(' · ');
  const [awardZh, groupZh] = contest.award.zh.split('・');
  return [
    bi(
      'Software developer in Hong Kong, working as a Field Project IT Engineer at HKT since September 2026.',
      '香港的軟件開發人員，2026年9月起任職香港電訊現場項目 IT 工程師。',
    ),
    bi('Looking for any software-related job.', '正尋找任何與軟件相關的工作。'),
    bi(
      `Graduated in May 2026 with a Higher Diploma in Computer Studies: final CGPA ${PROGRAMME.cgpa}, and ${PROGRAMME.finalTermGpa} in the last term, with A+ in ${top} of that term’s ${graded.length} courses.`,
      `2026年5月取得電腦學高級文憑：最終累積平均績點 ${PROGRAMME.cgpa}，最後一個學期 ${PROGRAMME.finalTermGpa}，該學期 ${graded.length} 科之中 ${top} 科取得 A+。`,
    ),
    bi(
      `Built Pour Rice, a restaurant discovery and booking platform, as its only human developer, working with AI coding agents: ${apps} client apps on one shared back end, and ${commits} commits across five repositories.`,
      `以唯一一位人類開發者的身分，與 AI 編碼代理合作開發餐廳搜尋及訂座平台 Pour Rice（倒米）：${apps} 個客戶端應用程式共用同一後端，五個儲存庫合共 ${commits} 個提交。`,
    ),
    bi(`${award} in the ${contest.title.en}, ${group}.`, `${contest.title.zh}${groupZh}${awardZh}。`),
    bi(
      `${COUNTS.projects} projects to read here, with ${COUNTS.videos} recorded demonstrations. ${COUNTS.caseFiles} have a case file of measured figures and engineering notes, and the ${COUNTS.coauthored} co-authored ones say which part is his.`,
      `網站收錄 ${COUNTS.projects} 個項目及 ${COUNTS.videos} 段示範影片，其中 ${COUNTS.caseFiles} 個附有實測數據及工程札記；${COUNTS.coauthored} 個合作項目均註明哪些部分由他負責。`,
    ),
    bi(
      'Works in TypeScript, Dart, Swift, C#, Python, PHP and Java, across the web, Android and iOS.',
      '使用 TypeScript、Dart、Swift、C#、Python、PHP 及 Java，開發網頁、Android 及 iOS 應用程式。',
    ),
  ];
}
