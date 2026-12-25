'use client';

import { bi, pick } from '@/lib/i18n-text';
import Label from '../abstracts/Label';
import { HalftoneField, PRESS, PosterSheet } from './press';

/// One button is the whole project, so it is the whole poster: the red close button of a Mac window, blown up until it
/// breaks out of its frame, with the pointer driven into it like a wedge.

const CAPTION = bi('THE LAST WINDOW OUT TURNS OFF THE APP', '關上最後一扇窗 程式隨即結束');
const LABEL = bi(
  'Constructivist poster of a macOS utility: the red close button of a window, enlarged until it bursts out of the window’s black frame, with a paper-white cross on it and a large black pointer driven into it.',
  '構成主義海報，描繪一個 macOS 工具程式：視窗的紅色關閉按鈕放大至衝破黑色窗框，按鈕上有紙白色交叉，一個巨大的黑色指標正刺入其中。',
);

/// The window is only an outline and two small buttons, because once it closes nothing else should be left.
export default function QuitOnClosePoster({ locale }: { locale: string }) {
  return (
    <PosterSheet label={pick(LABEL, locale)}>
      <path d="M0 360L640 226V360Z" fill={PRESS.kraft} />
      <HalftoneField x={392} y={196} columns={16} rows={7} step={14} fill={PRESS.ink} />
      <path d="M118 62H606V378H118Z" fill="none" stroke={PRESS.ink} strokeWidth={13} />
      <path d="M118 62H606V136H118Z" fill={PRESS.ink} />
      <circle cx={352} cy={99} r={19} fill={PRESS.paper} />
      <circle cx={408} cy={99} r={19} fill={PRESS.paper} />
      <circle cx={174} cy={150} r={134} fill={PRESS.red} />
      <g stroke={PRESS.paper} strokeWidth={21}>
        <path d="M116 92L232 208" />
        <path d="M232 92L116 208" />
      </g>
      <path d="M214 176L396 252L320 271L364 344L328 366L284 292L232 346Z" fill={PRESS.ink} stroke={PRESS.paper} strokeWidth={9} strokeLinejoin="round" />
      <Label x={618} y={42} className="poster-type" fontSize={18} fill={PRESS.ink} textAnchor="end">
        {pick(CAPTION, locale)}
      </Label>
    </PosterSheet>
  );
}
