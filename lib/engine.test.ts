import { describe, expect, it } from "vitest";
import { applyDelivery, bowlerEligibility, newInnings, patternOptions, quotaFor, quotaFromPattern, summarise, undoLastBall } from "./engine";
import type { Format, Innings, Quota } from "./types";

const LONG = { format: "long" as Format, overs: 20, playersPerSide: 11 };
const SHORT8 = { format: "short" as Format, overs: 8, playersPerSide: 8 };

function start(): Innings {
  const inn = newInnings("A", "B");
  inn.started = true; inn.strikerId = "a1"; inn.nonStrikerId = "a2"; inn.currentBowlerId = "b1";
  return inn;
}
/** bowl n dot balls, rotating bowlers b1..b6 at over ends */
function dots(match: typeof LONG, inn: Innings, n: number): Innings {
  let cur = inn; let bowlerSeq = 1;
  for (let i = 0; i < n; i++) {
    if (cur.awaitingBowler) {
      bowlerSeq = (bowlerSeq % 6) + 1;
      cur = { ...cur, currentBowlerId: `b${bowlerSeq}`, awaitingBowler: false };
    }
    cur = applyDelivery(match, cur, { runs: 0 }).innings;
  }
  return cur;
}

describe("long-pitch quota pattern", () => {
  it.each([[5, 1], [8, 2], [10, 2], [12, 3], [15, 3], [20, 4], [50, 10]])(
    "%i overs → max %i per bowler", (overs, max) => {
      expect(quotaFor("long", overs).normalMax).toBe(max);
    });
});

describe("short-pitch custom quota", () => {
  const q8: Quota = { normalMax: 2, exceedCount: 1, exceedMax: 3 };   // 8 ov: one 3, rest 2
  const q10: Quota = { normalMax: 2, exceedCount: 2, exceedMax: 3 };  // 10 ov: two 3s
  const q12: Quota = { normalMax: 3, exceedCount: 1, exceedMax: 4 };  // 12 ov: one 4

  function innWith(overs: Record<string, number>, prev = "b9"): Innings {
    const inn = start();
    inn.previousBowlerId = prev; inn.currentBowlerId = null; inn.awaitingBowler = true;
    let over = 0;
    for (const [bowler, n] of Object.entries(overs))
      for (let o = 0; o < n; o++, over++)
        for (let b = 0; b < 6; b++)
          inn.balls.push({
            id: `${bowler}-${over}-${b}`, strikerId: "a1", nonStrikerId: "a2", bowlerId: bowler,
            batRuns: 0, extraRuns: 0, totalRuns: 0, legal: true, freeHit: false, label: "0", over,
          });
    return inn;
  }

  it("8 overs: one bowler may bowl a 3rd, then others are capped at 2", () => {
    const inn = innWith({ b1: 2, b2: 2, b3: 2 });
    expect(bowlerEligibility(inn, "b1", q8).ok).toBe(true); // takes the exceed slot
    const inn2 = innWith({ b1: 3, b2: 2, b3: 2 });
    expect(bowlerEligibility(inn2, "b2", q8).ok).toBe(false); // slot used by b1
    expect(bowlerEligibility(inn2, "b1", q8).ok).toBe(false); // hard max 3 reached
    expect(bowlerEligibility(inn2, "b4", q8).ok).toBe(true);
  });

  it("10 overs: two bowlers may bowl 3 each", () => {
    const inn = innWith({ b1: 3, b2: 2, b3: 2 });
    expect(bowlerEligibility(inn, "b2", q10).ok).toBe(true);
    const inn2 = innWith({ b1: 3, b2: 3, b3: 2 });
    expect(bowlerEligibility(inn2, "b3", q10).ok).toBe(false);
  });

  it("12 overs: normal max 3, one bowler up to 4", () => {
    const inn = innWith({ b1: 3, b2: 3, b3: 3 });
    expect(bowlerEligibility(inn, "b1", q12).ok).toBe(true);
    const inn2 = innWith({ b1: 4, b2: 3, b3: 3 });
    expect(bowlerEligibility(inn2, "b2", q12).ok).toBe(false);
  });

  it("blocks consecutive overs", () => {
    const inn = innWith({ b1: 1 }, "b1");
    const e = bowlerEligibility(inn, "b1", q8);
    expect(e.ok).toBe(false); expect(e.reason).toContain("in a row");
  });
});

