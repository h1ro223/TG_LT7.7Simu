# CLAUDE.md — Hyper喰種Rush 右打ちシミュレーター（TG_LT7.7Simu）

パチンコ機種「e 東京喰種 超デカ超一撃ver」の HYPER喰種RUSH（右打ち）を再現する、ブラウザゲーム。
「右打ちだけで、RUSH 中の 1/7.7 を何回当てられるか」を遊ぶ。作るのは「リゼ襲来モード」だけ。
作者：ヒロ（h1ro223）。公開先：https://github.com/h1ro223/TG_LT7.7Simu（ブランチ main、GitHub Pages：https://h1ro223.github.io/TG_LT7.7Simu/）。

---

## まず守ること（ユーザーの決まりごと）

- **返信はすべて日本語**。基本はフレンドリーに。「〜についてまとめてください」と言われた時だけ丁寧に。
- **HTML / CSS / JS だけ**。外部ライブラリは使わない（使う時は先に一言伝える）。
- **ファイル名は固定**：`index.html` / `style.css` / `script.js`。html 内の読み込みは `./style.css` `./script.js`。
- コードを直した時は、**何行目あたりを追加・編集・削除したか**を伝える。更新でコード量が前より短くならないよう注意する（頼まれていない削除をしない）。コードを出す時は「省略」「同じ」を使わず完全な形で。
- **頼んでいない既存の機能・デザインは、勝手に削除・変更しない**。変えたい時は先に確認する。
- iPhone（Safari）と PC の両方に対応する。長押し・ダブルタップでコピーや拡大が出ない対策、viewport とセーフエリア（ノッチ）対応、**音は最初のタップ後に再生開始**する作りを守る。
- フッターの `made by hiro/ヒロ` と https://github.com/h1ro223 へのリンク、「非公式ファンメイド」の注記は消さない。
- 原作の画像・音は**ユーザーが用意した素材だけ**を使う。Claude が原作キャラを自分で描かない。素材が無い時は文字や図形で代用する。
- **モデル・エフォートの扱い**：ユーザーのメッセージにモデル名とエフォートが無い時は「Sonnet 5.5（中）」扱い。返信の冒頭で「これは○○（エフォート○）がおすすめ！」と一言（理由は1行）。おすすめが今より上の時は、**コードを書かずに止まって**、ユーザーが「高にした」「Opusにした」と言うまで待つ。
  - Sonnet 中＝企画・相談・指示出し・バグ報告の整理 / Sonnet 高＝小さい修正・原因調査 / Opus 高＝大きい改修（新システム・複数機能） / Opus 超高＝高で失敗した時だけ
- Opus は無駄な処理をしない。重要なテストは自分でやり、重要度が低いものは文章で報告する。
- 会話が長くなったら「そろそろ新しいチャットに引き継いで作業する事をおすすめします！」と伝える。「引き継ぎ開始」と言われたら、このファイルのような handover を作る。
- 作業が終わったら、PR 作成〜main へのマージまで自動でやる（ユーザーが依頼済み）。PR 本文の末尾にはセッション用の署名行を付ける。

## ファイル構成

リポジトリのルートに `index.html` `style.css` `script.js`、素材はフォルダ分け。

| フォルダ | 中身 |
|---|---|
| `Title/` | `TG_Logo.png`（東京喰種ロゴ。「TVアニメーション」の文字は切り取り済み・404×150） |
| `Start/` | `Start.png`、`Start.mp3`（1回目のスタート画面のみ）、`Keep.mp3`（2回目以降のスタート画面） |
| `Rush/` | `Rush.png`、`Stock.png`、`UnravelRemix.mp3`（RUSH BGM） |
| `Rize/` | `Rize.mp3`、`Rize_face.png`、`Rize_line.png`、`Eye.png` |
| `Bonus/` | `3000.png`、`3000.mp3` |
| `CountVoice/` | `4.mp3` `3.mp3` `2.mp3` `1.mp3` `LAST.mp3` |
| `Result/` | `Result.png`、`Result.mp3` |
| `Number/` | `1.png`〜`8.png`（数字図柄。300×400 透過PNG。表示は 150×200） |

