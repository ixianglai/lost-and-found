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
  sanity?: number;
}

export interface Condition {
  clues?: ClueId[];
  flags?: string[];
  sanityMin?: number;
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
  failSanity?: number;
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
}

export interface GameState {
  nodeId: string;
  clues: ClueId[];
  flags: Record<string, boolean>;
  power: number;
  sanity: number;
  visited: string[];
  ads: number;
  undoCount: number;
}
