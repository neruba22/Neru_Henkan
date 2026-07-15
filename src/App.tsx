import { useEffect, useMemo, useRef, useState } from "react";
import { newRule, transformText, validateRule, type Rule, type RuleType } from "./transform";

type Preset = { id: string; name: string; rules: Rule[]; updatedAt: number };

const STORAGE_KEY = "neru-henkan-presets-v1";
const EMPTY_PRESET: Preset = { id: "starter", name: "新しいプリセット", rules: [], updatedAt: 0 };
const LABELS: Record<RuleType, { title: string; short: string; description: string }> = {
  replace: { title: "文字列を置き換える", short: "検索・置換", description: "見つけた文字を、別の文字へ置き換えます" },
  removeText: { title: "文字列だけを削除する", short: "文字列削除", description: "見つけた文字だけを削除し、行は残します" },
  removeLines: { title: "該当する行を削除する", short: "行削除", description: "文字を含む行と、指定した前後の行を削除します" },
};

const cloneRules = (rules: Rule[]) => rules.map((rule) => ({ ...rule }));
const formatCount = (text: string) => `${text.length.toLocaleString("ja-JP")}文字・${text ? text.split(/\r?\n/).length.toLocaleString("ja-JP") : 0}行`;

export default function App() {
  const [presets, setPresets] = useState<Preset[]>([]);
  const [currentId, setCurrentId] = useState("starter");
  const [presetName, setPresetName] = useState(EMPTY_PRESET.name);
  const [rules, setRules] = useState<Rule[]>([]);
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState("");
  const [resultMeta, setResultMeta] = useState<{ rules: number; changes: number } | null>(null);
  const [downloadType, setDownloadType] = useState<"nani" | "txt" | "md">("txt");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(saved)) setPresets(saved);
    } catch { setPresets([]); }
  }, []);

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2200);
  };

  const changeRules = (next: Rule[]) => { setRules(next); setDirty(true); };
  const updateRule = (id: string, patch: Partial<Rule>) => changeRules(rules.map((rule) => rule.id === id ? { ...rule, ...patch } : rule));

  const selectPreset = (id: string) => {
    if (id === "starter") {
      setCurrentId(id); setPresetName(EMPTY_PRESET.name); setRules([]); setDirty(false); return;
    }
    const selected = presets.find((preset) => preset.id === id);
    if (!selected) return;
    setCurrentId(id); setPresetName(selected.name); setRules(cloneRules(selected.rules)); setDirty(false);
  };

  const persist = (next: Preset[]) => { setPresets(next); localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); };

  const savePreset = () => {
    const name = presetName.trim() || "名称未設定のプリセット";
    if (currentId === "starter") {
      const created = { id: crypto.randomUUID(), name, rules: cloneRules(rules), updatedAt: Date.now() };
      persist([...presets, created]); setCurrentId(created.id);
    } else {
      persist(presets.map((preset) => preset.id === currentId ? { ...preset, name, rules: cloneRules(rules), updatedAt: Date.now() } : preset));
    }
    setPresetName(name); setDirty(false); flash("プリセットを保存しました");
  };

  const duplicatePreset = () => {
    const created = { id: crypto.randomUUID(), name: `${presetName} のコピー`, rules: cloneRules(rules), updatedAt: Date.now() };
    persist([...presets, created]); setCurrentId(created.id); setPresetName(created.name); setDirty(false); flash("プリセットを複製しました");
  };

  const deletePreset = () => {
    if (currentId === "starter") return;
    const next = presets.filter((preset) => preset.id !== currentId);
    persist(next); selectPreset("starter"); flash("プリセットを削除しました");
  };

  const runTransform = () => {
    const result = transformText(input, rules);
    setOutput(result.text); setResultMeta({ rules: result.appliedRules, changes: result.changedItems }); flash("変換が完了しました");
  };

  const moveRule = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= rules.length) return;
    const next = [...rules]; [next[index], next[target]] = [next[target], next[index]]; changeRules(next);
  };

  const loadFile = async (file?: File) => {
    if (!file) return;
    setInput(await file.text());
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (extension === "txt" || extension === "nani" || extension === "md") setDownloadType(extension);
    flash(`${file.name} を読み込みました`);
  };

  const download = () => {
    const blob = new Blob([output], { type: "text/plain;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob); link.download = `converted.${downloadType}`; link.click(); URL.revokeObjectURL(link.href);
  };

  const enabledCount = useMemo(() => rules.filter((rule) => rule.enabled).length, [rules]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Neru Henkan ホーム">
          <span className="brand-mark" aria-hidden="true"><img src={`${import.meta.env.BASE_URL}icon.jpg`} alt="" /></span>
          <span><strong>Neru Henkan</strong><small>文章変換ツール</small></span>
        </a>
        <div className="privacy-note"><span aria-hidden="true">●</span> 文章は外部に送信されません</div>
      </header>

      <main id="top">
        <section className="intro">
          <div>
            <p className="eyebrow">LOCAL TEXT PROCESSOR</p>
            <h1>文章を、いつもの形に。</h1>
            <p>メモや台本、一覧表などの文章を、保存した手順でまとめて整えます。</p>
          </div>
          <ol className="flow" aria-label="作業の流れ">
            <li className="active"><b>1</b><span>入力<small>文章を用意</small></span></li>
            <li><b>2</b><span>ルール<small>処理を設定</small></span></li>
            <li><b>3</b><span>変換<small>上から実行</small></span></li>
            <li><b>4</b><span>出力<small>コピー・保存</small></span></li>
          </ol>
        </section>

        <section className="workspace" aria-label="文章変換ワークスペース">
          <article className="panel input-panel">
            <div className="panel-heading">
              <div><span className="step">01</span><h2>入力</h2></div>
              <button className="text-button" onClick={() => fileInput.current?.click()}>ファイルを開く</button>
              <input ref={fileInput} type="file" accept=".nani,.txt,.md,text/plain,text/markdown" hidden onChange={(event) => loadFile(event.target.files?.[0])} />
            </div>
            <div className="editor-wrap">
              <textarea value={input} onChange={(event) => setInput(event.target.value)} placeholder={'ここに文章を貼り付けてください\n\n.txt / .md / .nani ファイルも読み込めます'} spellCheck={false} aria-label="変換前の文章" />
              <div className="editor-footer"><span>{formatCount(input)}</span>{input && <button onClick={() => setInput("")}>入力をクリア</button>}</div>
            </div>
          </article>

          <article className="panel rules-panel">
            <div className="panel-heading rules-heading">
              <div><span className="step">02</span><h2>変換ルール</h2></div>
              <span className="rule-count">{enabledCount}/{rules.length} 有効</span>
            </div>

            <div className="preset-box">
              <label>使用中のプリセット</label>
              <div className="preset-select-row">
                <select value={currentId} onChange={(event) => selectPreset(event.target.value)} aria-label="プリセットを選択">
                  <option value="starter">新しいプリセット</option>
                  {presets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
                </select>
                {dirty && <span className="dirty-dot">未保存</span>}
              </div>
              <details className="preset-details">
                <summary>プリセットの管理</summary>
                <div className="preset-manage">
                  <input value={presetName} onChange={(event) => { setPresetName(event.target.value); setDirty(true); }} aria-label="プリセット名" />
                  <button className="primary-small" onClick={savePreset}>保存</button>
                  <button onClick={duplicatePreset}>複製</button>
                  <button onClick={deletePreset} disabled={currentId === "starter"}>削除</button>
                </div>
              </details>
            </div>

            <div className="rule-stack">
              {rules.length === 0 && (
                <div className="empty-rules"><span>＋</span><strong>変換ルールはまだありません</strong><p>下のボタンから処理を追加してください。</p></div>
              )}
              {rules.map((rule, index) => (
                <div className={`rule-card ${rule.enabled ? "" : "disabled"}`} key={rule.id}>
                  <div className="rule-card-head">
                    <span className="rule-number">{String(index + 1).padStart(2, "0")}</span>
                    <div className="rule-title"><strong>{LABELS[rule.type].title}</strong><small>{LABELS[rule.type].description}</small></div>
                    <label className="switch"><input type="checkbox" checked={rule.enabled} onChange={(event) => updateRule(rule.id, { enabled: event.target.checked })} /><span /><em>{rule.enabled ? "有効" : "無効"}</em></label>
                  </div>
                  <div className="rule-fields">
                    <label><span>{rule.type === "removeLines" ? "この文字を含む行" : "検索する文字列"}</span><input value={rule.search} onChange={(event) => updateRule(rule.id, { search: event.target.value })} placeholder={rule.type === "removeLines" ? "例：@background" : "検索する文字"} /></label>
                    {rule.type === "replace" && <label><span>置き換え後の文字列</span><input value={rule.replacement} onChange={(event) => updateRule(rule.id, { replacement: event.target.value })} placeholder="置き換える文字" /></label>}
                    {rule.type === "removeLines" && <div className="range-fields"><label><span>前の行も削除</span><input type="number" min="0" value={rule.before} onChange={(event) => updateRule(rule.id, { before: Math.max(0, Number(event.target.value)) })} /></label><label><span>後ろの行も削除</span><input type="number" min="0" value={rule.after} onChange={(event) => updateRule(rule.id, { after: Math.max(0, Number(event.target.value)) })} /></label></div>}
                  </div>
                  {validateRule(rule) && <p className="field-error">{validateRule(rule)}</p>}
                  <details className="advanced">
                    <summary>上級者向け設定</summary>
                    <div><label><input type="checkbox" checked={rule.useRegex} onChange={(event) => updateRule(rule.id, { useRegex: event.target.checked })} /> 正規表現を使う</label><label><input type="checkbox" checked={rule.caseSensitive} onChange={(event) => updateRule(rule.id, { caseSensitive: event.target.checked })} /> 大文字・小文字を区別する</label></div>
                  </details>
                  <div className="rule-actions"><button onClick={() => moveRule(index, -1)} disabled={index === 0} aria-label="上へ移動">↑ 上へ</button><button onClick={() => moveRule(index, 1)} disabled={index === rules.length - 1} aria-label="下へ移動">↓ 下へ</button><button className="remove-rule" onClick={() => changeRules(rules.filter((item) => item.id !== rule.id))}>ルールを削除</button></div>
                </div>
              ))}
            </div>

            <div className="add-rules"><span>ルールを追加</span>{(["replace", "removeText", "removeLines"] as RuleType[]).map((type) => <button key={type} onClick={() => changeRules([...rules, newRule(type)])}>＋ {LABELS[type].short}</button>)}</div>
            <p className="order-note">ルールは上から順番に実行されます</p>
          </article>

          <div className="transform-bar">
            <button className="transform-button" onClick={runTransform} disabled={!input}><span>変換を実行</span><b aria-hidden="true">→</b></button>
          </div>

          <article className="panel output-panel">
            <div className="panel-heading">
              <div><span className="step">03</span><h2>出力</h2></div>
              {resultMeta && <span className="result-summary">{resultMeta.rules}ルール・{resultMeta.changes}箇所を処理</span>}
            </div>
            <div className="editor-wrap output-wrap">
              <textarea value={output} onChange={(event) => setOutput(event.target.value)} placeholder="変換結果がここに表示されます" spellCheck={false} aria-label="変換後の文章" />
              <div className="editor-footer"><span>{formatCount(output)}</span></div>
            </div>
            <div className="output-actions">
              <button className="copy-button" disabled={!output} onClick={async () => { await navigator.clipboard.writeText(output); flash("変換結果をコピーしました"); }}>結果をコピー</button>
              <div className="download-group"><select value={downloadType} onChange={(event) => setDownloadType(event.target.value as "nani" | "txt" | "md")} aria-label="保存する形式"><option value="txt">.txt</option><option value="md">.md</option><option value="nani">.nani</option></select><button disabled={!output} onClick={download}>ファイルに保存</button></div>
            </div>
          </article>
        </section>

        <section className="local-info"><span aria-hidden="true">✓</span><div><strong>すべての処理は、このブラウザの中だけで完結します</strong><p>入力した文章やプリセットを外部サーバーへ送信することはありません。プリセットはこのブラウザ内に保存されます。</p></div></section>
      </main>
      <footer><span>Neru Henkan</span><small>Local-only text processing</small></footer>
      <div className={`toast ${notice ? "show" : ""}`} role="status">{notice}</div>
    </div>
  );
}