describe("delivery rules", () => {
  it("wide and no-ball are not legal balls", () => {
    let inn = start();
    inn = applyDelivery(LONG, inn, { runs: 0, extraType: "wide" }).innings;
    inn = applyDelivery(LONG, inn, { runs: 2, extraType: "noball" }).innings;
    const s = summarise(inn);
    expect(s.legalBalls).toBe(0); expect(s.runs).toBe(4); expect(s.oversText).toBe("0.0");
  });

  it("long pitch: free hit after no-ball, only run out possible", () => {
    let inn = start();
    inn = applyDelivery(LONG, inn, { runs: 0, extraType: "noball" }).innings;
    expect(inn.nextFreeHit).toBe(true);
    const blocked = applyDelivery(LONG, inn, { runs: 0, wicketType: "bowled" });
    expect(blocked.error).toBeTruthy();
    inn = applyDelivery(LONG, inn, { runs: 1 }).innings;
    expect(inn.nextFreeHit).toBe(false);
  });

  it("short pitch: NO free hit after no-ball", () => {
    let inn = start();
    inn = applyDelivery(SHORT8, inn, { runs: 0, extraType: "noball" }).innings;
    expect(inn.nextFreeHit).toBe(false);
  });

  it("short pitch: hitting a six = batter out, no runs, legal ball", () => {
    const r = applyDelivery(SHORT8, start(), { runs: 6 });
    const s = summarise(r.innings);
    expect(r.event).toBe("sixout");
    expect(s.runs).toBe(0); expect(s.wickets).toBe(1); expect(s.legalBalls).toBe(1);
    expect(r.innings.awaitingBatter).toBe("striker");
  });

  it("long pitch: six is six runs", () => {
    const r = applyDelivery(LONG, start(), { runs: 6 });
    expect(summarise(r.innings).runs).toBe(6);
    expect(summarise(r.innings).wickets).toBe(0);
  });

  it("strike rotates on odd runs and at over end", () => {
    let inn = start();
    inn = applyDelivery(LONG, inn, { runs: 1 }).innings;
    expect(inn.strikerId).toBe("a2");
    inn = dots(LONG, inn, 5); // finish over (a2 facing, dots)
    expect(inn.awaitingBowler).toBe(true);
    expect(inn.strikerId).toBe("a1"); // ends swapped
    expect(inn.previousBowlerId).toBe("b1");
  });

  it("bye/legbye: legal, extras, batter not credited", () => {
    let inn = start();
    inn = applyDelivery(LONG, inn, { runs: 2, extraType: "legbye" }).innings;
    const s = summarise(inn);
    expect(s.runs).toBe(2); expect(s.legalBalls).toBe(1);
    expect(s.batting.find((b) => b.playerId === "a1")!.runs).toBe(0);
    expect(s.extras.legbye).toBe(2);
  });

  it("undo restores previous state", () => {
    let inn = start();
    inn = applyDelivery(LONG, inn, { runs: 4 }).innings;
    inn = applyDelivery(LONG, inn, { runs: 0, wicketType: "bowled" }).innings;
    inn = { ...inn, strikerId: "a3", awaitingBatter: null };
    inn = applyDelivery(LONG, inn, { runs: 1 }).innings;
    const undone = undoLastBall(LONG, inn, { strikerId: "a1", nonStrikerId: "a2", bowlerId: "b1" });
    const s = summarise(undone);
    expect(s.runs).toBe(4); expect(s.wickets).toBe(1); expect(s.legalBalls).toBe(2);
    expect(undone.strikerId).toBe("a3");
  });

  const OPENERS = { strikerId: "a1", nonStrikerId: "a2", bowlerId: "b1" };

  it("undo works repeatedly, ball by ball, back to the start", () => {
    let inn = start();
    inn = applyDelivery(LONG, inn, { runs: 1 }).innings;   // a2 on strike
    inn = applyDelivery(LONG, inn, { runs: 4 }).innings;
    inn = applyDelivery(LONG, inn, { runs: 0, extraType: "wide" }).innings;
    inn = applyDelivery(LONG, inn, { runs: 2 }).innings;
    expect(summarise(inn).runs).toBe(8);

    inn = undoLastBall(LONG, inn, OPENERS);
    expect(summarise(inn).runs).toBe(6);
    expect(summarise(inn).legalBalls).toBe(2); // wide is not legal
    inn = undoLastBall(LONG, inn, OPENERS);
    expect(summarise(inn).runs).toBe(5);
    expect(summarise(inn).extras.total).toBe(0);
    inn = undoLastBall(LONG, inn, OPENERS);
    expect(summarise(inn).runs).toBe(1);
    expect(inn.strikerId).toBe("a2"); // strike rotation restored
    inn = undoLastBall(LONG, inn, OPENERS);
    const s = summarise(inn);
    expect(s.runs).toBe(0); expect(s.wickets).toBe(0); expect(s.legalBalls).toBe(0);
    expect(inn.strikerId).toBe("a1"); expect(inn.nonStrikerId).toBe("a2");
    expect(inn.currentBowlerId).toBe("b1"); expect(inn.completed).toBe(false);
  });

  it("undo a wicket before and after the new batter comes in", () => {
    let inn = start();
    inn = applyDelivery(LONG, inn, { runs: 3 }).innings;   // a2 on strike
    inn = applyDelivery(LONG, inn, { runs: 0, wicketType: "bowled" }).innings;
    expect(inn.awaitingBatter).toBe("striker");
    // Undo while the next-batter picker is showing: a2 is back, no wicket.
    const back = undoLastBall(LONG, inn, OPENERS);
    expect(summarise(back).wickets).toBe(0);
    expect(back.strikerId).toBe("a2"); expect(back.awaitingBatter).toBeNull();

    // New batter a3 comes in and scores, then undo twice.
    inn = { ...inn, strikerId: "a3", awaitingBatter: null };
    inn = applyDelivery(LONG, inn, { runs: 4 }).innings;
    inn = undoLastBall(LONG, inn, OPENERS);
    expect(summarise(inn).runs).toBe(3);
    expect(summarise(inn).wickets).toBe(1);
    expect(inn.strikerId).toBe("a3"); // selection restored, picker not reshown
    inn = undoLastBall(LONG, inn, OPENERS);
    expect(summarise(inn).wickets).toBe(0);
    expect(inn.strikerId).toBe("a2");
  });

  it("undo across an over end restores bowler, quota and strike", () => {
    let inn = dots(LONG, start(), 6); // over 1 done by b1
    expect(inn.awaitingBowler).toBe(true);
    expect(bowlerEligibility(inn, "b1", quotaFor("long", 20)).ok).toBe(false);
    inn = { ...inn, currentBowlerId: "b2", awaitingBowler: false };
    inn = applyDelivery(LONG, inn, { runs: 6 }).innings;
    expect(summarise(inn).runs).toBe(6);

    inn = undoLastBall(LONG, inn, OPENERS); // undo first ball of over 2
    expect(summarise(inn).runs).toBe(0);
    expect(summarise(inn).legalBalls).toBe(6);
    expect(inn.currentBowlerId).toBe("b2");       // chosen bowler kept
    expect(inn.previousBowlerId).toBe("b1");
    expect(inn.awaitingBowler).toBe(false);

    inn = undoLastBall(LONG, inn, OPENERS); // undo last ball of over 1
    expect(summarise(inn).legalBalls).toBe(5);
    expect(inn.currentBowlerId).toBe("b1");
    expect(inn.awaitingBowler).toBe(false);
    const card = summarise(inn).bowling.find((b) => b.playerId === "b1")!;
    expect(card.overs).toBe("0.5");               // bowler figures restored
  });

  it("undo restores free-hit state both ways", () => {
    let inn = start();
    inn = applyDelivery(LONG, inn, { runs: 0, extraType: "noball" }).innings;
    expect(inn.nextFreeHit).toBe(true);
    inn = applyDelivery(LONG, inn, { runs: 1 }).innings; // free-hit ball
    expect(inn.nextFreeHit).toBe(false);
    inn = undoLastBall(LONG, inn, OPENERS);
    expect(inn.nextFreeHit).toBe(true);           // free hit is live again
    inn = undoLastBall(LONG, inn, OPENERS);
    expect(inn.nextFreeHit).toBe(false);          // no-ball itself undone
    expect(summarise(inn).runs).toBe(0);
  });

  it("undo the innings-ending ball reopens the innings", () => {
    const ONE = { format: "long" as Format, overs: 1, playersPerSide: 11 };
    let inn = dots(ONE, start(), 5);
    inn = applyDelivery(ONE, inn, { runs: 4 }).innings;
    expect(inn.completed).toBe(true);
    inn = undoLastBall(ONE, inn, OPENERS);
    expect(inn.completed).toBe(false);
    expect(summarise(inn).legalBalls).toBe(5);
    expect(summarise(inn).runs).toBe(0);
    expect(inn.currentBowlerId).toBe("b1");
  });

  it("undo a short-pitch six-out brings the batter back", () => {
    let inn = start();
    inn = applyDelivery(SHORT8, inn, { runs: 6 }).innings;
    expect(summarise(inn).wickets).toBe(1);
    inn = undoLastBall(SHORT8, inn, OPENERS);
    expect(summarise(inn).wickets).toBe(0);
    expect(inn.strikerId).toBe("a1");
    expect(inn.awaitingBatter).toBeNull();
  });
});

