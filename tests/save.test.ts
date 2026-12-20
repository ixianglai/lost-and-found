import { describe, expect, it } from "vitest";
import { exportCode, importCode, readAlbum, readAlbumMeta, readSaves, mergeProgress, snapshotProgress, unlockEnding, writeSlot } from "@/lib/save";
import { createState } from "@/lib/engine";

describe("进度快照与合并（账号云同步）", () => {
  it("图鉴取并集：云端多出来的结局补进本地，不会丢本地已解锁的", () => {
    unlockEnding("true");
    const before = readAlbum();
    expect(before).toContain("true");

    const res = mergeProgress({
      album: ["true", "handoff"],
      meta: { handoff: 1700000000000 },
      slots: {},
    });
    expect(res.added).toBe(1);
    const after = readAlbum();
    expect(after).toContain("true");
    expect(after).toContain("handoff");
    expect(readAlbumMeta().handoff).toBe(1700000000000);
  });

  it("存档按时间取新：较旧的云端存档不会覆盖本地较新的存档", () => {
    writeSlot("s1", { ...createState(), nodeId: "locker3" });
    mergeProgress({
      album: [],
      meta: {},
      slots: { s1: { at: 1, state: { ...createState(), nodeId: "start" } } },
    });
    expect(readSaves().s1?.state.nodeId).toBe("locker3");

    mergeProgress({
      album: [],
      meta: {},
      slots: { s2: { at: Date.now() + 60_000, state: { ...createState(), nodeId: "final" } } },
    });
    expect(readSaves().s2?.state.nodeId).toBe("final");
  });

  it("snapshotProgress 返回当前进度副本，空输入不改变任何数据；进度码只认进度数据", () => {
    const snap = snapshotProgress();
    expect(snap.album).toContain("true");
    expect(snap.slots.s1?.state.nodeId).toBe("locker3");
    snap.album.push("mutated");
    expect(readAlbum()).not.toContain("mutated");

    const before = readAlbum().length;
    expect(mergeProgress(null).added).toBe(0);
    expect(mergeProgress(undefined).added).toBe(0);
    expect(readAlbum().length).toBe(before);

    expect(importCode("not-base64!!")).toBe(false);
    expect(importCode(btoa(JSON.stringify({ hello: 1 })))).toBe(false);
    expect(importCode(exportCode())).toBe(0);
  });

  it("任意结局（包括坏结局）都会写入图鉴，作为特殊分支的解锁依据", () => {
    expect(unlockEnding("off")).toBe(true);
    expect(readAlbum()).toContain("off");
    expect(readAlbum().length).toBeGreaterThan(0);
    expect(unlockEnding("off")).toBe(false);
  });
});
