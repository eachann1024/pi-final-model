import test from "node:test";
import assert from "node:assert/strict";
import {
  RELEASE_HISTORY,
  formatGitHubReleaseNotes,
  renderUpdateBanner,
  resolveUpdateDays,
} from "../src/update-banner.ts";

const plainTheme = {
  fg: (_token: string, text: string) => text,
  bold: (text: string) => text,
} as Parameters<typeof renderUpdateBanner>[0];

test("resolveUpdateDays returns empty when no curated entry exists after previousVersion (v0.2.8 / v0.2.9 regression)", () => {
  assert.deepEqual(resolveUpdateDays("0.2.8", "0.2.7", "zh-CN"), []);
  assert.deepEqual(resolveUpdateDays("0.2.9", "0.2.8", "zh-CN"), []);
  assert.deepEqual(resolveUpdateDays("0.2.9", "0.2.7", "en"), []);
});

test("resolveUpdateDays returns unseen curated entries when upgrading across documented versions", () => {
  const days = resolveUpdateDays("0.2.9", "0.2.6", "en");
  assert.equal(days.length, 1);
  assert.equal(days[0]?.versionLabel, "v0.2.7");

  const multi = resolveUpdateDays("0.2.7", "0.2.4", "zh-CN");
  assert.deepEqual(
    multi.map(d => d.versionLabel),
    ["v0.2.7", "v0.2.6", "v0.2.5"],
  );
});

test("resolveUpdateDays without previousVersion caps to currentVersion and never leaks future entries", () => {
  const at025 = resolveUpdateDays("0.2.5", undefined, "zh-CN");
  assert.equal(at025.length, 1);
  assert.equal(at025[0]?.versionLabel, "v0.2.4 – v0.2.5");

  assert.deepEqual(resolveUpdateDays("0.2.0", undefined, "zh-CN"), []);
  assert.deepEqual(resolveUpdateDays("invalid", undefined, "zh-CN"), []);
});

test("formatGitHubReleaseNotes returns empty for auto-bumped versions absent from RELEASE_HISTORY", () => {
  assert.equal(formatGitHubReleaseNotes("0.2.8"), "");
  assert.equal(formatGitHubReleaseNotes("0.2.9"), "");
  assert.equal(formatGitHubReleaseNotes("0.2.9", "0.2.7"), "");

  const notes027 = formatGitHubReleaseNotes("0.2.7");
  assert.match(notes027, /^## 简体中文/m);
  assert.match(notes027, /^## English/m);
  assert.match(notes027, /v0\.2\.7/);
});

test("renderUpdateBanner renders nothing when no unseen notes exist", () => {
  assert.deepEqual(
    renderUpdateBanner(plainTheme, 80, { version: "0.2.9", previousVersion: "0.2.8", collapsed: false }),
    { rows: [], headerRows: 0 },
  );
  assert.deepEqual(
    renderUpdateBanner(plainTheme, 80, { version: "0.2.9", previousVersion: "0.2.8", collapsed: true }),
    { rows: [], headerRows: 0 },
  );

  const rendered = renderUpdateBanner(plainTheme, 80, { version: "0.2.9", previousVersion: "0.2.6", language: "en" });
  assert.ok(rendered.rows.length > 0);
  assert.equal(rendered.headerRows, 3);
  assert.ok(rendered.rows.some(row => row.includes("v0.2.7")));
});

test("RELEASE_HISTORY entries have unique valid versions, ISO dates, and bilingual highlights", () => {
  const seen = new Set<string>();
  for (const entry of RELEASE_HISTORY) {
    assert.match(entry.version, /^\d+\.\d+\.\d+$/);
    assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(!seen.has(entry.version), `duplicate RELEASE_HISTORY version: ${entry.version}`);
    seen.add(entry.version);
    assert.ok(entry.notes["zh-CN"].highlights.trim().length > 0);
    assert.ok(entry.notes.en.highlights.trim().length > 0);
  }
});
