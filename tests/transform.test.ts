import test from "node:test";
import assert from "node:assert/strict";
import { transformText, type Rule } from "../src/transform.ts";

const rule = (patch: Partial<Rule>): Rule => ({
  id: "test",
  type: "replace",
  enabled: true,
  search: "",
  replacement: "",
  before: 0,
  after: 0,
  useRegex: false,
  caseSensitive: true,
  ...patch,
});

test("有効なルールを上から順番に実行する", () => {
  const result = transformText("Alice: hello", [
    rule({ search: "Alice", replacement: "Mio" }),
    rule({ type: "removeText", search: ": " }),
  ]);
  assert.equal(result.text, "Miohello");
  assert.equal(result.appliedRules, 2);
  assert.equal(result.changedItems, 2);
});

test("該当行を含めて指定した前後の行を削除する", () => {
  const input = "残す1\n前の行\n@background forest\n後ろの行\n残す2";
  const result = transformText(input, [
    rule({ type: "removeLines", search: "@background", before: 1, after: 1 }),
  ]);
  assert.equal(result.text, "残す1\n残す2");
  assert.equal(result.changedItems, 3);
});

test("無効なルールは実行しない", () => {
  const result = transformText("abc", [rule({ enabled: false, search: "a", replacement: "x" })]);
  assert.equal(result.text, "abc");
  assert.equal(result.appliedRules, 0);
});

test("正規表現のキャプチャと大文字小文字を扱える", () => {
  const result = transformText("NAME: Yui", [
    rule({ search: "name: (.+)", replacement: "[$1]", useRegex: true, caseSensitive: false }),
  ]);
  assert.equal(result.text, "[Yui]");
});
