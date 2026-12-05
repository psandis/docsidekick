import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import { loadDefaults } from "../src/config/load.js";
import { choose, count, crossCount } from "../src/limits/choose.js";

const { limits: rules } = loadDefaults(join(import.meta.dirname, ".."));
const item = (right, first, second = 0.1) => ({
  right,
  hits: [
    { id: "a", score: first },
    { id: "b", score: second },
  ],
});
// Ten that passage "a" answers, with high scores, and ten that nothing answers, with lower ones
const clear = [
  ...Array.from({ length: 10 }, (_, i) => item("a", 0.6 + i / 100)),
  ...Array.from({ length: 10 }, (_, i) => item(null, 0.2 + i / 100)),
];
const share = { answeredShare: 0, offeredShare: 0.5 };

describe("choosing limits", () => {
  it("answers the covered and none of the others when they can be told apart", () => {
    const found = count(clear, choose(clear, share, rules.leads, 3), 3);
    assert.deepEqual([found.direct, found.wrong, found.trapsAnswered], [10, 0, 0]);
    assert.equal(found.trapsOffered, 5);
    assert.equal(found.trapsUnknown, 5);
  });

  it("never answers more uncovered questions than allowed", () => {
    const mixed = [...clear, item(null, 0.9), item(null, 0.8)];
    for (const answeredShare of [0, 0.1, 0.2]) {
      const found = count(mixed, choose(mixed, { ...share, answeredShare }, rules.leads, 3), 3);
      assert.ok(found.trapsAnswered <= Math.floor(answeredShare * 12), String(answeredShare));
    }
  });

  it("answers nothing directly when every limit would answer too many", () => {
    const hopeless = [item("a", 0.3), item(null, 0.9, 0)];
    assert.equal(count(hopeless, choose(hopeless, share, rules.leads, 3), 3).trapsAnswered, 0);
  });

  it("counts every question once when limits come from the others", () => {
    const found = crossCount(clear, share, rules.leads, 3, 5);
    assert.equal(Object.values(found).reduce((sum, value) => sum + value, 0), 20);
  });
});
