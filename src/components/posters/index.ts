import type { ComponentType } from 'react';
import DshAutoReply from './dsh-autoreply';
import QuitOnClose from './quit-on-close';
import Vtuberx from './vtuberx';
import YoloObjectDetection from './yolo-object-detection';
import ZuulGame from './zuul-game';

// The repository posters, keyed by project id. Every project with no video needs one (tested), since the
// poster stands in for the missing reel in the gazette and the page hero.
export const REPO_POSTERS: Record<string, ComponentType<{ locale: string }>> = {
  'dsh-autoreply': DshAutoReply,
  'quit-on-close': QuitOnClose,
  vtuberx: Vtuberx,
  'yolo-object-detection': YoloObjectDetection,
  'zuul-game': ZuulGame,
};
