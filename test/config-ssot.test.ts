import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import {
  EDITABLE_CONFIG_FIELDS,
  PROMPT_LIMIT,
  THINKING_LEVELS,
  clampThinking,
  isSelectableModel,
  parseModel,
  supportedThinking,
} from "../src/config.ts";

const SRC_DIR = new URL("../src/", import.meta.url);

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

test("SSOT: model eligibility ('pi-virtual' and 'group/') is defined only in src/config.ts", () => {
  const files = readdirSync(SRC_DIR).filter(name => name.endsWith(".ts") && name !== "config.ts");
  const violations: string[] = [];
  for (const name of files) {
    const code = stripComments(readFileSync(new URL(name, SRC_DIR), "utf8"));
    if (code.includes('"pi-virtual"') || code.includes("'pi-virtual'")) {
      violations.push(`src/${name}: duplicates "pi-virtual" check; import and call isSelectableModel() from ./config.ts`);
    }
    if (/startsWith\(\s*["']group\//.test(code)) {
      violations.push(`src/${name}: duplicates "group/" check; import and call isSelectableModel() from ./config.ts`);
    }
  }
  assert.deepEqual(violations, []);
});

test("SSOT: settings backend and frontend read THINKING_LEVELS, EDITABLE_CONFIG_FIELDS, and PROMPT_LIMIT from config", () => {
  const settingsTs = stripComments(readFileSync(new URL("settings.ts", SRC_DIR), "utf8"));
  const settingsJs = stripComments(readFileSync(new URL("settings.js", SRC_DIR), "utf8"));
  const settingsI18n = readFileSync(new URL("settings-i18n.js", SRC_DIR), "utf8");
  const violations: string[] = [];

  if (/\b4000\b/.test(settingsTs)) {
    violations.push("src/settings.ts: hardcodes 4000; interpolate PROMPT_LIMIT from ./config.ts");
  }
  if (/\["enabled",\s*"model",\s*"thinking",\s*"prompt",\s*"language"/.test(settingsTs)) {
    violations.push("src/settings.ts: hardcodes editable config keys; use EDITABLE_CONFIG_FIELDS from ./config.ts");
  }
  if (!settingsTs.includes("fields: EDITABLE_CONFIG_FIELDS")) {
    violations.push("src/settings.ts: snapshot must expose fields: EDITABLE_CONFIG_FIELDS from ./config.ts");
  }
  if (!settingsTs.includes("thinkingLevels: THINKING_LEVELS")) {
    violations.push("src/settings.ts: snapshot must expose thinkingLevels: THINKING_LEVELS from ./config.ts");
  }
  if (/const\s+LEVELS\s*=\s*\[/.test(settingsJs)) {
    violations.push("src/settings.js: duplicates THINKING_LEVELS; read data.thinkingLevels from /settings snapshot");
  }
  if (/const\s+fields\s*=\s*\[/.test(settingsJs)) {
    violations.push("src/settings.js: duplicates EDITABLE_CONFIG_FIELDS; read data.fields from /settings snapshot");
  }
  if (/\b4000\b/.test(settingsJs)) {
    violations.push("src/settings.js: hardcodes 4000; interpolate data.promptLimit from /settings snapshot");
  }
  if (!settingsI18n.includes(`不超过 ${PROMPT_LIMIT} 字`)) {
    violations.push(`src/settings-i18n.js: prompt limit translation does not match PROMPT_LIMIT (${PROMPT_LIMIT}) in src/config.ts`);
  }

  assert.deepEqual(violations, []);
});

test("isSelectableModel and parseModel agree on concrete, virtual, and route-group models", () => {
  assert.equal(isSelectableModel({ id: "codex/gpt-6-luna", api: "openai-responses" }), true);
  assert.equal(isSelectableModel({ id: "group/smart", api: "openai-responses" }), false);
  assert.equal(isSelectableModel({ id: "auto", api: "pi-virtual" }), false);

  assert.deepEqual(parseModel("magpie-groups/codex/gpt-6-luna"), {
    provider: "magpie-groups",
    id: "codex/gpt-6-luna",
  });
  assert.throws(() => parseModel("magpie/group/smart"));
  assert.throws(() => parseModel("no-separator"));
  assert.throws(() => parseModel("provider/with space"));
});

test("EDITABLE_CONFIG_FIELDS, supportedThinking, and clampThinking follow config definitions", () => {
  assert.deepEqual(EDITABLE_CONFIG_FIELDS, ["enabled", "model", "thinking", "prompt", "language"]);
  assert.deepEqual(supportedThinking({ reasoning: false }), ["off"]);
  assert.deepEqual(supportedThinking({ reasoning: true }), ["off", "minimal", "low", "medium", "high"]);
  assert.deepEqual(
    supportedThinking({ reasoning: true, thinkingLevelMap: { minimal: null, xhigh: "extra_high" } }),
    ["off", "low", "medium", "high", "xhigh"],
  );
  assert.equal(clampThinking(["off", "low", "high"], "medium"), "high");
  assert.equal(clampThinking(["off", "low", "medium"], "xhigh"), "medium");
  assert.equal(clampThinking([...THINKING_LEVELS], "max"), "max");
});
