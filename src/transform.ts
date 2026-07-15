export type RuleType = "replace" | "removeText" | "removeLines";

export type Rule = {
  id: string;
  type: RuleType;
  enabled: boolean;
  search: string;
  replacement: string;
  before: number;
  after: number;
  useRegex: boolean;
  caseSensitive: boolean;
};

export type TransformResult = {
  text: string;
  appliedRules: number;
  changedItems: number;
};

export const newRule = (type: RuleType): Rule => ({
  id: crypto.randomUUID(),
  type,
  enabled: true,
  search: type === "removeLines" ? "@background" : "",
  replacement: "",
  before: 0,
  after: 0,
  useRegex: false,
  caseSensitive: true,
});

const escaped = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function makePattern(rule: Rule, global = true): RegExp | null {
  if (!rule.search) return null;
  try {
    return new RegExp(rule.useRegex ? rule.search : escaped(rule.search), `${global ? "g" : ""}${rule.caseSensitive ? "" : "i"}`);
  } catch {
    return null;
  }
}

export function validateRule(rule: Rule): string | null {
  if (!rule.search) return "検索する文字列を入力してください";
  if (rule.useRegex) {
    try { new RegExp(rule.search); } catch { return "正規表現が正しくありません"; }
  }
  return null;
}

export function transformText(input: string, rules: Rule[]): TransformResult {
  let text = input;
  let appliedRules = 0;
  let changedItems = 0;

  for (const rule of rules) {
    if (!rule.enabled || validateRule(rule)) continue;
    const pattern = makePattern(rule);
    if (!pattern) continue;
    appliedRules += 1;

    if (rule.type === "replace" || rule.type === "removeText") {
      const matches = text.match(pattern)?.length ?? 0;
      if (rule.type === "removeText") {
        text = text.replace(pattern, "");
      } else if (rule.useRegex) {
        text = text.replace(pattern, rule.replacement);
      } else {
        text = text.replace(pattern, () => rule.replacement);
      }
      changedItems += matches;
      continue;
    }

    const newline = text.includes("\r\n") ? "\r\n" : "\n";
    const lines = text.split(/\r?\n/);
    const remove = new Set<number>();
    lines.forEach((line, index) => {
      const linePattern = makePattern(rule, false);
      if (linePattern?.test(line)) {
        const start = Math.max(0, index - Math.max(0, rule.before));
        const end = Math.min(lines.length - 1, index + Math.max(0, rule.after));
        for (let i = start; i <= end; i += 1) remove.add(i);
      }
    });
    changedItems += remove.size;
    text = lines.filter((_, index) => !remove.has(index)).join(newline);
  }

  return { text, appliedRules, changedItems };
}
