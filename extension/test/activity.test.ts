import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyOutput, activityMessages } from "../src/activity";

test("classifies coarse activity without copying original content", () => {
  assert.deepEqual(classifyOutput("Building module\nSigning app\nInstalling package on iPhone\nerror: failed"), ["build", "signing", "installing", "device", "error"]);
});
test("omits credential-related lines and unknown output", () => {
  assert.deepEqual(classifyOutput("password=placeholder-value\nApple ID placeholder\nsigning token placeholder\nrandom output"), []);
});
test("fixed activity messages never reproduce raw project data", () => {
  const raw = "Building /home/DEMO/EXAMPLE_PROJECT";
  const output = classifyOutput(raw).map(key => activityMessages[key]).join("\n");
  assert.equal(output, activityMessages.build);
  assert.ok(!output.includes("EXAMPLE_PROJECT"));
});
