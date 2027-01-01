import { bi, type Bilingual } from './i18n-text';

export interface SkillGroup {
  id: string;
  label: Bilingual;
  items: Bilingual[];
}

const same = (names: string[]) => names.map((n) => bi(n));

export const SKILL_GROUPS: SkillGroup[] = [
  {
    id: 'languages',
    label: bi('Languages & markup', '程式語言及標記語言'),
    items: same(['TypeScript / JavaScript', 'HTML5', 'CSS3', 'Dart', 'Swift', 'C# (Unity)', 'Python', 'PHP', 'Java', 'XML']),
  },
  {
    id: 'frameworks',
    label: bi('Frameworks & platforms', '框架及平台'),
    items: same(['Ionic / Angular', 'Flutter', 'Node.js', 'Express.js', 'Next.js', 'Unity 6', 'Gradio', 'discord.py']),
  },
  {
    id: 'ai',
    label: bi('AI & computer vision', '人工智能及電腦視覺'),
    items: [
      bi('PyTorch'),
      bi('Ultralytics YOLO'),
      bi('OpenCV'),
      bi('ONNX Runtime'),
      bi('Ollama (local LLM / vision)', 'Ollama（本地 LLM／視覺模型）'),
      bi('GPT-SoVITS'),
      bi('faster-whisper'),
    ],
  },
  {
    id: 'backend',
    label: bi('Backend & real-time', '後端及即時系統'),
    items: [bi('Firebase (Auth, Firestore, Storage)'), bi('Socket.IO'), bi('REST APIs', 'REST API'), bi('MySQL')],
  },
  {
    id: 'cloud',
    label: bi('Cloud & integrations', '雲端及第三方整合'),
    items: same(['Vercel', 'Railway', 'Google Cloud (Maps, Gemini AI, Search)', 'Stripe', 'Algolia', 'Cloudflare', 'VTube Studio API']),
  },
  {
    id: 'systems',
    label: bi('Game dev & systems', '遊戲開發及系統'),
    items: [
      bi('ScriptableObjects'),
      bi('NavMesh'),
      bi('Docker'),
      bi('NGINX'),
      bi('WireGuard VPN'),
      bi('Linux server administration', 'Linux 伺服器管理'),
      bi('Shell / Bash'),
      bi('Client-server architecture', '客戶端－伺服器架構'),
      bi('Networking protocols', '網絡協定'),
    ],
  },
  {
    id: 'enterprise',
    label: bi('Enterprise IT & support', '企業 IT 及用戶支援'),
    items: [
      bi('Microsoft Configuration Manager (SCCM)', 'Microsoft Configuration Manager（SCCM）'),
      bi('Windows 10 / 11 Enterprise', 'Windows 10／11 企業版'),
      bi('BeyondTrust'),
      bi('PowerShell'),
      bi('Command Prompt (cmd)', '命令提示字元（cmd）'),
      bi('Remote user support', '遙距用戶支援'),
      bi('SD-WAN installation & testing', 'SD-WAN 安裝及測試'),
    ],
  },
  {
    id: 'tools',
    label: bi('Tools', '開發及創作工具'),
    items: same(['Claude Code / Codex', 'Visual Studio', 'Android Studio', 'Xcode', 'Git', 'pytest', 'Google Colab', 'Autodesk 3ds Max', 'Photoshop']),
  },
  {
    id: 'practices',
    label: bi('Practices & architecture', '開發實踐及架構'),
    items: [
      bi('Full-stack development', '全端開發'),
      bi('Progressive Web Apps', '漸進式網頁應用程式 (PWA)'),
      bi('Test-Driven Development', '測試驅動開發 (TDD)'),
      bi('MVC architecture', 'MVC 架構'),
      bi('Cross-platform apps', '跨平台應用開發'),
      bi('Real-time communication', '即時通訊'),
      bi('AI-assisted features', 'AI 輔助功能'),
      bi('Location-based services', '定位服務'),
      bi('Containerisation', '容器化及服務隔離'),
    ],
  },
];

export interface Experience {
  id: string;
  role: Bilingual;
  organisation: Bilingual;
  period: Bilingual;
  points: Bilingual[];
}