- 画像は `png / PNG / jpg / jpeg / webp` のどれでも読める。フォルダ名は**大文字小文字を区別**（GitHub Pages）。
- 液晶の画像は 1120×840（表示は 560×420 の 2 倍）。
- 音は Web Audio API で `fetch` して読む。**`file://` で直接開くと読めず `<audio>` に切り替わる**ので、確認は `python3 -m http.server` か GitHub Pages で。
- 規模（v0.17）：`index.html` 48行 / `style.css` 331行 / `script.js` 2612行。

## ゲームの流れ

1. タイトル（ロゴ・HYPER GHOUL RUSH・START・最高記録・ルール）→ START（ここで音の許可を取る）
2. イントロ：`Start.png` ＋ **1回目は `Start.mp3`、2回目以降は `Keep.mp3`**。**終わる 0.5 秒前に `UnravelRemix.mp3` を先に鳴らし始める**。画面は音の終了時に `Rush.png` へ。
3. RUSH：`Rush.png` ＋ `UnravelRemix.mp3`（ループ）。発射ボタンが押せる。
4. 球がヘソに入賞（`onHeso()`）。Stock 表示中（`rush.busy`）と、**Stock が消えて 0.5 秒（`STOCK_COOL`）の間は入賞しても何も起きない**（残りも減らない）。
   - **外れ**：残り −1。`4/3/2/1.mp3`、0 で `LAST.mp3`。大きい数字 → 数字図柄 3 つが落ちる（左右は違う数字）→ Stock → 粒子で消える。残り 0 の外れは Stock が消えて 1.5 秒後に Result。
   - **当たり（1/7.7）**：UnravelRemix 停止 → `Rize.mp3` ＋ 閃光 → 暗転 → 目 → リゼの顔（虹色のキラキラ＋下から上に上がる虹色の泡）→ `3000.png` ＋ `3000.mp3`（TOTAL +3000、当たり +1）→ スタート画面（2回目以降は Keep.mp3）→ RUSH（残り 5）。
   - リゼ襲来中に画面を 2 回タップすると 3000 へスキップ。
5. Result：`Result.png` ＋ `Result.mp3`。BONUS ×（当たり回数）、（合計）pt。「もう一度」でタイトルへ。リザルトに入った時に最高記録を更新。
- 右上の 🔊 ボタンで音の ON/OFF（BGM・効果音まとめて。`localStorage` に保存）。マナーモード中は鳴らない（`ambient`）。

## script.js の主要な定数・仕組み

