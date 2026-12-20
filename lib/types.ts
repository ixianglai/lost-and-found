export type ClueId = "manual" | "card" | "oldlog" | "script" | "umbrella" | "guard";

export type EndingKey =
  | "handover"
  | "thirteenth"
  | "off"
  | "false"
  | "mad"
  | "sub"
  | "true";

export interface Effects {
  clues?: ClueId[];
  flags?: string[];
  power?: number;
}

export interface Condition {
  clues?: ClueId[];
  flags?: string[];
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
}

export interface PuzzleOption {
  key: string;
  text: string;
}

export interface Puzzle {
  kind: "input" | "quiz";
  prompt: string;
  options?: PuzzleOption[];
  answer: string;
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
