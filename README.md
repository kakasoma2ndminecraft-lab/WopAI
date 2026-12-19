# Buddy — ローカルAIチャットアプリ

スクリーンショットの「Buddy」UIを再現した、ローカルPCで動くチャットアプリです。
Mistral API（あなたの利用枠）と、NVIDIA NIMなどのOpenAI互換APIの両方に対応しています。

## 起動方法

1. Node.js 18以上を用意する
2. このリポジトリをクローンする
3. `node server.js` を実行する（デフォルトポート3000。`PORT=8080 node server.js` で変更可）
4. ブラウザで http://localhost:3000 を開く

依存パッケージは不要です（Node.js標準機能のみ）。サーバーは `127.0.0.1` にのみバインドします。

## 使い方

1. 左下の「設定」を開き、APIキー・ベースURL・デフォルトモデルを入力して保存する
   - Mistral API: ベースURLはデフォルトの `https://api.mistral.ai/v1` のまま、モデル例 `mistral-small-latest`
   - NVIDIA NIMなどOpenAI互換API: ベースURLに各サービスのエンドポイント（例: `https://integrate.api.nvidia.com/v1`）を設定
2. APIキーはブラウザのlocalStorageにのみ保存されます
3. 「Buddyに仕事を任せる...」にプロンプトを入力するか、suggestionチップをクリックします
4. Work / Codeタブでモードを切り替え、左のドロップダウンでモデル、右のドロップダウンで応答の創造性（Low/Mid/High）を変更できます

## 構成

- `server.js`: ゼロ依存HTTPサーバー。静的ファイル配信と `/api/chat` プロキシ（Mistral / OpenAI互換）を担当
- `public/`: HTML/CSS/JSフロントエンド。チャット履歴・設定はlocalStorageに保存
