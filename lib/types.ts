export type ClueId =
  | "manual"
  | "note"
  | "photo"
  | "card"
  | "oldlog"
  | "scrap"
  | "script"
  | "drama"
  | "umbrella"
  | "guard"
  | "roster"
  | "shreds"
  | "rule"
  | "casefile"
  | "truth"
  | "promise";

export type EndingKey =
  | "handover"
  | "thirteenth"
  | "off"
  | "false"
  | "mad"
  | "sub"
  | "true"
  | "together"
  | "rain";

export interface Effects {
  clues?: ClueId[];
  flags?: string[];
  power?: number;
}

export interface Condition {
  clues?: ClueId[];
  flags?: string[];
  /** 特殊分支解锁条件：需要先完成过任意一个结局 */
  anyEnding?: boolean;
}

export interface Choice {
  label: string;
  to: string;
  if?: Condition;
  lockedHint?: string;
  hideIf?: Condition;
  onlyIf?: Condition;
  effects?: Effects;
  tag?: string;
  /** 选项下方常驻的说明提示（特殊分支 / 专属结局路线） */
  hint?: string;
  /** 明确标出的分支入口：如「林晚线」「雨夜线」 */
  branch?: string;
  /** 特殊分支：需先完成任意一个结局才解锁 */
  special?: boolean;
}

export interface PuzzleOption {
  key: string;
  text: string;
}

/** 拼合谜题的一块碎片 */
export interface PuzzlePiece {
  id: string;
  text: string;
}

export interface Puzzle {
  kind: "input" | "quiz" | "assemble";
  prompt: string;
  options?: PuzzleOption[];
  /** input / quiz 为标准答案；assemble 为按顺序用 | 连接的碎片 id */
  answer: string;
  /** assemble 专用：打乱顺序的碎片 */
  pieces?: PuzzlePiece[];
  /** assemble 专用：需要填满的槽位数 */
  slots?: number;
  failText: string;
  failPower?: number;
  successText: string;
  successTo: string;
  successEffects?: Effects;
  length?: number;
}

export interface StoryNode {
  id: string;
  chapter: number;
  place: string;
  title: string;
  time?: string;
  text: string[];
  choices?: Choice[];
  next?: string;
  puzzle?: Puzzle;
  ending?: EndingKey;
  enter?: Effects;
  hint?: string;
  /** 场景插画路径，如 /images/scene_desk.webp */
  image?: string;
}

export interface GameState {
  nodeId: string;
  clues: ClueId[];
  flags: Record<string, boolean>;
  power: number;
  visited: string[];
  ads: number;
  undoCount: number;
}
