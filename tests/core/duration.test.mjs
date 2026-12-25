import test from "node:test";
import assert from "node:assert/strict";
import { durationToDecimal, decimalToDuration } from "../../lib/duration.ts";

test("monthly log durations convert to decimal hours without dropping seconds", () => {
  assert.equal(durationToDecimal(["2", "30", "0"]), "2.5");
  assert.equal(Number(durationToDecimal(["1", "2", "3"])), 1 + 2 / 60 + 3 / 3600);
  assert.equal(Number(durationToDecimal(["", "", "1"])), 1 / 3600);
  assert.equal(durationToDecimal(["", "", ""]), "0");
  assert.equal(durationToDecimal(["1200", "59", "59"]), String(1200 + 59 / 60 + 59 / 3600));
});

test("invalid duration values cannot become savable hours", () => {
  for (const parts of [["-1", "0", "0"], ["1.5", "0", "0"], ["0", "60", "0"], ["0", "0", "60"], ["0", "-1", "0"], ["Infinity", "0", "0"]]) {
    assert.equal(durationToDecimal(parts), "");
  }
});

test("switching to duration initializes whole seconds and carries rounding", () => {
  assert.deepEqual(decimalToDuration("2.5"), ["2", "30", "0"]);
  assert.deepEqual(decimalToDuration("1.9999999"), ["2", "0", "0"]);
  assert.deepEqual(decimalToDuration(""), ["0", "0", "0"]);
  assert.deepEqual(decimalToDuration(String(3723 / 3600)), ["1", "2", "3"]);
});
