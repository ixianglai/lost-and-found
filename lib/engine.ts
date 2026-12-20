import type { Choice, Condition, Effects, GameState, Puzzle, StoryNode } from "./types";
import { START_NODE } from "./story";

export const MAX_POWER = 100;
export const START_POWER = 87;
export const NODE_COST = 1;
export const PUZZLE_FAIL_COST = 6;
export const AD_GAIN = 6;
export const HINT_MASTER_AT = 5;

export function createState(): GameState {
  return {
    nodeId: START_NODE,
    clues: [],
    flags: {},
    power: START_POWER,
    visited: [START_NODE],
    ads: 0,
    undoCount: 0,
  };
}

function clamp(value: number, max: number): number {
  return Math.max(0, Math.min(max, value));
}

export function applyEffects(state: GameState, effects?: Effects): GameState {
  if (!effects) return state;
  const clues = new Set(state.clues);
  (effects.clues ?? []).forEach((c) => clues.add(c));
  const flags = { ...state.flags };
  (effects.flags ?? []).forEach((f) => {
    flags[f] = true;
  });
  return {
    ...state,
    clues: [...clues],
    flags,
    power: clamp(state.power + (effects.power ?? 0), MAX_POWER),
  };
}

/** 局外进度上下文：跨周目的解锁状态，不随单个存档走 */
export interface ProgressContext {
  /** 是否已完成过任意一个结局（图鉴非空） */
  anyEnding?: boolean;
}

export function meetsCondition(state: GameState, condition?: Condition, ctx?: ProgressContext): boolean {
  if (!condition) return true;
  if (condition.anyEnding && !ctx?.anyEnding) return false;
  if (condition.clues && !condition.clues.every((c) => state.clues.includes(c))) return false;
  if (condition.flags && !condition.flags.every((f) => state.flags[f])) return false;
  return true;
}

export function isChoiceAvailable(state: GameState, choice: Choice, ctx?: ProgressContext): boolean {
  return meetsCondition(state, choice.if, ctx);
}

export function isChoiceVisible(state: GameState, choice: Choice): boolean {
  if (choice.onlyIf && !meetsCondition(state, choice.onlyIf)) return false;
  if (choice.hideIf && meetsCondition(state, choice.hideIf)) return false;
  return true;
}

export function enterNode(state: GameState, node: StoryNode, opts?: { free?: boolean }): GameState {
  const applied = applyEffects(state, node.enter);
  const cost = node.ending ? 0 : opts?.free ? 0 : NODE_COST;
  const visited = applied.visited.includes(node.id) ? applied.visited : [...applied.visited, node.id];
  return { ...applied, nodeId: node.id, power: clamp(applied.power - cost, MAX_POWER), visited };
}

export function moveTo(state: GameState, nodes: Record<string, StoryNode>, nodeId: string, opts?: { free?: boolean }): GameState {
  const node = nodes[nodeId];
  if (!node) throw new Error(`未找到剧情节点: ${nodeId}`);
  return enterNode(state, node, opts);
}

export function choose(state: GameState, nodes: Record<string, StoryNode>, choice: Choice, ctx?: ProgressContext): GameState {
  if (!isChoiceAvailable(state, choice, ctx)) {
    throw new Error(`选项不可用: ${choice.label}`);
  }
  const withEffects = applyEffects(state, choice.effects);
  return moveTo(withEffects, nodes, choice.to);
}

export function solvePuzzle(
  state: GameState,
  nodes: Record<string, StoryNode>,
  node: StoryNode,
  input: string,
): { ok: boolean; state: GameState; message: string } {
  const puzzle = node.puzzle as Puzzle;
  const value = input.trim();
  const ok =
    puzzle.kind === "assemble"
      ? value === puzzle.answer
      : puzzle.kind === "quiz"
        ? value.toUpperCase() === puzzle.answer.toUpperCase()
        : value === puzzle.answer;
  if (!ok) {
    return {
      ok: false,
      state: applyEffects(state, { power: -(puzzle.failPower ?? PUZZLE_FAIL_COST) }),
      message: puzzle.failText,
    };
  }
  const next = applyEffects(state, puzzle.successEffects);
  return { ok: true, state: moveTo(next, nodes, puzzle.successTo), message: puzzle.successText };
}

export function failureOf(state: GameState): "ending_off" | null {
  if (state.power <= 0) return "ending_off";
  return null;
}

export function applyAd(state: GameState): GameState {
  const ads = state.ads + 1;
  const flags = { ...state.flags };
  if (ads >= HINT_MASTER_AT) flags.hintMaster = true;
  return { ...state, ads, flags, power: clamp(state.power + AD_GAIN, MAX_POWER) };
}

export function endingOf(node: StoryNode) {
  return node.ending ?? null;
}

export function progressOf(state: GameState, total: number): number {
  return Math.min(100, Math.round((state.visited.length / total) * 100));
}