export const EXPERIENCE: Experience[] = [
  // Clients stay unnamed here, with no head counts or fleet sizes: this file is public.
  {
    id: 'field-project-it-engineer',
    role: bi('Field Project IT Engineer', '現場項目 IT 工程師'),
    organisation: bi(
      'HKT (PCCW Group) · full-time, contracted through Primetech',
      '香港電訊（電訊盈科集團）・全職，經 Primetech 以合約形式受聘',
    ),
    period: bi('Sept 2026 – Present', '2026年9月 – 至今'),
    points: [
      bi(
        'Since January 2027, moving a retail group’s stores to SD-WAN: installing the firewall and 5G router, reconnecting the store’s network, then testing the VLANs, the Wi-Fi and the failover from fibre to 5G.',
        '2027年1月起：為一個零售集團的門市轉用 SD-WAN 網絡，安裝網絡設備及 5G 路由器，重新連接店內網絡，並測試 VLAN、Wi-Fi 及固網中斷時自動切換至 5G 的後備連線。',
      ),
      bi(
        'From December 2026, deployed Windows 11 Enterprise 24H2 to a Hong Kong bank’s computers through Microsoft Configuration Manager (SCCM) in three stages: disk decryption, system upgrade and Chinese language packs.',
        '2026年12月起：透過 Microsoft Configuration Manager（SCCM），為本港一間銀行的電腦部署 Windows 11 企業版 24H2，分磁碟解密、系統升級及安裝中文語言套件三個階段進行。',
      ),
      bi(
        'Supported the bank’s users remotely through BeyondTrust or direct remote access, fixed problems such as missing input methods, and handled everyday helpdesk requests over Microsoft Teams.',
        '透過 BeyondTrust 或直接遙距連線支援銀行用戶，處理輸入法缺失等問題，並以 Microsoft Teams 跟進日常技術支援查詢。',
      ),
      bi(
        'From September to mid-December 2026, visited the same retail group’s stores across Hong Kong to check the telephone lines each one used, and recorded them for the project.',
        '2026年9月至12月中：走訪同一零售集團遍布全港的門市，核查各店使用的電話線路，並為項目作記錄。',
      ),
      bi(
        'Used tools to cut the manual work: KML routes in Google My Maps to find each day’s stores quickly, a PowerShell script to sort the site photos by store, and a Bash script to run and log the network tests.',
        '善用工具減省人手工序：以 KML 路線檔配合 Google 我的地圖，快速找到每日到訪的門市，以 PowerShell 指令碼將現場照片按門市分類，並以 Bash 指令碼執行及記錄網絡測試。',
      ),
    ],
  },
  {
    id: 'hotel-icon',
    role: bi('Casual Waiter, F&B Banqueting', '炒散侍應（薈宴部）'),
    organisation: bi('Hotel ICON', '唯港薈'),
    period: bi('Feb 2024 – Present', '2024年2月 – 至今'),
    points: [
      bi(
        'Food and beverage service in the Banquet Department of a Forbes Four-Star, MICHELIN Key-awarded hotel owned by The Hong Kong Polytechnic University.',
        '於香港理工大學擁有、獲福布斯四星及米芝蓮一鑰匙評級的酒店薈宴部提供餐飲服務。',
      ),
      bi(
        'Guest service in a fast-paced environment, building teamwork, communication and composure under pressure.',
        '於快節奏環境中接待賓客，培養團隊合作、溝通及臨危不亂的能力。',
      ),
    ],
  },
];

export const LANGUAGES: { name: Bilingual; level: Bilingual }[] = [
  { name: bi('Cantonese', '廣東話'), level: bi('Fluent (native)', '流利（母語）') },
  { name: bi('English', '英語'), level: bi('Proficient reading; conversational speaking', '閱讀能力佳，能作基本會話') },
  { name: bi('Mandarin', '普通話'), level: bi('Basic conversation', '基本會話') },
];

export const CERTIFICATION = {
  name: bi('IELTS Academic', 'IELTS 學術類'),
  result: bi('Overall Band 6.5', '總分 6.5'),
};

export interface Achievement {
  id: string;
  title: Bilingual;
  year: string;
  award: Bilingual;
  detail: Bilingual;
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'smart-economy',
    title: bi(
      'Smart Economy in AI, Cyber Security & Robotics Contest (TECH Singularity 2026)',
      '智慧經濟比賽：人工智能、網絡安全及機械人技術（TECH Singularity 2026）',
    ),
    year: '2026',
    award: bi('Semi-finalist · College Student Group', '準決賽入圍・大專學生組'),
    detail: bi('Organised by HKITJC.', '由 HKITJC 主辦。'),
  },
  {
    id: 'scmp-journalist',
    title: bi('South China Morning Post “Experience as a Journalist” Course', '南華早報《記者體驗》課程'),
    year: '2021–2022',
    award: bi('Certificate of Participation', '參與證書'),
    detail: bi('Learned foundational English newspaper writing and interview techniques.', '學習英文新聞寫作及採訪的基本技巧。'),
  },
  {
    id: 'skh-robot',
    title: bi('The 3rd S.K.H. Secondary Schools Robot Competition', '第三屆聖公會中學機械人比賽'),
    year: '2020–2021',
    award: bi('Certificate of Participation', '參與證書'),
    detail: bi(
      'Designed robots and control programmes for a team-based competition, with an early attempt at AI road-sign recognition for navigation.',
      '以團隊對抗形式設計機械人及其控制程式，並嘗試運用人工智能辨識路標以指揮機械人。',
    ),
  },
];
