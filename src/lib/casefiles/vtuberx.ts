import { bi } from '../i18n-text';
import type { CaseFile } from '../casefile';

// NØXELIA lives in keithku321's private repository, so this file holds prose and counts only: no excerpts, exhibits, paths or links.
// Counted on 25 December 2026 at the head of the main branch: lines with git blame, test functions by the author of each `def`.
const caseFile: CaseFile = {
  role: bi(
    'Co-developer of keithku321’s private project, with 26 of its 41 commits, most of them co-written with Claude. I built the motion engine, the Live2D rig and the speech-to-text; keithku321 started the project and trains the language model. We both write its tests and evaluations.',
    '本人為 keithku321 私人項目的共同開發者，在 41 次提交中佔 26 次，大部分與 Claude 協作編寫。本人負責動作引擎、Live2D 綁定及語音轉文字；keithku321 創立項目並訓練語言模型。測試及評測由雙方共同編寫。',
  ),
  facts: [
    { value: 1518, label: bi('lines in the motion engine, all mine', '行動作引擎程式碼，全部由本人編寫') },
    { value: 6, label: bi('Cantonese tones that lead her head and brows', '個廣東話聲調，帶動頭部及眉毛') },
    { value: 12, label: bi('moods, each with a strength from 0 to 1', '種語氣，各有 0 至 1 的強度') },
    { value: 187, label: bi('drawn layers in the Live2D rig', '個圖層組成 Live2D 綁定') },
    { value: 194, label: bi('of the project’s 283 test functions', '個測試函式由本人編寫（全項目共 283 個）') },
  ],
  contributions: [
    bi(
      'The middleware from the language model’s text to the avatar. It cuts a reply into sentences while the model is still writing, gives each one mood and a strength, and lets her face, posture and gestures all follow that one answer.',
      '由語言模型文字驅動虛擬形象的中介層：在模型仍在輸出時把回覆切成句子，為每句定出一種語氣及強度，再讓表情、姿勢及手勢全部跟從同一答案。',
    ),
    bi(
      'A Cantonese reading of every sentence. The tones come from the text itself, so they are free of pitch-tracking jitter; they lead her head and brows, while initials and finals shape her mouth.',
      '逐句分析廣東話讀音：聲調直接取自文字，不受音高追蹤的抖動影響，並帶動頭部及眉毛；聲母及韻母則決定口形。',
    ),
    bi(
      'Her Live2D rig, rebuilt from 187 layers with scripts around an auto-rigging tool: 12 moods, 11 effects, 8 drawn mouths, a shrug and a pondering pose. The artwork was made with an image model.',
      '以腳本配合自動綁定工具，用 187 個圖層重建 Live2D 綁定：12 種語氣、11 種效果、8 款手繪口形，以及攤手和托下巴兩個姿勢。美術素材由圖像模型生成。',
    ),
    bi(
      'Near-real-time Cantonese speech-to-text for Discord calls, using a speech model on the same computer. In a 60-second test with a music bot, the median delay was 1.0 s; it has not been tried with real callers.',
      '為 Discord 通話提供近乎即時的廣東話語音轉文字，語音模型於本機運行。以音樂機械人進行的 60 秒測試中，延遲中位數為 1.0 秒；尚未以真人通話測試。',
    ),
    bi(
      'Short fact cards on recent games, technology and slang, added to her prompt only when a comment names one. It needs no vector database and no web access on air. All 20 cards are still drafts awaiting approval.',
      '收錄近期遊戲、科技及潮語的資料卡，只在留言提及時才加入提示，毋須向量資料庫，直播時亦不用上網。現有 20 張卡全部仍為草稿，有待批核。',
    ),
    bi(
      'Fairer model checks: a blind style test that hides which answer comes from the trained model, and a validation loss split by category, because one overall figure said little.',
      '更公允的模型檢查：以盲測比較風格，不顯示哪個答案出自經訓練的模型；並按類別拆分驗證損失，因為單一總數難以說明問題。',
    ),
  ],
  flow: [
    {
      name: bi('The model’s reply', '模型的回覆'),
      note: bi('keithku321’s Cantonese model writes a sentence and tags it with a mood.', '由 keithku321 訓練的廣東話模型寫出句子，並標示語氣。'),
      link: bi('text, still being written', '仍在輸出的文字'),
    },
    {
      name: bi('One mood, one strength', '一種語氣，一個強度'),
      note: bi('Each sentence gets a single answer, such as “smug 0.8”. A sentence about an emergency is always calm.', '每句只得一個答案，例如「得意 0.8」。涉及緊急情況的句子一律保持冷靜。'),
      link: bi('the mood goes to every later step', '語氣傳到其後每一步'),
    },
    {
      name: bi('Cantonese reading', '廣東話讀音'),
      note: bi('Characters become syllables, tones, mouth shapes and pauses.', '把文字化為音節、聲調、口形及停頓。'),
      link: bi('six tones, ten mouth shapes', '六個聲調，十種口形'),
    },
    {
      name: bi('Voice', '聲音'),
      note: bi('A place is kept for a voice that follows the same mood. It is not built yet; a finished recording has stood in for it.', '預留位置予跟隨同一語氣的聲音。此部分尚未完成，測試時以現成錄音代替。'),
      link: bi('a recording, or silent timing', '錄音，或無聲計時'),
    },
    {
      name: bi('Four motion layers', '四個動作層'),
      note: bi('Idle life, speech, mood and gestures run together at up to 60 poses a second.', '日常動態、說話、語氣及手勢同時運行，每秒最多 60 個姿勢。'),
      link: bi('one pose per frame', '每格一個姿勢'),
    },
    {
      name: bi('VTube Studio', 'VTube Studio'),
      note: bi('Draws her Live2D model on screen.', '在畫面上繪出她的 Live2D 模型。'),
    },
  ],
  dispatches: [
    {
      title: bi('Reading the tune off the page', '從字裏讀出音調'),
      problem: bi(
        'Following loudness opens and closes a mouth, but Cantonese carries its meaning in pitch as well. Measuring pitch from a recording is jittery, and it needs the sound first.',
        '單靠音量只能令嘴巴開合，但廣東話的意思亦繫於音高。從錄音量度音高容易抖動，而且必須先有聲音。',
      ),
      decision: bi(
        'I took the tones from the text instead: each character becomes a syllable with one of six contours, and her head and brows follow the phrase’s rise and fall. The recording is only used to find the stressed syllables and line up the timing.',
        '本人改為從文字取得聲調：每個字化為帶有六種調型之一的音節，頭部及眉毛隨語句起伏。錄音只用於找出重音及對準時間。',
      ),
      result: bi(
        'On three test recordings, the tones read from the text matched the recorded pitch with correlations of 0.55, 0.61 and 0.71. Shuffled orders stayed below about 0.26 in 95% of tries.',
        '在三段測試錄音中，由文字得出的聲調與錄音音高的相關係數為 0.55、0.61 及 0.71；打亂次序後，95% 的結果低於約 0.26。',
      ),
    },
    {
      title: bi('One place where a feeling is defined', '一種情感，只有一個定義'),
      problem: bi(
        'What “smug” looks like was spread over the model’s table and the code. VTube Studio also remembers an expression left on by a hotkey: “calm” had been left on, and it hid every other mood.',
        '「得意」是甚麼模樣，原本散落於模型的表格及程式碼之中。VTube Studio 亦會記住以快捷鍵開啟的表情：「冷靜」一直開着，把其他語氣全部遮蓋。',
      ),
      decision: bi(
        'One table beside the avatar now defines every mood, and the engine, the training-data checks and the hotkeys all read it. The engine sends values and presses no hotkeys, and it switches leftovers off when it connects.',
        '現在每種語氣只由虛擬形象旁的一個表格定義，引擎、訓練數據檢查及快捷鍵全部讀取該表。引擎只傳送數值，不按快捷鍵，並在連線時關掉遺留的表情。',
      ),
      result: bi(
        'All 12 moods and the 5 effects tested read back from VTube Studio within 0.08 of the table. A mood can be tuned by typing numbers while she is on screen.',
        '12 種語氣及受測的 5 種效果，從 VTube Studio 讀回的數值與表格相差不超過 0.08。她在畫面上時，亦可直接輸入數字調校語氣。',
      ),
    },
    {
      title: bi('The first time she made a sound', '第一次真正出聲'),
      problem: bi(
        'Everything had been tuned in silence. With sound, she froze after every sentence, nearly half a second passed between two of them, and her mouth ran 0.10 s behind the voice.',
        '此前一切都在無聲下調校。一旦有聲音，她每說完一句便會停頓，句與句之間相隔近半秒，嘴形亦比聲音慢 0.10 秒。',
      ),
      decision: bi(
        'Sentences that follow each other now share one audio stream, and the lips are sent 0.15 s early because VTube Studio takes 0.13 s to show a value. I also cut her nods to the strongest stresses, at least about five seconds apart, after a demo showed her nodding every two.',
        '連續的句子現在共用同一條音訊串流，而嘴形會提早 0.15 秒送出，因為 VTube Studio 需時 0.13 秒才顯示數值。示範影片又顯示她每兩秒便點頭一次，本人遂改為只在最重的重音點頭，並相隔至少約五秒。',
      ),
      result: bi(
        'The gap fell to about 0.24 s, which is the delay of the headphones used, and the mouth came within about 0.01 s of the sound. This was measured on one Mac with a finished recording. Windows and a real voice are untested.',
        '句間停頓減至約 0.24 秒，即所用耳機本身的延遲，嘴形與聲音相差約 0.01 秒。以上數字以現成錄音在一部 Mac 上量度；Windows 及真正的合成聲音尚未測試。',
      ),
    },
  ],
};

export default caseFile;