describe("bowling pattern presets", () => {
  it("offers the local patterns for 8, 10 and 12 overs", () => {
    expect(patternOptions(8)[0].pattern).toEqual([3, 2, 2, 1]);
    const ten = patternOptions(10).map((o) => o.pattern.join("-"));
    expect(ten[0]).toBe("3-3-2-2");
    expect(ten).toContain("3-2-2-2-1");
    const twelve = patternOptions(12).map((o) => o.pattern.join("-"));
    expect(twelve[0]).toBe("4-3-3-2");
    expect(twelve).toContain("3-3-3-3");
  });

  it("every generated pattern sums to the total overs", () => {
    for (const overs of [5, 6, 7, 8, 9, 10, 11, 12, 15, 16, 20, 50]) {
      for (const opt of patternOptions(overs))
        expect(opt.pattern.reduce((a, b) => a + b, 0)).toBe(overs);
    }
  });

  it("selecting a preset pattern enforces its caps", () => {
    const quota = quotaFromPattern([3, 2, 2, 1]);
    expect(quota).toEqual({ normalMax: 2, exceedCount: 1, exceedMax: 3 });
    const inn = start();
    inn.previousBowlerId = "b9"; inn.currentBowlerId = null; inn.awaitingBowler = true;
    let over = 0;
    for (const [bowler, n] of Object.entries({ b1: 3, b2: 2, b3: 2 }))
      for (let o = 0; o < n; o++, over++)
        for (let b = 0; b < 6; b++)
          inn.balls.push({
            id: `${bowler}-${over}-${b}`, strikerId: "a1", nonStrikerId: "a2", bowlerId: bowler,
            batRuns: 0, extraRuns: 0, totalRuns: 0, legal: true, freeHit: false, label: "0", over,
          });
    expect(bowlerEligibility(inn, "b1", quota).ok).toBe(false); // already bowled 3
    expect(bowlerEligibility(inn, "b2", quota).ok).toBe(false); // 3-over slot used by b1
    expect(bowlerEligibility(inn, "b4", quota).ok).toBe(true);  // fresh bowler, up to 2
    expect(quotaFromPattern([3, 3, 3, 3])).toEqual({ normalMax: 3, exceedCount: 0, exceedMax: 3 });
  });

  it("pattern numbers are caps only — 3/2/1/1/1 in 8 overs is allowed", () => {
    const quota = quotaFromPattern([3, 2, 2, 1]); // one slot at 3, others max 2
    const innWith = (overs: Record<string, number>): Innings => {
      const inn = start();
      inn.previousBowlerId = "b9"; inn.currentBowlerId = null; inn.awaitingBowler = true;
      let over = 0;
      for (const [bowler, n] of Object.entries(overs))
        for (let o = 0; o < n; o++, over++)
          for (let b = 0; b < 6; b++)
            inn.balls.push({
              id: `${bowler}-${over}-${b}`, strikerId: "a1", nonStrikerId: "a2", bowlerId: bowler,
              batRuns: 0, extraRuns: 0, totalRuns: 0, legal: true, freeHit: false, label: "0", over,
            });
      return inn;
    };
    // Five bowlers used, nobody forced to fill the pattern exactly.
    const inn = innWith({ b1: 3, b2: 2, b3: 1, b4: 1 }); // 7 overs bowled
    expect(bowlerEligibility(inn, "b5", quota).ok).toBe(true);  // 5th bowler, 1 over
    expect(bowlerEligibility(inn, "b3", quota).ok).toBe(true);  // may reach 2
    expect(bowlerEligibility(inn, "b2", quota).ok).toBe(false); // second bowler to 3 blocked
    expect(bowlerEligibility(inn, "b1", quota).ok).toBe(false); // already at cap 3
  });
});
