import { bi } from '../i18n-text';
import type { CaseFile } from '../casefile';

// Evidence for QuitOnClose, read from the public repository at commit 3fccac5. The 470 lines are the nine Swift source
// files without blank and comment lines.
const caseFile: CaseFile = {
  role: bi(
    "Committed and published the app as the repository's only contributor, with AI coding assistance: Claude is the credited co-author on 5 of the 8 commits, which were made over two days.",
    '以程式庫唯一貢獻者的身分提交及發佈此程式，並使用 AI 編程輔助：8 次提交中有 5 次列明 Claude 為共同作者，全部提交在兩天內完成。',
  ),
  facts: [
    { value: 470, label: bi('lines of Swift: the whole app', '行 Swift 程式碼，即整個程式') },
    { value: 0, label: bi('third-party dependencies, and no network use', '個第三方依賴套件，亦不使用網絡') },
    { value: 33, label: bi('checks written, with no test framework', '項檢查，毋須測試框架') },
    { value: 8, label: bi('commits over two days', '次提交，在兩天內完成') },
    { value: 5, suffix: '/8', label: bi('commits co-authored with Claude', '次提交與 Claude 共同撰寫') },
  ],
  flow: [
    {
      name: bi('A click', '一次點按'),
      note: bi(
        'The app wakes on each left click and looks up the control under the pointer. Between clicks it does nothing.',
        '每次點按左鍵時，程式才會運作，並查看指標下的是甚麼控制項。兩次點按之間不作任何工作。',
      ),
      link: bi('An enabled red button', '可用的紅色按鈕'),
    },
    {
      name: bi('The exceptions', '例外情況'),
      note: bi(
        'Listed apps and windows with several tabs are left alone. Windows on other desktops are noted before this one goes.',
        '名單上的程式及開啟了多個分頁的視窗一律不理會。其他桌面上的視窗，會在這個視窗消失之前先行記下。',
      ),
      link: bi('Window watched', '監察視窗'),
    },
    {
      name: bi('The wait', '等候'),
      note: bi(
        'A look every quarter of a second, for up to a minute, until the window has really closed.',
        '每四分之一秒查看一次，最長一分鐘，直至視窗確實關閉。',
      ),
      link: bi('Window gone', '視窗已關閉'),
    },
    {
      name: bi('The decision', '決定'),
      note: bi(
        'If any other window is open, on this desktop or another, the app stays. If none is left, it goes.',
        '只要這個或其他桌面仍有視窗，程式便會保留；一個也沒有，便會結束。',
      ),
      link: bi('A polite request', '禮貌的要求'),
    },
    {
      name: bi('The app quits', '程式結束'),
      note: bi(
        'It is asked, never forced, so it can still offer to save unsaved work.',
        '只會要求，從不強制，因此程式仍可提示儲存未完成的工作。',
      ),
    },
  ],
  dispatches: [
    {
      title: bi('One full screen window took the others with it', '關閉一個全螢幕視窗，連累其他視窗'),
      problem: bi(
        'The Accessibility API only lists windows on the desktop in view. Closing one full screen window therefore quit the app, along with its windows on other desktops.',
        '輔助使用 API 只會列出當前桌面的視窗，因此關閉一個全螢幕視窗後，整個程式連同其他桌面上的視窗也一併結束。',
      ),
      decision: bi(
        'The window server is asked instead, through three private functions that are looked up while the app runs. The other windows are noted at the click, because closing a full screen window also switches desktops.',
        '改為向視窗伺服器查詢，使用三個在執行時才尋找的私有函式。其他視窗會在點按一刻先行記下，因為關閉全螢幕視窗亦會切換桌面。',
      ),
      result: bi(
        'An app keeps running while it has a window on any desktop. If a macOS update removes those functions, the rest of the app still works.',
        '只要任何一個桌面仍有視窗，程式便會繼續執行。即使日後 macOS 更新移除這些函式，本程式的其他功能仍可運作。',
      ),
    },
    {
      title: bi('Tabs disappear with their window', '分頁隨視窗一同消失'),
      problem: bi(
        'A window with several tabs is still one window, so closing it could quit the whole app. Afterwards it is too late to ask: the tabs have gone with the window.',
        '一個開啟了多個分頁的視窗仍算作一個視窗，關閉它便可能結束整個程式。事後再查已太遲，因為分頁已隨視窗消失。',
      ),
      decision: bi(
        'The tabs are counted at the click, level by level from the top of the window. The search skips web pages, which can contain tabs of their own, and stops at the second tab or after 600 controls.',
        '在點按一刻便計算分頁數目，由視窗頂層逐層搜尋。搜尋會略過本身可能含有分頁的網頁，並在找到第二個分頁或查看 600 個控制項後停止。',
      ),
      result: bi(
        'A window with several tabs never quits its app, and even a very large window cannot hold up a click.',
        '開啟了多個分頁的視窗永遠不會令程式結束，即使視窗極大，亦不會拖慢點按。',
      ),
    },
    {
      title: bi('Quitting is not leaving full screen', '結束程式不等於離開全螢幕'),
      problem: bi(
        'To reopen an app in full screen, its last state has to be remembered. But quitting closes the window, which could look like leaving full screen and erase that memory.',
        '要讓程式以全螢幕重新開啟，便須記住其最後狀態。但結束程式會關閉視窗，看來就像離開全螢幕，記憶便可能因此抹去。',
      ),
      decision: bi(
        'Three cases are told apart: unchanged, left and closed. A window that no longer exists or is no longer listed counts as closed, never as left.',
        '把情況分為三種：不變、離開及關閉。視窗若已不存在或不再列出，一律視為關閉，絕不視為離開。',
      ),
      result: bi(
        'Only really leaving full screen clears the memory. At the next launch, the first window to settle is put back into full screen once the app is in front.',
        '只有真正離開全螢幕才會清除記憶。下次開啟時，待程式位於最前，第一個穩定下來的視窗便會回到全螢幕。',
      ),
    },
  ],
  excerpts: [
    {
      title: bi('The whole decision', '整個決定'),
      path: 'Sources/CloseDecision.swift',
      language: 'swift',
      url: 'https://github.com/Test-Plus-XD/QuitOnClose/blob/3fccac537c34b32e6aa8afc35487bec21fe33d78/Sources/CloseDecision.swift#L1-L16',
      code: [
        "// Describes what to do with an application after its red button has been pressed.",
        "enum CloseDecision: Equatable {",
        "    case wait",
        "    case keepRunning",
        "    case quit",
        "",
        "    // Chooses the next step from the application's current windows.",
        "    // A window that is still open may be showing a save prompt, or the press may have been",
        "    // abandoned, so the application is never quit until that window has actually closed.",
        "    static func make(closingWindowIsOpen: Bool, otherWindowCount: Int) -> CloseDecision {",
        "        if closingWindowIsOpen {",
        "            return .wait",
        "        }",
        "        return otherWindowCount > 0 ? .keepRunning : .quit",
        "    }",
        "}",
      ].join('\n'),
      note: bi(
        'The complete file. An open window always means wait, because it may be showing a save prompt, or the press may have been abandoned.',
        '這是整個檔案。只要視窗仍然開啟，便一律等候，因為它可能正顯示儲存提示，用戶亦可能已放棄點按。',
      ),
    },
    {
      title: bi('If in doubt, quit nothing', '若有疑問，一律不結束'),
      path: 'Sources/ExclusionList.swift',
      language: 'swift',
      url: 'https://github.com/Test-Plus-XD/QuitOnClose/blob/3fccac537c34b32e6aa8afc35487bec21fe33d78/Sources/ExclusionList.swift#L21-L30',
      code: [
        "    // Loads the first readable file, so the user's list takes priority over the bundled default.",
        "    // Returns nil when nothing can be read; callers must then avoid quitting anything.",
        "    static func load(from fileLocations: [URL]) -> ExclusionList? {",
        "        for location in fileLocations {",
        "            if let contents = try? String(contentsOf: location, encoding: .utf8) {",
        "                return ExclusionList(contents: contents)",
        "            }",
        "        }",
        "        return nil",
        "    }",
      ].join('\n'),
      note: bi(
        'A list that cannot be read is not treated as an empty one. An empty list would let every app be quit, so the caller stops instead.',
        '無法讀取的名單，並不等同於空白名單。空白名單會容許結束任何程式，因此呼叫者會就此停止。',
      ),
    },
  ],
};

export default caseFile;