- 論理サイズ 750×1334、盤面 750×1000。`LCD = {x:95, y:330, w:560, h:420}`。
- 定数（159〜167行目あたり）：`RUSH_PROB = 1/7.7`、`ST_SPINS = 5`、`PAYOUT = 3000`、`RESULT_DELAY = 1.5`、`INTRO_EARLY = 0.5`、`STOCK_COOL = 0.5`、`FACE_PUNCH = 0`（顔の脈打ち。0で無し）、`FACE_FRAME_RATE = 1.5`（顔のコマ数の倍率）、`RIZE_SPARKLES = true`、`RIZE_BUBBLES = true`、`BUBBLE_RATE = 18` / `BUBBLE_MAX = 60` / `BUBBLE_LIFE = [1.0, 1.8]`、`REC_KEY = 'tg77_record'`。
- 数字図柄 `REEL`（150×200）、Stock `STOCK = {x:281, bottom:401, w:74, h:100}`、TOTAL の金数字 `OVL.total.size = 66`。
- リゼ演出：実機動画のコマから起こした `EYE_KEYS` / `FACE_KEYS`。`buildFaceFrames()` が `FACE_KEYS` の間にコマを足して `FACE_FRAMES`（54コマ）を作る。`rizeOrig(t)` が経過秒を動画の秒に変換。
- `LINE_ADJ = {a: 0.965, b: -5}`：Rize_line.png が Rize_face.png より縦に最大約16px（液晶px）下にずれて伸びていたのを、縦方向だけ `y×a+b` で補正。
- 虹色のキラキラ：`spawnFxSparks` / `drawStar(..., colored)`（星の形そのものに色を付ける）。泡：`spawnFxBubbles` / `drawFxBubbles`。
- 音：`Snd` クラス（Web Audio、`masterGain` で音量 ON/OFF、`soundOn`）。`unlockAudioCtx()` をタップのたびに呼ぶ。`visibilitychange` / `pageshow` で復活。
- セーブ：`localStorage` の `tg77_sound`（音 ON/OFF）、`tg77_record`（`{total, bonus}`＝最高出玉・連チャン最高）。壊れていても 0 で起動する。
- 軽量化：`tintCache` / `getSprite()` / `drawBoardUnder`・`drawBoardOver` など。**見た目を変えずに軽くする**のが方針。
- 盤面の左下に「基盤 v0.17」と出る（`drawBoardOver` 内の文字列を更新する）。
- デバッグ用 `window.__pachi`（`rush.forceNext = 'hit' | 'miss'` で次の抽選を固定。`FACE_FRAMES`、`tintInfo()` など）。公開前に消すかは未決定。

## 動作確認のやり方

- ヘッドレス Chrome（Playwright）でモバイル幅（390×844 など）。`page.clock.install()` で時間を進めると、リゼ演出の各コマを撮れる。
- 素材が無い時は、無音のダミー mp3 とダミー png で代用できる。
- 実機（iPhone Safari）の音・ラグはヘッドレスでは確かめられない。ユーザーに実機で確認してもらう。
- 見た目が古いままの時は、ブラウザのキャッシュ（強制再読み込み）を疑う。

## 今の状態（v0.17）と、次にやること

- v0.13 の実機確認（ラグ・音の遅れ・途切れ・別タブ復帰・Dynamic Island）はすべて OK。
- v0.14〜v0.17 を main にマージ済み（フォルダ分け・数字図柄・Keep.mp3・音量ボタン・タイトル刷新・最高記録・虹色の泡とキラキラ・Rize_line 位置合わせ ほか）。v0.15 以降の実機での見た目（泡の量と速さ、コマ数 1.5 倍の感じ、🔊 の位置、ロゴ）は、ユーザーの感想待ち。
- 「リゼの顔の演出中に一瞬違和感がある」件は、原因を特定できていない（各コマを撮って確認したが、明らかに崩れたコマは無かった）。まだ出るなら、6.0秒あたりの横にズレるノイズ（`glitch`）、動画の終わりで金色の部分の頭に戻る瞬間を疑う。

### 次の大きな作業：6000発演出（Opus 高がおすすめ）

1/7.7 に当たった時、**25%** で 3000 の代わりに 6000発演出（75% は今までの 3000）。決まっている仕様：
- TOTAL は **+6000**、BONUS は **×1 のまま**。25% は当たりの抽選時に先に決める。
- 流れ：`3000.mp3` を再生中の**あるタイミング**で即停止 → `Rize_Break.mp3` を再生して役物の手（`Hand.png`）が落ちてくる → 落ちきったら、画面が割れてリゼの顔が出る画像（`Rize_Break.png`）に切り替わる。
- 素材は `Bonus/` に入れる予定。素材（`Hand.png`、`Rize_Break.png`、`Rize_Break.mp3`）は**まだ届いていない**。素材の推奨サイズは 1120×840 の透過 PNG。
- 実装前に決めること：3000 が始まって何秒後に切り替えるか、手の落ち方（揺れ・弾み）、割れる瞬間の演出（閃光・揺れ）、`Rize_Break.png` の後の「6000」表示の出し方、TOTAL の加算タイミング。実機の動画があれば秒数を測る。
- その他の素材待ち：役物エリア（盤面上部の点線の枠）の画像。
