# Neru Henkan

Naninovel の `.nani` ファイルや、スプレッドシートからコピーした文章をブラウザ内で加工するWebアプリです。文章を外部へ送信せず、プリセットもブラウザ内の `localStorage` に保存します。

## ローカルで起動

Node.js 22.13 以上を用意し、以下を実行します。

```bash
npm install
npm run dev
```

## ビルド

```bash
npm run build
```

生成された `dist` フォルダーが公開用ファイルです。Vite の `base` を相対パスに設定しているため、GitHub Pages のプロジェクトページでも動作します。

## GitHub Pages で公開

1. GitHub にリポジトリを作成し、このプロジェクトを push します。
2. GitHub Actions などで `npm ci` と `npm run build` を実行します。
3. 生成された `dist` フォルダーを GitHub Pages の公開対象にします。

すべて静的なHTML・CSS・JavaScriptとして出力され、サーバー機能は使用しません。
