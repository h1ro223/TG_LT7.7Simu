(() => {
  'use strict';

  /* ========= 基本サイズ（論理px） ========= */
  const W = 750;           // ゲーム全体の幅
  const H = 1334;          // ゲーム全体の高さ
  const BOARD_H = 1000;    // 盤面エリアの高さ
  const LCD = { x: 95, y: 330, w: 560, h: 420 }; // 液晶（4:3）
  const YAKUMONO = { x: 195, y: 150, w: 360, h: 160 }; // 上の役物エリア（あとで素材を置く）
  // 役物（金木の顔・手）の位置。x・y は画像の中心、w は表示する幅（高さは画像の比率で決まる）、rot は傾き（ラジアン。0.1 ≒ 6度、＋で時計回り）
  //   素材：Bonus/Kaneki_Face.png ・ Bonus/Kaneki_Hand.png（1120×840 の透過PNG）
  const YAKU = {
    // v0.19：顔と手を少し下げて液晶に少しかぶせ、顔と手の隙間を詰めた。顔は実機のように斜め
    // v0.22：顔と手を少し上へ。顔はもう少し左へずらして、もう少し傾けた（v0.19〜v0.21 は 顔 x262 y262 rot-0.32 / 手 y268）
    // v0.23：顔をもう少し左・下へ（v0.22 は x246 y242）。待機の手は画像の元の角度に戻した（v0.22 までは rot 0.22）
    // v0.24：顔をもう少し左へ傾けた（v0.23 は rot -0.46）。待機の手は少し左に傾けて、ほぼ水平に（v0.23 は rot 0）。落ちても大きさは変えない
    face: { x: 234, y: 258, w: 350, rot: -0.6 },      // 顔：液晶の上（左）で待機（前は x220 y215 w330 rot-0.14）。rot はマイナスで左に傾く
    hand: { x: 500, y: 250, w: 310, rot: -0.14 },     // 手：液晶の上（右）で待機。少し左に傾けて平ら（前は x530 y235 w270 rot0.22）
    handDown: { x: 420, y: 590, w: 310, rot: 0 }      // 手：確認用（HAND_TEST）で落ちる所（大きさは待機と同じ。前は w420）
  };
  // 6000発演出：手が落ちて画面が割れる所（Rize_Break1 / Rize_Break2 で共通）
  //   秒数・位置・大きさ・光の強さは、ここの数字だけ直せば変わる
  const RIZE_FALL = {
    at: 2.0,          // （v0.19 で使っていた値。v0.20 からは BIG.startBefore で決める）
    fall: 0.18,       // 手が落ちきるまでの秒数（v0.22 で速く。v0.19〜v0.21 は 0.26、v0.18 は 0.42）
    fallPow: 2.6,     // 落ち方の勢い（大きいほど最後に一気に落ちる。2 で重力っぽく）
    land: [[18, 0.15], [6, 0.09], [2, 0.05]], // 落ちきった時の跳ね：[高さ px, 秒] を順に（床に物を落とした時のように小さく跳ねる）
    hand: { dx: 0, y: 612, w: 310, rot: 0 }, // 落ちきった手（x は待機位置から dx だけずらす。0 で真下。大きさは待機と同じ。前は w345）
    whiteUp: 0.1,     // 落ちきる何秒前から、液晶を白く光らせるか（3000 を白く飛ばす）
    black: 0.04,      // 落ちきった瞬間の暗転の秒数（この間に Rize_Break1.png / Rize_Break2.png へ切り替える）
    blackAlpha: 0.92, // 暗転の濃さ
    whiteStart: 0.95, // 暗転のあと、割れた画面に重ねる白の濃さ（ここから透明になっていく）
    whiteFade: 0.28,  // 白が消えるまでの秒数
    zoom: 0.05,       // 切り替わった瞬間に少し寄って戻る量（0 で無し）
    faceDark: 0.62,   // 金木の顔を暗くする濃さ（0〜1）
    darkTime: 0.1,    // 顔が暗くなるまでの秒数
    hold: 3.0,        // （v0.19 で使っていた値。v0.20 からは BIG で決める）
    crop: 0,          // 割れた画面の画像の四辺を切る割合（v0.19 の Rize_Fall1 は 0.025。いまの素材は 1120×840 ぴったりなので 0）
    shards: 30,       // ガラスの破片の数
    shardSize: [10, 34],    // 破片の大きさ（論理px）
    shardSpeed: [25, 110],  // 破片が飛ぶ速さ（px/秒。小さいほどゆっくり）
    shardLife: [1.6, 2.8],  // 破片が消えるまでの秒数
    shardGravity: 70        // 破片が落ちていく強さ
  };
  // 6000発演出の流れ（3000 → 4000 → 5000 → 6000）。秒は「その音が鳴り始めてから」
  //   ① 3000.mp3 の残り startBefore 秒で Rize_Break1.mp3 ＋ 手が落ちる → Rize_Break1.png → 手が戻る → 4000.png → 終わる waitBefore 秒前に Rize_Wait1.png
  //   ② Rize_Break1.mp3 が終わったら Rize_Break2.mp3 ＋ 手が落ちる → Rize_Break2.png → 手が戻る → 5000.png → 終わる waitBefore 秒前に Rize_Wait2.png
  //   ③ Rize_Break2.mp3 が終わったら Rize_Break3.mp3 ＋ 顔と手が落ちる・虹色 → 戻る少し前から 6000_PB1〜3 が点滅
  //   ④ 6000.mp3 ＋ 6000.png → 終わったらスタート画面
  const BIG = {
    startBefore: 2.0,   // （v0.24 まで。v0.25 からは start1 で決める）
    start1: 4.45,       // 6000 当選時、3000.mp3 が鳴り始めて何秒後に 1 回目の手落ち（と Rize_Break1.mp3）を始めるか（v0.25 で変更。前は終わる 2 秒前＝約 4.06 秒）
    backAfter: 2.5,     // 手が落ちきってから、上に戻り始めるまでの秒数（v0.22：実機の測定値。前は仮の 1.5）
    upTime: 2.5,        // 手が上に戻る秒数（緩急なしの一定の速さ）
    numAt: { 1: 5.1, 2: 4.4 },   // Rize_Break1/2.mp3 が鳴ってから 4000 / 5000 に切り替わる秒
    waitAt: { 1: 5.8, 2: 5.15 }, // Rize_Break1/2.mp3 が鳴ってから Rize_Wait1 / Rize_Wait2 に切り替わる秒
    waitBefore: 1.0,    // Rize_Break1/2.mp3 が終わる何秒前に Rize_Wait1/2.png にするか（仮）
    lens: { b1: 6.95, b2: 5.85, b3: 9.64, s6000: 6.22 }, // 音の長さ（読めない時の予備。秒）
    // ③ 顔と手が一緒に落ちる（v0.21：実機のコマから測った値。v0.20 の仮は fall3 0.3 / face3 x300 y505 w440）
    fall3: 0.18,        // 手が落ちきるまでの秒数（v0.22 で速く。v0.21 は 0.25）
    faceFall3: 0.15,    // 顔が落ちきるまでの秒数（だんだん速く）
    face3: { x: 291, y: 406, w: 350, rot: 0 },     // 顔が落ちる先（傾けずに元の角度で。v0.21 は rot -0.32）
    hand3: { x: 452, y: 622, w: 310, rot: 0 },     // 手が落ちる先（傾けずに元の角度で、若干右下へ。大きさは待機と同じ。前は w341）
    faceDark3: 0.5,     // 顔を暗くする量（0.5 で明るさ 50%）
    faceDarkFrom: 0.05, // 顔が暗くなり始める秒
    faceDarkTo: 0.2,    // 顔が暗くなりきる秒
    trail: [[0.04, 0.22], [0.02, 0.4]], // 手が落ちる間の残像（何秒前の位置を、どの濃さで重ねるか）
    glowTime: 0.1,      // 落ち始めに手が色を変えて光る秒数
    glowColors: ['#ff2040', '#2f6bff', '#2bff6a', '#ff9a1f'], // 赤 → 青 → 緑 → オレンジ
    flash3: 0.1,        // ③ 顔と手が「少し暗い ⇔ 元の明るさ」を切り替える間隔（秒）
    riseBefore3: 1.2,   // （v0.21 まで。v0.22 からは handUp3 / faceUp3 で決める）
    handUp3: 6.2,       // Rize_Break3.mp3 が鳴ってから、手が上がり始める秒（2.5 秒かけて一定の速さで戻る）
    faceUp3: 6.6,       // Rize_Break3.mp3 が鳴ってから、顔が上がり始める秒（手が真横に来るくらい）
    faceUpTime3: 2.1,   // 顔が上に戻る秒数（一定の速さ。手と同じ頃に戻りきる）
    faceTilt3: 1.5,     // 顔が上がりながら、待機の傾きに戻るまでの秒数
    // 虹色のグラデーション（仮）
    rainbowLcd: 0.7,    // 液晶に重ねる虹色の濃さ（0 で出さない）
    rainbowFrame: false, // 液晶の周りを虹色に光らせる（v0.20 の仮。試作には無いので v0.21 で false。true で戻る）
    rainbowIn: 0.3,     // （v0.20 の仮の値。v0.21 からは RAINBOW で決める）
    rainbowSpeed: 160,  // （v0.20 の仮の値。v0.21 からは RAINBOW で決める）
    // 6000_PB1〜3 の点滅（v0.26）。Rize_Break3.mp3 が鳴ってから pbFrom〜pbTo 秒の間
    //   PB1 → PB2 → PB3 → PB2 → PB1 → PB2 …（pbOrder をくり返す）を高速で点滅しながら、少しずつ寄っていく
    pbFrom: 6.9,        // 点滅が始まる秒（ここで虹色も止める）
    pbTo: 8.63,         // 点滅が終わる秒（ここから 6000_Wait.png）
    pbOrder: [1, 2, 3, 2], // 出す順番（1→2→3→2 → また 1→2→3→2 …）
    pbEach: 0.05,       // 1枚を出す秒数（高速）
    pbCycles: 2,        // （v0.25 まで：何周するか。v0.26 からは pbFrom〜pbTo の間ずっとくり返す）
    pbFlash: 0.35,      // 切り替わる瞬間の白の濃さ（v0.27：0.55 → 0.35。暗い PB3 が白で見えなくならないように）
    pbMinFrames: 2,     // v0.27：1 枚を最低何コマ出すか（PB3 が一瞬で消えて見えないのを防ぐ）
    pbZoomTo: 1.18,     // 点滅の最後の大きさ（最初は 1.0 から少しずつ寄る）
    // 6000_Wait.png（pbTo 〜 6000.png の直前）
    waitZoom: 1.2,      // 最初の寄り具合（左の「6」と右の「0」が少し見切れる）
    waitZoomEnd: 1.24,  // 戻る直前までに、ほんの少しだけさらに寄る（溜め）
    waitSnap: 0.22,     // 最後の何秒で元の大きさに「どーん」と戻るか（ゆっくり → 一気に）
    waitShake: 10,      // 戻りきった瞬間の揺れの大きさ（px）
    // 6000.png が出た時：金のキラキラ → 虹のキラキラ（画面全体の上にのせる）
    goldIn: 0.0,        // 金のキラキラが始まる秒
    goldOut: 0.55,      // 金のキラキラが消えきる秒
    goldCover: 0.9,     // 最初に金色で画面をおおう濃さ（ここから 6000.png が見えてくる）
    goldStars: 70,      // 金の星の数
    rbSparkIn: 0.3,     // 虹のキラキラが始まる秒
    rbSparkOut: 1.4,    // 虹のキラキラが消えきる秒
    rbStars: 90,        // 虹の星の数
    // 4000 / 5000 / 6000 が出た時（3000 と同じ：白く光って、少し寄った所から戻る）
    popZoom: 0.12,
    popTime: 0.35
  };
  // ③ Rize_Break3 の背景（0 秒＝顔と手が落ち始めた瞬間）。試作（HTML のデモ）で OK をもらった見た目
  //   0〜0.8秒：切り替え演出（背景色が TR の順に変わる → 0.40〜0.55秒 白い放射状の筋 44 本 → 0.57〜0.82秒 黄緑と赤の円い弧）
  //   0.72〜0.88秒：虹色の背景にゆっくり切り替わる（smoothstep）→ そのまま続く（stopRainbow() が呼ばれるまで）
  //   虹色：その場所の色 ＝ LT の（いま − 中心からの距離 × delay）の色。中心は暗く外ほど明るい。雲・光の筋は加算合成
  const RAINBOW = {
    delay: 0.4,      // 外へ流れる遅れ（秒）
    streaks: 28,     // 光の筋の本数（最大 60）
    speed: 0.6,      // 雲・光の筋が外へ流れる速さ（筋は雲の約 2.25 倍）
    clouds: 16,      // 雲の数（最大 16）
    stars: 90,       // 瞬く星の数（最大 90）
    radius: 340,     // 虹色の半径
    centerY: 0.47,   // 中心の高さ（液晶の上から何割）。黒い横帯もここ
    loopSec: 2.0,    // 色の表 LT が 1 周する秒数
    timeOfs: 0.9,    // 色の表を何秒ずらして始めるか（試作と同じ）
    bandH: 0,        // 黒い横帯の高さ（px）。v0.25 で消した（0 で無し。前は 3）
    stopFade: 0.2,   // stopRainbow() で消える秒数
    autoLight: true, // 重い時（FPS が落ちた時）に雲と筋を自動で減らす
    // 色の表 LT：[秒, 色相°, 明るさ 0〜1]（2.0 秒で 1 周）
    LT: [[0, 270, 0.15], [0.05, 340, 0.45], [0.10, 350, 0.9], [0.17, 20, 0.55], [0.25, 95, 0.8], [0.35, 125, 0.85], [0.40, 215, 0.35], [0.47, 240, 0.9], [0.58, 242, 1], [0.65, 290, 0.25], [0.72, 320, 0.4], [0.80, 20, 0.6], [0.85, 50, 0.6], [0.95, 330, 0.15], [1.05, 205, 0.8], [1.10, 205, 1], [1.20, 245, 0.6], [1.30, 285, 0.95], [1.40, 298, 0.3], [1.45, 19, 0.3], [1.52, 47, 0.8], [1.62, 55, 0.2], [1.70, 160, 0.5], [1.80, 225, 0.6], [1.90, 240, 0.4], [2.0, 270, 0.15]],
    // 切り替え演出の背景色 TR：[秒, [R, G, B]]（暗い赤 → 赤紫 → ピンク → 白っぽいピンク → 紫 → 白 → ほぼ真っ黒）
    TR: [[-1, [40, 5, 20]], [0.05, [120, 15, 60]], [0.15, [220, 60, 130]], [0.28, [255, 200, 225]], [0.38, [140, 40, 210]], [0.46, [230, 225, 255]], [0.55, [5, 5, 12]], [0.9, [5, 5, 12]]]
  };
  const RAINBOW_TEST = false;   // 確認用：当たるたびに ③ Rize_Break3 の演出を出す（⚙️ のデバッグからも ON にできる）
  const RAINBOW_TEST_AT = 1.0;  // 確認用：3000 の画面が始まって何秒後に ③ を始めるか
  const RAINBOW_TEST_LEN = 12;  // 確認用：③ が始まって何秒で止めて、いつもの流れ（スタート画面）に戻すか
  // 役物の明るさ：ふだんは少し暗い。③ で顔と手が落ちてから 6000.png が出るまでは「少し暗い ⇔ 元の明るさ」で点滅
  const YAKU_DIM = 0.28;       // ふだんの暗さ（0 で元の明るさ、1 で真っ黒）
  // 手のレインボー点滅（秒は、その音が鳴り始めてから）
  const HAND_RAINBOW = {
    rize: 2.5,                 // Rize.mp3 の 0〜2.5 秒
    b3: [6.9, 8.6],            // Rize_Break3.mp3 の 6.9〜8.6 秒
    s6000: 2.8,                // 6000.mp3 の 0〜2.8 秒
    // 3000.png が出ている間もずっと（6000 当選の時は、最初に手が落ちたら止まる）
    // v0.23：流れる虹色をやめて、手全体をまとめて「赤！ 次は緑！ …」と 1 色ずつ切り替える（黒い爪・輪郭は色を付けない）
    step: 0.1,                 // 1 色を出す秒数（v0.24 は 0.2、v0.23 は 0.09）
    colors: ['#ff2a2a', '#2aff55', '#2f6bff', '#ffe02a', '#ff3bd8', '#2af0ff'], // 赤 → 緑 → 青 → 黄 → ピンク → 水色
    tint: 0.78,                // 色の濃さ（1 で元の肌色がほぼ消える）
    dark: 70                   // この明るさ（0〜255）より暗い所は、色を付けない（黒い爪・輪郭）
  };
  const PAYOUT_BIG = 6000;     // 6000発に昇格した時の出玉
  const BIG_PROB = 0.25;       // 当たりのうち 6000発に昇格する確率
  const DBG_KEY = 'tg77_debug'; // デバッグ設定の保存先（localStorage）

  /* ========= 物理パラメータ ========= */
  const BALL_R = 9;
  const TIME_SCALE = 0.65;    // 小さいほど玉の動きがゆっくり
  const GRAVITY = 1800 * TIME_SCALE * TIME_SCALE;       // px/s^2
  const LAUNCH_SPEED = 2150 * TIME_SCALE;               // px/s
  const RESTITUTION = 0.35;
  const FRICTION = 0.5 * TIME_SCALE; // 接触中の速度減衰(1/s)
  const SUBSTEP = 1 / 600;
  const MAX_BALLS = 40;
    const MIN_GAP_MS = 500;     // 次の球が出るまでの間隔（0.5秒）

  /* ========= レール形状（きれいな曲線で自動生成） ========= */
  const HALF_W = 10.5; // レール幅の半分（玉の直径18に対して、幅21＝玉+3px）
  // 通り道の中心線：[x, y] と、各角の丸み半径
  // ドーム（楕円）：左も右もなめらかなカーブにする
  const DOME = { cx: 375, a: 345, top: 44, b: 476 };
  const STEP = 6;

  function lenOf(a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1]); }

  function buildCenterline(vs, rs) {
    const out = [vs[0]];
    for (let i = 1; i < vs.length - 1; i++) {
      const p0 = vs[i - 1], v = vs[i], p2 = vs[i + 1];
      const l1 = lenOf(p0, v), l2 = lenOf(v, p2);
      const d1 = [(v[0] - p0[0]) / l1, (v[1] - p0[1]) / l1];
      const d2 = [(p2[0] - v[0]) / l2, (p2[1] - v[1]) / l2];
      const cosA = Math.max(-1, Math.min(1, d1[0] * d2[0] + d1[1] * d2[1]));
      const ang = Math.acos(cosA);
      let t = rs[i] * Math.tan(ang / 2);
      t = Math.min(t, l1 * 0.5, l2 * 0.5);
      const a = [v[0] - d1[0] * t, v[1] - d1[1] * t];
      const b = [v[0] + d2[0] * t, v[1] + d2[1] * t];
      if (ang < 1e-3 || t < 1e-3) { out.push(v); continue; }
      const rEff = t / Math.tan(ang / 2);
      let nx = d2[0] - d1[0] * cosA, ny = d2[1] - d1[1] * cosA;
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl; ny /= nl;
      const cx = a[0] + nx * rEff, cy = a[1] + ny * rEff;
      const a0 = Math.atan2(a[1] - cy, a[0] - cx);
      let da = Math.atan2(b[1] - cy, b[0] - cx) - a0;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      const n = 60;
      for (let k = 0; k <= n; k++) {
        const ak = a0 + da * (k / n);
        out.push([cx + Math.cos(ak) * rEff, cy + Math.sin(ak) * rEff]);
      }
    }
    out.push(vs[vs.length - 1]);
    return out;
  }

  function resample(pts, step) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + lenOf(pts[i - 1], pts[i]));
    const total = cum[cum.length - 1];
    const n = Math.max(2, Math.round(total / step));
    const out = [];
    let j = 0;
    for (let k = 0; k <= n; k++) {
      const d = (total * k) / n;
      while (j < cum.length - 2 && cum[j + 1] < d) j++;
      const seg = cum[j + 1] - cum[j] || 1;
      const u = (d - cum[j]) / seg;
      out.push([
        pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u,
        pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u
      ]);
    }
    return out;
  }

  function buildPath() {
    const deg = Math.PI / 180;
    const cy = DOME.top + DOME.b;
    const P = (ph) => [DOME.cx + DOME.a * Math.cos(ph * deg), cy + DOME.b * Math.sin(ph * deg)];
    const pts = [];
    // 発射位置から、楕円の左下へつながる助走
    const p0 = P(160);
    const tx = -DOME.a * Math.sin(160 * deg), ty = DOME.b * Math.cos(160 * deg);
    const tl = Math.hypot(tx, ty);
    pts.push([p0[0] - (tx / tl) * 200, p0[1] - (ty / tl) * 200]);
    // 楕円のドーム（左下 → 左 → 上 → 右）
    for (let ph = 160; ph <= 365; ph += 0.5) pts.push(P(ph));
    // 右下の階段（液晶の右下にかぶる）
    const stair = buildCenterline(
      [P(365), [712, 602], [640, 617], [640, 735], [510, 752], [510, 880]],
      [0, 45, 30, 30, 30, 0]
    );
    for (let i = 1; i < stair.length; i++) pts.push(stair[i]);
    return pts;
  }

  const centerline = resample(buildPath(), STEP);
  const outerWall = [];  // 外側（左・上・右・階段の下側）
  const innerWall = [];  // 内側（液晶側）
  for (let i = 0; i < centerline.length; i++) {
    const a = centerline[Math.max(0, i - 1)], b = centerline[Math.min(centerline.length - 1, i + 1)];
    const tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const tx = (b[0] - a[0]) / tl, ty = (b[1] - a[1]) / tl;
    const nx = -ty, ny = tx; // 進行方向の右手側＝液晶側
    const p = centerline[i];
    innerWall.push([p[0] + nx * HALF_W, p[1] + ny * HALF_W]);
    outerWall.push([p[0] - nx * HALF_W, p[1] - ny * HALF_W]);
  }

  const segs = [];
  [outerWall, innerWall].forEach((wall) => {
    for (let i = 0; i < wall.length - 1; i++) {
      const a = wall[i], b = wall[i + 1];
      segs.push({
        x1: a[0], y1: a[1], x2: b[0], y2: b[1],
        minX: Math.min(a[0], b[0]) - BALL_R, maxX: Math.max(a[0], b[0]) + BALL_R,
        minY: Math.min(a[1], b[1]) - BALL_R, maxY: Math.max(a[1], b[1]) + BALL_R
      });
    }
  });

  /* 発射位置（レール左下の開口部） */
  const oStart = outerWall[0], iStart = innerWall[0];
  const launchMid = [(oStart[0] + iStart[0]) / 2, (oStart[1] + iStart[1]) / 2];
  const c0 = centerline[0], c1 = centerline[3];
  const cl = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) || 1;
  const launchDir = [(c1[0] - c0[0]) / cl, (c1[1] - c0[1]) / cl];
  const launchPos = [launchMid[0] - launchDir[0] * 40, launchMid[1] - launchDir[1] * 40];

  /* ヘソ（入賞）センサー */
  const oEnd = outerWall[outerWall.length - 1], iEnd = innerWall[innerWall.length - 1];
  const SENSOR = {
    x1: Math.min(oEnd[0], iEnd[0]) - 2,
    x2: Math.max(oEnd[0], iEnd[0]) + 2,
    y: 846
  };

  /* ========= 状態 ========= */
  const state = {
    balls: [],
    fired: 0,
    scored: 0,
    flashes: []
  };

  /* ========= RUSH（ST）の設定 ========= */
  const RUSH_PROB = 1 / 7.7;   // 1回の入賞で当たる確率
  const ST_SPINS = 5;          // 残り回数（当たるとここに戻る）
  const PAYOUT = 3000;         // 1回当たるごとの出玉
  const RESULT_DELAY = 1.5;    // 最後の外れで Stock が消えてからリザルトまでの秒数
  const RIZE_SPARKLES = true;  // リゼの顔が出ている間のキラキラ（虹色。false で消す）
  const BUBBLE_RATE = 18;      // 泡が出る数（1秒あたり。前は 7）
  const BUBBLE_MAX = 60;       // 同時に出る泡の上限（前は 26）
  const BUBBLE_LIFE = [1.0, 1.8]; // 泡が下から上まで上がる秒数（前は 2.2〜3.8）
  const RIZE_BUBBLES = true;   // リゼの顔が出ている間の、下から上に上がる虹色の泡（false で消す）
  const FACE_PUNCH = 0;        // リゼの顔が切り替わる瞬間に脈打つように大きくなる量（0 で消す。前は 0.025）
  const FACE_FRAME_RATE = 1.5; // リゼの顔のコマ数の倍率（間のコマを作って増やす。1 で元のまま）
  const REC_KEY = 'tg77_record';  // 最高記録の保存先（localStorage）
  const STOCK_COOL = 0.5;      // Stock が消えてから、入賞しても抽選しない秒数
  const INTRO_EARLY = 0.5;     // Start.mp3 が終わる何秒前に UnravelRemix を流し始めるか
  const RETRY_DELAY_MS = 1500; // リザルト後「もう一度」ボタンが出るまで
  const RIZE_FALLBACK = 9.22;  // Rize.mp3 の長さ（読めない時の予備）
  const BONUS_FALLBACK = 6.09; // 3000.mp3 の長さ（読めない時の予備）
  // 役物の手が落ちる動き（秒）
  const HAND_TEST = false;     // 確認用：当たるたびに 3000 の画面で必ず手を落とす（v0.19 から 6000発演出に置き換えたので false）
  const HAND_DROP_AT = 2.0;    // 3000 の画面が始まって何秒後に手を落とすか（確認用）
  const HAND_SHAKE = 0.25;     // 落ちる前にガタガタ揺れる時間（0 で揺れない）
  const HAND_FALL = 0.42;      // 上から液晶の正面まで落ちる時間
  const HAND_BOUNCE = 0.6;     // 落ちきってから弾みが収まるまで
  const HAND_UP = 0.6;         // 上に戻る時間

  // 外れた時の流れ（秒）
  const MISS = {
    countOut: 0.9,   // 正面の大きい数字（LAST）が消えるまで
    dropGap: 0.1,    // 図柄を置く間隔（左→中→右）
    fall: 0.32,      // 図柄が上から落ちてくる時間
    stockHold: 1.0   // 3つ止まってから Stock が消えるまで
  };
  const STOCK_OFF = MISS.countOut + MISS.dropGap * 2 + MISS.fall + MISS.stockHold;

  const rush = {
    remaining: ST_SPINS,  // 残り（内部の値）
    shown: ST_SPINS,      // 液晶に出している残り
    total: 0,             // 獲得出玉
    shownTotal: 0,        // 液晶に出している出玉（カウントアップ用）
    bonus: 0,             // 当たった回数
    spins: 0,             // 抽選した回数
    busy: false,          // Stock 表示中（入賞しても何も起きない）
    seqT: 0,              // 外れの流れの経過秒
    seqLast: false,       // 残り0（LAST）の外れか
    reels: [1, 3, 7],     // いま並んでいる数字図柄
    prevReels: [1, 3, 7], // 外れる前の数字図柄（消える動き用）
    ending: false,
    endTimer: 0,
    pop: 0,               // 残り数字の「ポン」アニメ
    rizeT: 0,             // リゼ襲来の経過秒
    rizeTaps: 0,          // リゼ中に液晶をタップした回数（v0.27：連続 3 回で 3000 へスキップ）
    rizeTapAt: -10,       // 最後に液晶をタップした時刻（秒）
    pbI: 0,               // v0.27：6000_PB の何枚目か（1 コマで 1 つしか進めない＝飛ばさない）
    pbAcc: 0,             // v0.27：いまの 1 枚を出している秒
    pbFrames: 0,          // v0.27：いまの 1 枚を出したコマ数
    pbSince: 0,           // v0.27：最後に切り替わってからの秒（白い光用）
    rizeDur: RIZE_FALLBACK,
    bonusT: 0,            // 3000 画面の経過秒
    bonusDur: BONUS_FALLBACK,
    forceNext: null,      // テスト用：'hit' / 'miss'
    cool: 0,              // Stock が消えた後、入賞を受け付けない残り秒数
    introCount: 0,        // スタート画面を出した回数（1回目だけ Start.mp3、2回目からは Keep.mp3）
    big: false,           // この当たりが 6000発に昇格したか（当たりの抽選時に決める）
    bigT: -1,             // 手が落ち始めてからの秒数（-1 はまだ）
    bigStage: 0,          // 6000発演出の段階（0：3000 / 1：Break1・4000 / 2：Break2・5000 / 3：Break3・虹色 / 4：6000）
    stageT: 0,            // その段階が始まってからの秒数
    stageLen: 0,          // その段階の音の長さ
    rbStop: -1,           // ③ の虹色を止めた秒（-1 はまだ止めていない）
    rbTest: false,        // 確認用（RAINBOW_TEST）で ③ を出しているか
    debugRun: false       // デバッグモードで遊んでいるか（最高記録を更新しない）
  };

  // ゲーム開始と、1/7.7 を当てたあとのリセット（スタート画面のあとの RUSH）で最初に並ぶ数字図柄
  const FIRST_REELS = [3, 7, 5];
  // 数字図柄：1〜8、左と右は同じにしない（＝ゾロ目も出ない）
  function randomReels() {
    const r = () => 1 + Math.floor(Math.random() * 8);
    const L = r();
    let R = r();
    while (R === L) R = r();
    const C = r();
    return [L, C, R];
  }

  function resetRun() {
    rush.remaining = ST_SPINS;
    rush.shown = ST_SPINS;
    rush.total = 0;
    rush.shownTotal = 0;
    rush.bonus = 0;
    rush.spins = 0;
    rush.busy = false;
    rush.seqT = 0;
    rush.seqLast = false;
    rush.reels = FIRST_REELS.slice();
    rush.prevReels = rush.reels.slice();
    rush.ending = false;
    rush.endTimer = 0;
    rush.pop = 0;
    rush.rizeT = 0;
    rush.rizeTaps = 0;
    rush.bonusT = 0;
    rush.cool = 0;
    rush.introCount = 0;
    rush.big = false;
    rush.bigT = -1;
    rush.bigStage = 0;
    rush.stageT = 0;
    rush.stageLen = 0;
    rush.rbStop = -1;
    rush.rbTest = false;
    rush.debugRun = false;
    glassFx.length = 0;
    state.balls = [];
    state.flashes = [];
    state.fired = 0;
    state.scored = 0;
    fxSparks.length = 0;
    fxBubbles.length = 0;
    stockFx.length = 0;
    resetYaku();
    if (typeof clearTintCache === 'function') clearTintCache();
  }

  /* ========= 進行（タイトル → スタート → ラッシュ →（リゼ → 3000 → スタート）… → リザルト） ========= */
  const game = { phase: 'title' }; // title / intro / rush / rize / bonus / result
  const lcdImgs = { intro: null, rush: null, result: null };
  const fxImgs = { face: null, line: null, eye: null, bonus: null, stock: null, nums: {}, kFace: null, kFaceDark: null, kHand: null, big: {} };
  const fxSparks = []; // リゼ演出・3000 画面のキラキラ
  const fxBubbles = []; // リゼの顔の時に下から上に上がる泡
  const stockFx = []; // Stock が消える時の粒子
  const glassFx = []; // 6000発演出：液晶が割れて飛び散るガラスの破片

  /* ========= 役物（金木の手）：液晶の上で待機 → 揺れて → 液晶の正面に落ちる → 弾む → 上に戻る ========= */
  //   mode：'up'（待機）/ 'shake'（落ちる前の揺れ）/ 'fall'（落下中）/ 'down'（落ちきった・弾み）/ 'rise'（戻り中）
  //   target：落ちる先 / fallDur：落ちる秒数 / bounce：落ちた後に弾むか / dark：顔の暗さ（0〜1）
  const yaku = { mode: 'up', t: 0, riseFrom: 0, dropped: false, target: null, fallDur: HAND_FALL, bounce: true, dark: 0, darkTo: 0, land: false, upDur: HAND_UP, upLinear: false };
  // 顔も落ちる（6000発演出の ③ だけ）。揺れ・弾みは無し
  const yakuFace = { mode: 'up', t: 0, riseFrom: 0, target: null, fallDur: 0.3, upDur: HAND_UP, upLinear: false, tiltDur: 0 };
  function dropFace(target, fall) {
    if (yakuFace.mode !== 'up' && yakuFace.mode !== 'rise') return;
    yakuFace.target = target;
    yakuFace.fallDur = fall || 0.3;
    yakuFace.mode = 'fall';
    yakuFace.t = 0;
  }
  function faceFallP() {
    const y = yakuFace;
    if (y.mode === 'fall') { const k = Math.min(1, y.t / y.fallDur); return k * k; }
    if (y.mode === 'down') return 1;
    if (y.mode === 'rise') {
      const k = Math.min(1, y.t / y.upDur);
      return y.riseFrom * (1 - (y.upLinear ? k : easeInOut(k)));
    }
    return 0;
  }
  // opt：{ dur：戻る秒数, linear：緩急なし, tilt：傾きが戻るまでの秒数 }
  function raiseFace(opt) {
    if (yakuFace.mode === 'up' || yakuFace.mode === 'rise') return;
    opt = opt || {};
    yakuFace.riseFrom = faceFallP();
    yakuFace.upDur = opt.dur || HAND_UP;
    yakuFace.upLinear = opt.linear === true;
    yakuFace.tiltDur = opt.tilt || 0;
    yakuFace.mode = 'rise';
    yakuFace.t = 0;
  }
  function updateYakuFace(dt) {
    const y = yakuFace;
    if (y.mode === 'up') return;
    y.t += dt;
    if (y.mode === 'fall' && y.t >= y.fallDur) { y.mode = 'down'; y.t = 0; }
    if (y.mode === 'rise' && y.t >= y.upDur) { y.mode = 'up'; y.t = 0; }
  }
  function resetYaku() {
    yakuFace.mode = 'up';
    yakuFace.t = 0;
    yakuFace.riseFrom = 0;
    yakuFace.target = null;
    yakuFace.upDur = HAND_UP;
    yakuFace.upLinear = false;
    yakuFace.tiltDur = 0;
    yaku.land = false;
    yaku.upDur = HAND_UP;
    yaku.upLinear = false;
    yaku.mode = 'up';
    yaku.t = 0;
    yaku.riseFrom = 0;
    yaku.dropped = false;
    yaku.target = null;
    yaku.fallDur = HAND_FALL;
    yaku.bounce = true;
    yaku.trail = false;
    yaku.dark = 0;
    yaku.darkTo = 0;
  }
  // opt：{ target, fall, shake, bounce }（省くと確認用 HAND_TEST の落ち方）
  function dropHand(opt) {
    if (yaku.mode !== 'up' && yaku.mode !== 'rise') return;
    opt = opt || {};
    yaku.target = opt.target || YAKU.handDown;
    yaku.fallDur = opt.fall || HAND_FALL;
    yaku.bounce = opt.bounce !== false;
    yaku.trail = opt.trail === true;
    yaku.land = opt.land === true; // 落ちきった時に床で跳ねる（6000発演出）
    const shake = opt.shake !== false && HAND_SHAKE > 0;
    yaku.mode = shake ? 'shake' : 'fall';
    yaku.t = 0;
  }
  // opt：{ dur：戻る秒数, linear：緩急なしの一定の速さ }
  function raiseHand(opt) {
    yaku.darkTo = 0; // 顔の暗さも元に戻す
    if (yaku.mode === 'up' || yaku.mode === 'rise') return;
    opt = opt || {};
    yaku.riseFrom = handFallP(); // 落ちている途中なら、そこから戻る
    yaku.upDur = opt.dur || HAND_UP;
    yaku.upLinear = opt.linear === true;
    yaku.mode = 'rise';
    yaku.t = 0;
  }
  // 手がどこまで落ちているか（0＝待機位置、1＝液晶の正面）
  function handFallP() {
    if (yaku.mode === 'fall') return Math.min(1, yaku.t / yaku.fallDur);
    if (yaku.mode === 'down') return 1;
    if (yaku.mode === 'rise') return yaku.riseFrom;
    return 0;
  }
  function updateYaku(dt) {
    // 顔の暗さ（RIZE_FALL.darkTime 秒で変わる）
    if (yaku.dark !== yaku.darkTo) {
      const sp = dt / Math.max(0.01, RIZE_FALL.darkTime);
      yaku.dark = yaku.darkTo > yaku.dark ? Math.min(yaku.darkTo, yaku.dark + sp) : Math.max(yaku.darkTo, yaku.dark - sp);
    }
    updateYakuFace(dt);
    if (yaku.mode === 'up') return;
    yaku.t += dt;
    if (yaku.mode === 'shake' && yaku.t >= HAND_SHAKE) { yaku.mode = 'fall'; yaku.t = 0; }
    if (yaku.mode === 'fall' && yaku.t >= yaku.fallDur) { yaku.mode = 'down'; yaku.t = 0; }
    if (yaku.mode === 'rise' && yaku.t >= (yaku.upDur || HAND_UP)) { yaku.mode = 'up'; yaku.t = 0; }
  }
  // 6000発演出で手が落ちる先（待機位置から真下）
  function rizeFallTarget(h) {
    h = h || RIZE_FALL.hand;
    // x があればその位置へ、無ければ待機位置から dx だけずらす（0 で真下）
    const x = h.x !== undefined ? h.x : YAKU.hand.x + (h.dx || 0);
    return { x: x, y: h.y, w: h.w, rot: h.rot };
  }

  /* ========= デバッグモード（タイトルの ⚙️ から。保存が壊れていても OFF で起動） ========= */
  const debug = { on: false, hitOn: false, hitAt: 3, big: false, rb: false, coord: false };
  function loadDebug() {
    try {
      const o = JSON.parse(localStorage.getItem(DBG_KEY) || 'null');
      if (o && typeof o === 'object') {
        debug.on = o.on === true;
        debug.hitOn = o.hitOn === true;
        const n = Math.floor(Number(o.hitAt));
        if (n >= 1 && n <= ST_SPINS) debug.hitAt = n;
        debug.big = o.big === true;
        debug.rb = o.rb === true;
        debug.coord = o.coord === true;
      }
    } catch (err) { debug.on = false; debug.hitOn = false; debug.hitAt = 3; debug.big = false; debug.rb = false; debug.coord = false; }
  }
  function saveDebug() {
    try { localStorage.setItem(DBG_KEY, JSON.stringify(debug)); } catch (err) { /* 保存できなくても動く */ }
  }
  loadDebug();

  // v0.27：ロード画面。画像・音声を 1 つずつ数えて、全部そろったら「TAP TO START」
  //  読めなかった素材も「終わった」として数える（1 つ無くても止まらない）
  //  念のため LOAD_LIMIT 秒たったら、残りがあっても先へ進めるようにする
  const LOAD_LIMIT = 30;
  const loadTrack = { total: 0, done: 0, ready: false, opened: false };
  const loadingEl = document.getElementById('loading');
  const ldFillEl = document.getElementById('ldFill');
  const ldPctEl = document.getElementById('ldPct');
  const ldCountEl = document.getElementById('ldCount');
  const ldTapEl = document.getElementById('ldTap');
  function trackLoad() {
    loadTrack.total++;
    let fin = false;
    updateLoading();
    return function () {
      if (fin) return;
      fin = true;
      loadTrack.done++;
      updateLoading();
    };
  }
  function updateLoading() {
    const total = Math.max(1, loadTrack.total);
    const p = Math.min(1, loadTrack.done / total);
    const pct = Math.floor(p * 100);
    if (ldFillEl) ldFillEl.style.width = pct + '%';
    if (ldPctEl) ldPctEl.textContent = pct + '%';
    if (ldCountEl) ldCountEl.textContent = loadTrack.done + ' / ' + loadTrack.total;
  }
  function loadingReady() {
    if (loadTrack.ready) return;
    loadTrack.ready = true;
    if (ldFillEl) ldFillEl.style.width = '100%';
    if (ldPctEl) ldPctEl.textContent = '100%';
    if (ldTapEl) ldTapEl.classList.remove('hide');
    if (loadingEl) loadingEl.classList.add('ready');
  }
  function checkLoading() {
    if (loadTrack.ready) return;
    if (loadTrack.total > 0 && loadTrack.done >= loadTrack.total) loadingReady();
  }
  // タップで閉じる（このタップで音の許可も取れる＝iPhone 対策）
  function openFromLoading(e) {
    if (!loadTrack.ready || loadTrack.opened) return;
    if (e && e.preventDefault) e.preventDefault();
    loadTrack.opened = true;
    try { unlockAudioCtx(); } catch (err) { /* 無視 */ }
    try { warmImages(); } catch (err) { /* 無視 */ }
    if (loadingEl) loadingEl.classList.add('hide');
  }
  if (loadingEl) {
    loadingEl.addEventListener('click', openFromLoading);
    loadingEl.addEventListener('touchend', openFromLoading);
  }
  // 素材の数を数え終わってから完了を確認する（数え始めた直後に「0/0 完了」にならないように）
  setTimeout(() => { updateLoading(); checkLoading(); }, 0);
  setTimeout(loadingReady, LOAD_LIMIT * 1000);
  // タイトルのロゴ（HTML の <img>）も数える
  (function () {
    const logo = document.querySelector('#title .t-logo');
    if (!logo || logo.complete) return;
    const fin = trackLoad();
    const end = () => { fin(); checkLoading(); };
    logo.addEventListener('load', end);
    logo.addEventListener('error', end);
  })();

  function loadImageAny(names, done) {
    let i = 0;
    const img = new Image();
    const fin = trackLoad(); // v0.27：ロード画面で数える
    const end = () => { fin(); checkLoading(); };
    img.onload = () => {
      done(img);
      // 先に展開しておく（初めて表示する瞬間に出ない・カクつく、を防ぐ）
      if (img.decode) img.decode().then(end, end);
      else end();
    };
    img.onerror = () => {
      i++;
      if (i < names.length) img.src = names[i];
      else end(); // どの拡張子でも読めなかった
    };
    img.src = names[0];
  }
  // 液晶の画像（Start/Start.png ・ Rush/Rush.png ・ Result/Result.png を置く）
  // ※前の名前 lcd1 / lcd2 でも読み込める
  // 画像はフォルダ分け：Start/ Rush/ Result/ Rize/ Bonus/ Number/
  const exts = (folder, base) => ['png', 'PNG', 'jpg', 'jpeg', 'webp'].map((e) => './' + folder + '/' + base + '.' + e);
  loadImageAny(exts('Start', 'Start').concat(exts('Start', 'lcd1')), (im) => { lcdImgs.intro = im; });
  loadImageAny(exts('Rush', 'Rush').concat(exts('Rush', 'lcd2')), (im) => { lcdImgs.rush = im; });
  loadImageAny(exts('Result', 'Result'), (im) => { lcdImgs.result = im; });
  // リゼ襲来・3000・Stock・数字図柄
  loadImageAny(exts('Rize', 'Rize_face'), (im) => { fxImgs.face = im; });
  loadImageAny(exts('Rize', 'Rize_line'), (im) => { fxImgs.line = im; });
  loadImageAny(exts('Rize', 'Eye'), (im) => { fxImgs.eye = im; });
  loadImageAny(exts('Bonus', '3000'), (im) => { fxImgs.bonus = im; });
  loadImageAny(exts('Rush', 'Stock'), (im) => { fxImgs.stock = im; });
  // 役物（金木の顔・手）。読めたら役物エリアの仮表示を消すので、盤面の作り置きを描き直す
  loadImageAny(exts('Bonus', 'Kaneki_Face'), (im) => { fxImgs.kFace = im; invalidateBoardLayers(); });
  loadImageAny(exts('Bonus', 'Kaneki_Hand'), (im) => { fxImgs.kHand = im; invalidateBoardLayers(); });
  // 目が暗い顔（ふだんはこちら。③ で顔が落ちている間だけ、目が明るい Kaneki_Face.png）
  loadImageAny(exts('Bonus', 'Kaneki_Face_DarkEye'), (im) => { fxImgs.kFaceDark = im; });
  // 6000発演出の画像（Bonus/ に置く。無い間は文字で代用）
  const BIG_IMGS = ['Rize_Break1', 'Rize_Break2', 'Rize_Wait1', 'Rize_Wait2', '4000', '5000', '6000', '6000_PB1', '6000_PB2', '6000_PB3', '6000_Wait'];
  BIG_IMGS.forEach((name) => {
    loadImageAny(exts('Bonus', name), (im) => { fxImgs.big[name] = im; });
  });
  for (let n = 1; n <= 8; n++) {
    loadImageAny(exts('Number', String(n)), (im) => { fxImgs.nums[n] = im; }); // 無い間は文字で代用
  }

  // 音（CountVoice/ Start/ Rush/ Result/ Rize/ Bonus/ の中に置く）
  // iPhone(Safari)対策：<audio> ではなく Web Audio API で鳴らす
  //  ・途中で止まる／タブから戻ると鳴らない、を防ぐ
  //  ・Dynamic Island（再生中メディア表示）に出なくなる
  //  読み込みに失敗した時だけ、昔ながらの <audio> に切り替える
  // Dynamic Island（再生中の波形）対策：このページの音を「ゲームの効果音」扱いにする
  //  ambient は「メディア再生」として扱われないので、再生中の表示に出ない（iOS 16.4 以降の Safari）
  //  ※マナーモード（消音スイッチ）中は鳴らない
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
  } catch (err) { /* 対応していないブラウザは無視 */ }
  try {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = 'none';
    }
  } catch (err) { /* 無視 */ }
  const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
  let actx = null;
  try { actx = AudioCtxClass ? new AudioCtxClass() : null; } catch (err) { actx = null; }

  // 音量 ON/OFF（右上の 🔊 ボタン）。設定は localStorage に保存（壊れていても ON で起動）
  const SOUND_KEY = 'tg77_sound';
  let soundOn = true;
  try {
    const v = localStorage.getItem(SOUND_KEY);
    if (v === '0') soundOn = false;
  } catch (err) { soundOn = true; }
  let masterGain = null;
  try {
    if (actx) {
      masterGain = actx.createGain();
      masterGain.gain.value = soundOn ? 1 : 0;
      masterGain.connect(actx.destination);
    }
  } catch (err) { masterGain = null; }
  function soundOut() { return masterGain || actx.destination; }
  const allSnds = []; // <audio> に切り替わった音もまとめて消音するため

  function Snd(src, loop) {
    this.src = src;
    this.loop = !!loop;
    this.buf = null;
    this.el = null;
    this.node = null;
    this.t0 = 0;
    this.playing = false;
    this.want = false;          // 読み込み中に「鳴らして」と頼まれた
    this.onended = null;
    this.onerror = null;
    this.mode = actx ? 'loading' : 'el';
    this._fin = trackLoad(); // v0.27：ロード画面で数える
    allSnds.push(this);
    if (actx) this._load(); else { this._initEl(); this._done(); }
  }
  // 読み込みが終わった（読めなかった時も）
  Snd.prototype._done = function () {
    if (this._fin) this._fin();
    checkLoading();
  };
  Snd.prototype._initEl = function () {
    const me = this;
    me.mode = 'el';
    me.el = new Audio(me.src);
    me.el.preload = 'auto';
    me.el.loop = me.loop;
    me.el.muted = !soundOn;
    me.el.onended = function () { if (me.onended) me.onended(); };
    me.el.onerror = function () { if (me.onerror) me.onerror(); };
  };
  Snd.prototype._load = function () {
    const me = this;
    fetch(me.src)
      .then(function (r) { if (!r.ok) throw new Error('load'); return r.arrayBuffer(); })
      .then(function (ab) {
        return new Promise(function (res, rej) { actx.decodeAudioData(ab, res, rej); });
      })
      .then(function (buf) {
        me.buf = buf;
        me.mode = 'buf';
        me._done();
        if (me.want) { me.want = false; me._startBuf(); }
      })
      .catch(function () {
        me._initEl();
        me._done();
        if (me.want) { me.want = false; const p = me.el.play(); if (p && p.catch) p.catch(function () {}); }
      });
  };
  Snd.prototype._killNode = function () {
    const n = this.node;
    this.node = null;
    this.playing = false;
    if (!n) return;
    try { n.onended = null; n.stop(0); } catch (err) { /* 無視 */ }
    try { n.disconnect(); } catch (err) { /* 無視 */ }
  };
  Snd.prototype._startBuf = function () {
    const me = this;
    me._killNode();
    const n = actx.createBufferSource();
    n.buffer = me.buf;
    n.loop = me.loop;
    n.connect(soundOut());
    n.onended = function () {
      if (me.node !== n) return; // 止められた時は何もしない
      me.node = null;
      me.playing = false;
      if (me.onended) me.onended();
    };
    me.t0 = actx.currentTime;
    me.node = n;
    me.playing = true;
    n.start(0);
  };
  Snd.prototype.play = function () {
    if (actx && actx.state !== 'running') { try { actx.resume(); } catch (err) { /* 無視 */ } }
    if (this.mode === 'loading') { this.want = true; return Promise.resolve(); }
    if (this.mode === 'buf') { this._startBuf(); return Promise.resolve(); }
    return this.el.play();
  };
  Snd.prototype.pause = function () {
    this.want = false;
    if (this.mode === 'el' && this.el) this.el.pause();
    else this._killNode();
  };
  // iPhone の <audio> 用：タップ中に無音で一度鳴らして許可を取る（Web Audio では不要）
  Snd.prototype.prime = function () {
    if (this.mode !== 'el' || !this.el) return;
    const a = this.el;
    a.muted = true;
    const up = a.play();
    const relock = function () { a.pause(); a.currentTime = 0; a.muted = !soundOn; };
    if (up && up.then) up.then(relock).catch(function () { a.muted = !soundOn; });
    else relock();
  };
  Object.defineProperty(Snd.prototype, 'paused', {
    get: function () {
      if (this.mode === 'el' && this.el) return this.el.paused;
      return !(this.playing || this.want);
    }
  });
  Object.defineProperty(Snd.prototype, 'duration', {
    get: function () {
      if (this.mode === 'buf' && this.buf) return this.buf.duration;
      if (this.el) return this.el.duration;
      return 0;
    }
  });
  Object.defineProperty(Snd.prototype, 'currentTime', {
    get: function () {
      if (this.mode === 'el' && this.el) return this.el.currentTime;
      if (!this.playing || !actx) return 0;
      const t = actx.currentTime - this.t0;
      return (this.loop && this.buf && this.buf.duration > 0) ? t % this.buf.duration : t;
    },
    set: function (v) { if (this.mode === 'el' && this.el) { try { this.el.currentTime = v; } catch (err) { /* 無視 */ } } }
  });

  function makeAudio(src, loop) {
    return new Snd(src, loop);
  }
  const startBgm = makeAudio('./Start/Start.mp3');
  const keepBgm = makeAudio('./Start/Keep.mp3'); // 2回目以降のスタート画面で流す
  const rushBgm = makeAudio('./Rush/UnravelRemix.mp3', true);
  const resultBgm = makeAudio('./Result/Result.mp3');
  const rizeBgm = makeAudio('./Rize/Rize.mp3');
  const bonusBgm = makeAudio('./Bonus/3000.mp3');
  // 6000発演出の音（無い間は鳴らないだけ）
  const break1Bgm = makeAudio('./Bonus/Rize_Break1.mp3');
  const break2Bgm = makeAudio('./Bonus/Rize_Break2.mp3');
  const break3Bgm = makeAudio('./Bonus/Rize_Break3.mp3');
  const bgm6000 = makeAudio('./Bonus/6000.mp3');
  function stopBigAudio() {
    [break1Bgm, break2Bgm, break3Bgm, bgm6000].forEach(stopAudio);
  }
  // 残りが減った時の声：残り4→4.mp3 … 残り0→LAST.mp3
  const countVoices = {
    4: makeAudio('./CountVoice/4.mp3'),
    3: makeAudio('./CountVoice/3.mp3'),
    2: makeAudio('./CountVoice/2.mp3'),
    1: makeAudio('./CountVoice/1.mp3'),
    0: makeAudio('./CountVoice/LAST.mp3')
  };
  let pendingRushAudio = false;
  let pendingResultAudio = false;

  function stopAudio(a) {
    try { a.pause(); a.currentTime = 0; } catch (err) { /* 無視 */ }
  }
  function playAudio(a) {
    try { a.currentTime = 0; } catch (err) { /* 無視 */ }
    const p = a.play();
    if (p && p.catch) p.catch(() => {});
    return p;
  }
  function stopCountVoices() {
    Object.keys(countVoices).forEach((k) => stopAudio(countVoices[k]));
  }
  function playCountVoice(n) {
    const a = countVoices[n];
    if (!a) return;
    stopCountVoices();
    playAudio(a);
  }
  // 音の長さ（読めていなければ予備の値）
  function lengthOf(a, fallback) {
    return (a.duration && isFinite(a.duration) && a.duration > 0.5) ? a.duration : fallback;
  }
  // iPhone(Safari)対策：タップした瞬間に、あとで流す音の再生許可をまとめて取っておく
  function primeAudio(list) {
    unlockAudioCtx();
    list.forEach((a) => a.prime());
  }
  // Web Audio の解錠：タップのたびに呼ぶ（タブから戻った後・電話などで止まった後も復活する）
  function unlockAudioCtx() {
    if (!actx) return;
    try {
      if (navigator.audioSession && navigator.audioSession.type !== 'ambient') navigator.audioSession.type = 'ambient';
    } catch (err) { /* 無視 */ }
    try {
      if (actx.state !== 'running') actx.resume();
      const b = actx.createBuffer(1, 1, 22050);
      const src = actx.createBufferSource();
      src.buffer = b;
      src.connect(actx.destination);
      src.start(0);
    } catch (err) { /* 無視 */ }
  }

  // 画像を先に開いて（デコードして）おく
  const warmCv = document.createElement('canvas');
  warmCv.width = 8;
  warmCv.height = 8;
  const warmCtx = warmCv.getContext('2d');
  function warmImages() {
    const list = [fxImgs.face, fxImgs.line, fxImgs.eye, fxImgs.bonus, fxImgs.stock, fxImgs.kFace, fxImgs.kFaceDark, fxImgs.kHand,
      lcdImgs.intro, lcdImgs.rush, lcdImgs.result];
    for (let n = 1; n <= 8; n++) list.push(fxImgs.nums[n]);
    BIG_IMGS.forEach((name) => list.push(fxImgs.big[name]));
    list.forEach((img) => {
      if (!img) return;
      try {
        if (img.decode) img.decode().catch(() => {});
        if (warmCtx) warmCtx.drawImage(img, 0, 0, 8, 8);
      } catch (err) { /* 無視 */ }
    });
  }

  const titleEl = document.getElementById('title');
  const startBtn = document.getElementById('startBtn');
  const fireBtnEl = document.getElementById('fireBtn');
  const retryBtn = document.getElementById('retryBtn');
  const toTitleBtn = document.getElementById('toTitleBtn'); // v0.30：リザルトの「終了」（タイトルへ）
  let retryTimer = null;

  function currentLcdImage() {
    if (game.phase === 'intro') return lcdImgs.intro;
    if (game.phase === 'rush') return lcdImgs.rush;
    if (game.phase === 'result') return lcdImgs.result;
    return null; // rize / bonus は演出側で描く
  }

  /* スタート画面（Start.png + Start.mp3）→ 終わったらラッシュ */
  let introToken = 0;
  let introEarly = false; // Unravel を先に流し始めたか
  let introBgm = startBgm; // いまのスタート画面で流している音（1回目 Start.mp3 / 2回目から Keep.mp3）
  function startIntro() {
    game.phase = 'intro';
    introToken++;
    introEarly = false;
    const my = introToken;
    rush.remaining = ST_SPINS;
    rush.shown = ST_SPINS;
    rush.busy = false;
    rush.ending = false;
    rush.cool = 0;
    rush.introCount++;
    fireBtnEl.disabled = true;
    stopFire();
    raiseHand(); // 落ちていた手は、スタート画面で上に戻す
    const finish = () => {
      if (my !== introToken || game.phase !== 'intro') return;
      beginRush();
    };
    introBgm = rush.introCount <= 1 ? startBgm : keepBgm;
    introBgm.onended = finish;
    introBgm.onerror = () => setTimeout(finish, 2500);
    const sp = playAudio(introBgm);
    if (sp && sp.catch) sp.catch(() => setTimeout(finish, 2500));
    // 念のため：曲の長さ＋1秒たっても進まない時はラッシュへ
    setTimeout(finish, (lengthOf(introBgm, 3) + 1.2) * 1000);
  }

  function beginRush() {
    if (game.phase !== 'intro') return;
    game.phase = 'rush';
    rush.remaining = ST_SPINS;
    rush.shown = ST_SPINS;
    rush.busy = false;
    rush.cool = 0;
    rush.reels = FIRST_REELS.slice(); // v0.25：RUSH が始まる時は 3 7 5（前はランダム）
    rush.prevReels = rush.reels.slice();
    rush.pop = 1;
    if (rushBgm.paused) { // 先に流れ始めていれば、そのまま続ける
      const p = playAudio(rushBgm);
      if (p && p.catch) p.catch(() => { pendingRushAudio = true; });
    }
    fireBtnEl.disabled = false;
  }

  function beginIntro() {
    if (game.phase !== 'title') return;
    resetRun();
    rush.debugRun = debug.on; // デバッグONで始めたら、この回は最高記録を更新しない
    closeSettings();
    titleEl.classList.add('hide');
    fireBtnEl.classList.remove('hide');
    retryBtn.classList.add('hide');
    if (toTitleBtn) toTitleBtn.classList.add('hide');

    // 演出で使う画像を先に開いておく（初めて表示する瞬間のカクつき防止）
    warmImages();
    invalidateBoardLayers();
    // iPhone(Safari)対策：このあと流す音の許可を、ここで全部取る
    primeAudio([rushBgm, resultBgm, rizeBgm, bonusBgm, break1Bgm, break2Bgm, break3Bgm, bgm6000, keepBgm].concat(Object.keys(countVoices).map((k) => countVoices[k])));
    startIntro();
  }

  /* ヘソに入賞した時の抽選 */
  function onHeso() {
    if (game.phase !== 'rush' || rush.busy || rush.ending) return; // Stock 中は何も起きない
    if (rush.cool > 0) return; // Stock が消えて1秒たつまでも何も起きない（残りは減らない）
    if (rush.remaining <= 0) return;
    rush.spins++;

    let hit;
    if (rush.forceNext === 'hit') hit = true;
    else if (rush.forceNext === 'miss') hit = false;
    else if (rush.debugRun && debug.hitOn && rush.remaining === debug.hitAt) hit = true; // デバッグ：残り○で当選
    else hit = Math.random() < RUSH_PROB;
    rush.forceNext = null;

    if (hit) {
      // 6000発に昇格するかは、ここで先に決める（デバッグ「6000発当選」なら必ず）
      rush.big = (rush.debugRun && debug.big) || Math.random() < BIG_PROB;
      beginRize();
      return;
    }

    // 外れ：残り -1 → 音声 → 正面に大きい数字 → 図柄が落ちる → Stock が消える
    rush.remaining -= 1;
    rush.shown = rush.remaining;
    rush.pop = 1;
    rush.busy = true;
    rush.seqT = 0;
    rush.seqLast = rush.remaining <= 0;
    rush.prevReels = rush.reels.slice();
    rush.reels = randomReels();
    playCountVoice(rush.remaining);
    if (rush.seqLast) {
      fireBtnEl.disabled = true;
      stopFire();
    }
  }

  /* リゼ襲来：UnravelRemix を即停止 → Rize.mp3 ＋ 閃光・暗転・目・リゼ */
  function beginRize() {
    game.phase = 'rize';
    rush.bonus++;
    rush.busy = false;
    pendingRushAudio = false;
    stopAudio(rushBgm);
    stopCountVoices();
    stopFire();
    fireBtnEl.disabled = true;
    rush.rizeT = 0;
    rush.rizeTaps = 0;
    rush.rizeDur = lengthOf(rizeBgm, RIZE_FALLBACK);
    fxSparks.length = 0;
    fxBubbles.length = 0;
    playAudio(rizeBgm);
    tintQueue = rizeLayerList(); // 暗転の間に色付け画像を作っておく
  }

  /* 3000.png ＋ 3000.mp3 → 終わったらスタート画面へ */
  function beginBonus() {
    game.phase = 'bonus';
    rush.rizeTaps = 0; // v0.28：リゼをスキップした時のタップ数を持ち越さない（6000 のスキップの数え直し）
    rush.rizeTapAt = -10;
    // 確認用：③ Rize_Break3 の演出だけを見る（出玉はいつもの +3000）
    rush.rbTest = RAINBOW_TEST || (rush.debugRun && debug.rb);
    if (rush.rbTest) rush.big = false;
    rush.total += rush.big ? PAYOUT_BIG : PAYOUT; // 6000発に昇格した時は +6000（BONUS の回数は +1 のまま）
    rush.bonusT = 0;
    rush.bigT = -1;
    rush.bigStage = 0;
    rush.stageT = 0;
    rush.stageLen = 0;
    rush.rbStop = -1;
    glassFx.length = 0;
    rush.bonusDur = lengthOf(bonusBgm, BONUS_FALLBACK);
    if (rush.rbTest) rush.big = true; // ここからは 6000発演出の ③ として動かす
    yaku.dropped = false;
    fxSparks.length = 0;
    fxBubbles.length = 0;
    stopAudio(rizeBgm);
    playAudio(bonusBgm);
    clearTintCache(); // リゼ演出の色付け画像はもう使わないので捨てる
  }

  // 最高記録（最高出玉・連チャン最高）。保存データが壊れていても 0 から始める
  function loadRecord() {
    let rec = { total: 0, bonus: 0 };
    try {
      const o = JSON.parse(localStorage.getItem(REC_KEY) || 'null');
      if (o && isFinite(o.total) && o.total > 0) rec.total = Math.floor(o.total);
      if (o && isFinite(o.bonus) && o.bonus > 0) rec.bonus = Math.floor(o.bonus);
    } catch (err) { rec = { total: 0, bonus: 0 }; }
    return rec;
  }
  function saveRecord() {
    if (rush.debugRun) return; // デバッグモードの回は記録しない
    const rec = loadRecord();
    if (rush.total > rec.total) rec.total = rush.total;
    if (rush.bonus > rec.bonus) rec.bonus = rush.bonus;
    try { localStorage.setItem(REC_KEY, JSON.stringify(rec)); } catch (err) { /* 保存できなくても動く */ }
  }
  function showRecord() {
    const rec = loadRecord();
    const a = document.getElementById('recTotal'), b = document.getElementById('recBonus');
    if (a) a.textContent = rec.total.toLocaleString('en-US');
    if (b) b.textContent = String(rec.bonus);
  }
  showRecord();

  function beginResult(forced) {
    // v0.28：🚪 で終了する時（forced）は、スタート画面（intro）からでも結果画面へ進める
    if (game.phase !== 'rush' && !(forced && game.phase === 'intro')) return;
    if (game.phase === 'intro') { introToken++; stopAudio(startBgm); stopAudio(keepBgm); }
    saveRecord();               // デバッグ ON の回は、saveRecord の中で記録しない
    game.phase = 'result';
    stockFx.length = 0;
    state.flashes = [];
    closeExitPanel();
    rush.ending = false;
    rush.busy = false;
    pendingRushAudio = false;
    stopAudio(rushBgm);        // UnravelRemix を強制終了
    stopCountVoices();
    state.balls = [];
    stopFire();
    fireBtnEl.disabled = true;
    fireBtnEl.classList.add('hide');
    rush.shownTotal = rush.total;

    const p = playAudio(resultBgm);
    if (p && p.catch) p.catch(() => { pendingResultAudio = true; });

    // 押し間違い防止：少し待ってから「もう一度」を出す
    retryBtn.classList.remove('hide');
    retryBtn.classList.add('wait');
    if (toTitleBtn) { toTitleBtn.classList.remove('hide'); toTitleBtn.classList.add('wait'); }
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = setTimeout(() => {
      retryBtn.classList.remove('wait');
      if (toTitleBtn) toTitleBtn.classList.remove('wait');
    }, RETRY_DELAY_MS);
  }

  // v0.28：「もう一度」はタイトルに戻らず、そのまま最初から再プレイ（出玉・当たり回数は 0 に戻る。デバッグ設定はそのまま）
  function backToTitle() {
    if (game.phase !== 'result') return;
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
    stopAudio(resultBgm);
    pendingResultAudio = false;
    introToken++;
    resetRun();
    game.phase = 'title'; // beginIntro が 'title' から始まる作りなので、一度だけ戻してすぐ始める
    retryBtn.classList.add('hide');
    retryBtn.classList.remove('wait');
    if (toTitleBtn) { toTitleBtn.classList.add('hide'); toTitleBtn.classList.remove('wait'); }
    fireBtnEl.classList.remove('hide');
    fireBtnEl.disabled = true;
    showRecord();
    beginIntro();
  }

  // v0.30：リザルトの「終了」ボタン：タイトル画面に戻る（最高記録の表示を更新して、START から遊び直せる）
  function goTitle() {
    if (game.phase !== 'result') return;
    if (toTitleBtn && toTitleBtn.classList.contains('wait')) return;
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
    stopAudio(resultBgm);
    pendingResultAudio = false;
    introToken++;
    resetRun();
    game.phase = 'title';
    retryBtn.classList.add('hide');
    retryBtn.classList.remove('wait');
    if (toTitleBtn) { toTitleBtn.classList.add('hide'); toTitleBtn.classList.remove('wait'); }
    fireBtnEl.classList.remove('hide');
    fireBtnEl.disabled = true;
    invalidateBoardLayers();
    showRecord();
    titleEl.classList.remove('hide'); // タイトルをふわっと表示
  }

  /* ========= 🚪 ゲーム終了（タイトルの ⚙️ と同じ場所。スタート画面とラッシュ中だけ押せる） ========= */
  const exitBtn = document.getElementById('exitBtn');
  const exitPanel = document.getElementById('exitPanel');
  const exitYes = document.getElementById('exitYes');
  const exitNo = document.getElementById('exitNo');
  function exitAllowed() { return game.phase === 'intro' || game.phase === 'rush'; }
  function closeExitPanel() { if (exitPanel) exitPanel.classList.add('hide'); }
  function updateExitBtn() {
    if (!exitBtn) return;
    const ok = exitAllowed();
    if (exitBtn.classList.contains('hide') === ok) exitBtn.classList.toggle('hide', !ok);
    if (!ok) closeExitPanel(); // 演出が始まったら、ポップアップも閉じる
  }
  if (exitBtn) exitBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (exitAllowed() && exitPanel) exitPanel.classList.remove('hide');
  });
  if (exitNo) exitNo.addEventListener('click', (e) => { e.stopPropagation(); closeExitPanel(); });
  if (exitYes) exitYes.addEventListener('click', (e) => {
    e.stopPropagation();
    closeExitPanel();
    if (exitAllowed()) beginResult(true); // BGM を止めて、結果画面 ＋ Result.mp3
  });
  if (exitPanel) exitPanel.addEventListener('click', (e) => { if (e.target === exitPanel) closeExitPanel(); });

  // v0.27：リゼのスキップ（液晶を連続 3 回タップ）
  const RIZE_TAP_NEED = 3;   // 何回でスキップか
  const RIZE_TAP_GAP = 0.5;  // 連続とみなすタップの間隔（秒）
  // タップした場所が液晶の中か（画面の座標 → 盤面の座標に直して LCD と比べる）
  function tapInLcd(e) {
    if (!e || typeof e.clientX !== 'number') return false;
    const r = canvas.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    const x = (e.clientX - r.left) * (W / r.width);  // 盤面の座標（750×1334）に直す。canvas.width は画面の解像度で変わるので使わない
    const y = (e.clientY - r.top) * (H / r.height);
    return x >= LCD.x && x <= LCD.x + LCD.w && y >= LCD.y && y <= LCD.y + LCD.h;
  }

  // v0.28：6000.png まで飛ばす。役物は待機の位置にすぐ戻し、虹色・ガラス・音は止めて、6000.mp3 から始める
  function skipTo6000() {
    rush.rizeTaps = 0;
    rush.rizeTapAt = -10;
    stopRainbow();
    glassFx.length = 0;
    resetYaku();
    enterBig(4); // 4 の中で今の音（Rize_Break1〜3）を止めて、6000.mp3 を鳴らす
  }

  startBtn.addEventListener('click', beginIntro);
  retryBtn.addEventListener('click', backToTitle);
  if (toTitleBtn) toTitleBtn.addEventListener('click', goTitle);

  // 音が止められていた場合は、次のタップで再生する
  ['touchend', 'pointerup', 'click'].forEach((ev) => {
    document.addEventListener(ev, unlockAudioCtx, true);
  });
  document.addEventListener('pointerdown', (e) => {
    unlockAudioCtx();
    if (e && e.target && e.target.closest && e.target.closest('#soundBtn')) return; // 🔊 ボタンは別あつかい
    // v0.27：リゼ襲来中に「液晶の中」を連続で 3 回タップ → 3000 へスキップ（表示はなし）
    //  前のタップから RIZE_TAP_GAP 秒より空いたら、1 回目から数え直す。液晶の外のタップは数えない
    if (game.phase === 'rize') {
      if (!tapInLcd(e)) return;
      const now = performance.now() / 1000;
      if (now - rush.rizeTapAt > RIZE_TAP_GAP) rush.rizeTaps = 0;
      rush.rizeTapAt = now;
      rush.rizeTaps++;
      if (rush.rizeTaps >= RIZE_TAP_NEED) beginBonus();
      return;
    }
    // v0.28：6000発演出で、1 回目の手が落ちた後（Rize_Break1 以降）は、液晶を連続 3 回タップで 6000.png までスキップ
    if (game.phase === 'bonus' && rush.big && !rush.rbTest && rush.bigStage >= 1 && rush.bigStage <= 3) {
      if (!tapInLcd(e)) return;
      const now = performance.now() / 1000;
      if (now - rush.rizeTapAt > RIZE_TAP_GAP) rush.rizeTaps = 0;
      rush.rizeTapAt = now;
      rush.rizeTaps++;
      if (rush.rizeTaps >= RIZE_TAP_NEED) skipTo6000();
      return;
    }
    if (pendingRushAudio && game.phase === 'rush') {
      const p = rushBgm.play();
      if (p && p.then) p.then(() => { pendingRushAudio = false; }).catch(() => {});
    }
    if (pendingResultAudio && game.phase === 'result') {
      pendingResultAudio = false;
      const p = resultBgm.play();
      if (p && p.catch) p.catch(() => {});
    }
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      // 別タブ・ホームに移ったら、音も止める（戻ったらその続きから）
      if (actx && actx.state === 'running') { try { actx.suspend(); } catch (err) { /* 無視 */ } }
      return;
    }
    unlockAudioCtx();
    if (game.phase === 'rush' && rushBgm.paused) {
      const p = rushBgm.play();
      if (p && p.catch) p.catch(() => { pendingRushAudio = true; });
    }
  });
  window.addEventListener('pageshow', unlockAudioCtx);
  if (actx) actx.onstatechange = () => { /* 止まった後は、次のタップで unlockAudioCtx が再開する */ };

  /* ========= 画面サイズ合わせ ========= */
  const canvas = document.getElementById('board');
  const ctx = canvas.getContext('2d');
  const wrap = document.getElementById('wrap');
  const stage = document.getElementById('stage');
  let scale = 1;

  function resize() {
    const r = stage.getBoundingClientRect();
    const availW = Math.max(100, r.width);
    const availH = Math.max(100, r.height);
    const u = Math.min(availW / W, availH / H);
    wrap.style.setProperty('--u', u + 'px');
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cw = Math.max(1, Math.round(W * u * dpr));
    const ch = Math.max(1, Math.round(H * u * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    scale = cw / W;
  }
  // v0.28：画面を回した後のタップ位置のズレ対策（iPhone）
  //  回した直後は、画面の大きさ・ページのずれ・拡大率が古いまま残ることがある。
  //  そこで ① ページを一番上に戻す ② 強制的にレイアウトを計算し直す ③ viewport を一度入れ直す
  //  ④ サイズを測り直す、を回転の直後と少し後（落ち着いてから）に何度かやる。
  const vpMeta = document.querySelector('meta[name="viewport"]');
  const vpContent = vpMeta ? vpMeta.getAttribute('content') : '';
  function refreshLayout() {
    try { window.scrollTo(0, 0); } catch (err) { /* 無視 */ }
    void stage.offsetHeight; // レイアウトを強制的に計算し直す
    resize();
  }
  function resetViewportMeta() {
    if (!vpMeta || !vpContent) return;
    vpMeta.setAttribute('content', vpContent.replace('maximum-scale=1', 'maximum-scale=1.01'));
    setTimeout(() => { vpMeta.setAttribute('content', vpContent); refreshLayout(); }, 60);
  }
  let layoutTimers = [];
  function settleLayout(withMeta) {
    layoutTimers.forEach(clearTimeout);
    layoutTimers = [];
    refreshLayout();
    [60, 200, 450, 800, 1400].forEach((ms) => layoutTimers.push(setTimeout(refreshLayout, ms)));
    if (withMeta) layoutTimers.push(setTimeout(resetViewportMeta, 120));
  }
  window.addEventListener('resize', () => settleLayout(false));
  window.addEventListener('orientationchange', () => settleLayout(true));
  window.addEventListener('pageshow', () => settleLayout(false));
  window.addEventListener('scroll', () => { if (window.scrollX || window.scrollY) { try { window.scrollTo(0, 0); } catch (err) { /* 無視 */ } } });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', refreshLayout);
    window.visualViewport.addEventListener('scroll', () => { refreshLayout(); });
  }
  resize();

  /* ========= 発射 ========= */
  let lastFire = 0;
  function fire() {
    if (game.phase !== 'rush') return;
    const now = performance.now();
    if (now - lastFire < MIN_GAP_MS) return;
    if (state.balls.length >= MAX_BALLS) return;
    lastFire = now;
    const power = LAUNCH_SPEED * (1 + (Math.random() - 0.5) * 0.04);
    const ang = (Math.random() - 0.5) * 0.03;
    const c = Math.cos(ang), s = Math.sin(ang);
    const dx = launchDir[0] * c - launchDir[1] * s;
    const dy = launchDir[0] * s + launchDir[1] * c;
    state.balls.push({
      x: launchPos[0], y: launchPos[1],
      vx: dx * power, vy: dy * power,
      scored: false, still: 0, dead: false
    });
    state.fired++;
  }

  /* ========= 物理 ========= */
  function stepBall(b, dt) {
    b.vy += GRAVITY * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    let contact = false;
    const R = BALL_R;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (b.x < s.minX || b.x > s.maxX || b.y < s.minY || b.y > s.maxY) continue;
      const ex = s.x2 - s.x1, ey = s.y2 - s.y1;
      const len2 = ex * ex + ey * ey;
      let t = len2 > 0 ? ((b.x - s.x1) * ex + (b.y - s.y1) * ey) / len2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = s.x1 + ex * t, cy = s.y1 + ey * t;
      const dx = b.x - cx, dy = b.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 < R * R) {
        const d = Math.sqrt(d2) || 1e-6;
        const nx = dx / d, ny = dy / d;
        b.x += nx * (R - d);
        b.y += ny * (R - d);
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= (1 + RESTITUTION) * vn * nx;
          b.vy -= (1 + RESTITUTION) * vn * ny;
          contact = true;
        }
      }
    }
    if (contact) {
      const f = Math.exp(-FRICTION * dt);
      b.vx *= f;
      b.vy *= f;
    }
  }

  function update(dt) {
    if (dt > 1 / 20) dt = 1 / 20;
    const n = Math.max(1, Math.ceil(dt / SUBSTEP));
    const h = dt / n;
    for (const b of state.balls) {
      const prevY = b.y;
      for (let k = 0; k < n; k++) {
        stepBall(b, h);
        if (!b.scored && prevY < SENSOR.y && b.y >= SENSOR.y && b.x > SENSOR.x1 && b.x < SENSOR.x2) {
          b.scored = true;
          state.scored++;
          state.flashes.push({ x: (SENSOR.x1 + SENSOR.x2) / 2, y: SENSOR.y, t: 0 });
          onHeso();
        }
      }
      const sp = Math.hypot(b.vx, b.vy);
      b.still = sp < 25 ? b.still + dt : 0;
      if (b.still > 2.5 || b.y > BOARD_H + 40 || b.x < -40 || b.x > W + 40 || b.y < -80) b.dead = true;
    }
    state.balls = state.balls.filter((b) => !b.dead);
    for (const f of state.flashes) f.t += dt;
    state.flashes = state.flashes.filter((f) => f.t < 0.6);
    updateRush(dt);
    updateYaku(dt);
  }

  function updateRush(dt) {
    if (game.phase === 'rush') {
      // 外れの流れ（Stock が消えるまで）
      if (rush.busy) {
        rush.seqT += dt;
        if (rush.seqT >= STOCK_OFF) {
          rush.busy = false;
          rush.cool = rush.seqLast ? 0 : STOCK_COOL; // ここから0.5秒は入賞しても抽選しない
          spawnStockFx();
          if (rush.seqLast) {
            // 残り0：Stock が消えてから 1.5秒後にリザルト
            rush.ending = true;
            rush.endTimer = RESULT_DELAY;
          }
        }
      }
      if (rush.cool > 0) rush.cool = Math.max(0, rush.cool - dt);
      if (rush.ending) {
        rush.endTimer -= dt;
        if (rush.endTimer <= 0) beginResult();
      }
      // 出玉のカウントアップ（3000発を約0.8秒で数える）
      if (rush.shownTotal < rush.total) {
        rush.shownTotal = Math.min(rush.total, rush.shownTotal + (PAYOUT / 0.8) * dt);
      }
    } else if (game.phase === 'intro') {
      // Start.mp3（2回目からは Keep.mp3）が終わる 0.5秒前に UnravelRemix だけ先に流す（画面は Start.png のまま）
      if (!introEarly && !introBgm.paused) {
        const d = introBgm.duration;
        if (d && isFinite(d) && introBgm.currentTime >= d - INTRO_EARLY) {
          introEarly = true;
          const p = playAudio(rushBgm);
          if (p && p.catch) p.catch(() => { pendingRushAudio = true; });
        }
      }
    } else if (game.phase === 'rize') {
      rush.rizeT += dt;
      if (rush.rizeT > 0.45) warmTints(); // 閃光が終わってから作り始める
      spawnFxSparks(dt);
      spawnFxBubbles(dt);
      if (rush.rizeT >= rush.rizeDur) beginBonus();
    } else if (game.phase === 'bonus') {
      rush.bonusT += dt;
      // キラキラは 3000（手が落ちる前）と 6000 の画面だけ
      if (!rush.big || (rush.bigStage === 0) || rush.bigStage === 4) spawnFxSparks(dt);
      if (rush.big) {
        // 6000発演出（3000 → 4000 → 5000 → 6000）
        updateBig(dt);
      } else if (HAND_TEST && !yaku.dropped && rush.bonusT >= HAND_DROP_AT) {
        // 確認用：3000 の画面の途中で手を落とす
        yaku.dropped = true;
        dropHand();
      }
      updateGlass(dt);
      if (game.phase === 'bonus' && !rush.big && rush.bonusT >= rush.bonusDur) finishBonus();
    }
    rush.pop = Math.max(0, rush.pop - dt / 0.25);

    // キラキラの更新（リゼ演出・3000 画面用）
    for (let i = stockFx.length - 1; i >= 0; i--) {
      stockFx[i].t += dt;
      if (stockFx[i].t >= stockFx[i].delay + stockFx[i].life) stockFx.splice(i, 1);
    }
    for (const s of fxSparks) s.t += dt;
    for (let i = fxSparks.length - 1; i >= 0; i--) {
      if (fxSparks[i].t >= fxSparks[i].life) fxSparks.splice(i, 1);
    }
    for (const b of fxBubbles) b.t += dt;
    for (let i = fxBubbles.length - 1; i >= 0; i--) {
      if (fxBubbles[i].t >= fxBubbles[i].life) fxBubbles.splice(i, 1);
    }
  }

  /* ========= 描画 ========= */
  function polyPath(c, pts) {
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  }

  const railBand = outerWall.concat(innerWall.slice().reverse());

  /* ========= 液晶の上に重ねる数字 ========= */
  // 位置は液晶の左上からの距離（素材 1120×840 の半分の座標）
  const OVL = {
    remain: { x: 98.5, y: 373.5, size: 43 },           // Rush.png「残り」枠の空きの真ん中
    total: { right: 520, base: 386, size: 66, minLeft: 340 }, // TOTAL の右下（右そろえ）※前は size 76
    resBonus: { x: 440, base: 205, size: 50 },          // Result.png「BONUS ×」の右
    resPt: { right: 362, base: 287, size: 50, left: 150 } // Result.png「pt」の左（右そろえ）
  };
  // 実機に近い太いセリフ体（Times系の太字 → なければ明朝の太字）
  const NUM_FONT = '"Times New Roman", Times, "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "HGS明朝E", "Noto Serif JP", serif';
  function numFont(size) { return '700 ' + size + 'px ' + NUM_FONT; }

  // 文字の見た目の大きさ（ブラウザで値が取れない時の予備つき）
  function glyphBox(c, text, size) {
    const m = c.measureText(text);
    const asc = m.actualBoundingBoxAscent || size * 0.68;
    const desc = m.actualBoundingBoxDescent || 0;
    const left = m.actualBoundingBoxLeft !== undefined ? m.actualBoundingBoxLeft : 0;
    const right = m.actualBoundingBoxRight !== undefined ? m.actualBoundingBoxRight : m.width;
    return { w: m.width, asc, desc, left, right };
  }

  // ぼかし（影）付きの文字は重いので、1回だけ裏のキャンバスに描いて使い回す
  const spriteCache = new Map();
  function getSprite(key, halfW, halfH, paint) {
    const S = scale;
    const k = key + '@' + S.toFixed(4);
    let sp = spriteCache.get(k);
    if (sp) return sp;
    if (spriteCache.size > 60) { spriteCache.forEach((v) => { v.cv.width = 0; v.cv.height = 0; }); spriteCache.clear(); }
    const pw = Math.ceil(halfW * 2 * S), ph = Math.ceil(halfH * 2 * S);
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, pw);
    cv.height = Math.max(1, ph);
    const c = cv.getContext('2d');
    if (!c) return null;
    c.setTransform(S, 0, 0, S, pw / 2, ph / 2); // 真ん中が (0,0)
    paint(c);
    sp = { cv: cv, w: pw / S, h: ph / S };
    spriteCache.set(k, sp);
    return sp;
  }
  // 作り置きを (cx, cy) を中心に貼る（画面の点にそろえて、にじまないように）
  function drawSprite(sp, cx, cy, alpha) {
    const S = scale;
    const x = Math.round((cx - sp.w / 2) * S) / S;
    const y = Math.round((cy - sp.h / 2) * S) / S;
    if (alpha !== undefined && alpha < 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(sp.cv, x, y, sp.w, sp.h);
      ctx.restore();
    } else {
      ctx.drawImage(sp.cv, x, y, sp.w, sp.h);
    }
  }

  // 残りの数字（白・黒フチ・ど真ん中）
  function drawRemain() {
    const text0 = String(Math.max(0, rush.shown));
    const size0 = OVL.remain.size;
    const sp = getSprite('remain|' + text0 + '|' + size0, size0 * 0.8 + 24, size0 * 0.6 + 24, paintRemain);
    if (sp) { drawSprite(sp, LCD.x + OVL.remain.x, LCD.y + OVL.remain.y); return; }
    drawRemainDirect();
  }
  function paintRemain(c) {
    const text = String(Math.max(0, rush.shown));
    paintRemainText(c, text);
  }
  function drawRemainDirect() {
    ctx.save();
    ctx.translate(LCD.x + OVL.remain.x, LCD.y + OVL.remain.y);
    paintRemainText(ctx, String(Math.max(0, rush.shown)));
    ctx.restore();
  }
  // (0,0) を中心に、残りの数字を描く
  function paintRemainText(ctx, text) {
    ctx.save();
    ctx.font = numFont(OVL.remain.size);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const g = glyphBox(ctx, text, OVL.remain.size);
    const bx = (g.left - g.right) / 2; // 文字の左右の真ん中を中心に
    const by = (g.asc - g.desc) / 2;   // 文字の上下の真ん中を中心に
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 7;
    ctx.strokeStyle = '#12070e';
    ctx.lineWidth = 7;
    ctx.strokeText(text, bx, by);
    ctx.shadowBlur = 0;
    const gr = ctx.createLinearGradient(0, by - g.asc, 0, by + g.desc);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.55, '#ffffff');
    gr.addColorStop(1, '#d9dde6');
    ctx.fillStyle = gr;
    ctx.fillText(text, bx, by);
    ctx.restore();
  }

  // 金の数字（裏のキャンバスで作ってから貼る）。右そろえ：right が数字の右端
  const goldCanvas = document.createElement('canvas');
  const gctx = goldCanvas.getContext('2d');

  function drawGoldNumber(text, right, base, size, minLeft, t) {
    ctx.font = numFont(size);
    let w = ctx.measureText(text).width;
    if (w > right - minLeft) { // はみ出す時は小さくする
      size = size * (right - minLeft) / w;
      ctx.font = numFont(size);
      w = ctx.measureText(text).width;
    }
    const x = right - w;
    const pad = 14;
    const asc = size * 0.74, desc = size * 0.06;
    const bw = w + pad * 2, bh = asc + desc + pad * 2;
    const S = scale;
    const pw = Math.ceil(bw * S), ph = Math.ceil(bh * S);
    if (goldCanvas.width < pw) goldCanvas.width = pw;
    if (goldCanvas.height < ph) goldCanvas.height = ph;
    const g = gctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, goldCanvas.width, goldCanvas.height);
    g.setTransform(S, 0, 0, S, 0, 0);
    g.font = numFont(size);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    const ox = pad, oy = pad + asc;

    // こげ茶のフチ
    g.strokeStyle = '#2b1300';
    g.lineWidth = Math.max(4, size * 0.14);
    g.strokeText(text, ox, oy);
    // 金のグラデーション（真ん中の濃い帯が、ゆっくり上下にゆれる）
    const m = 0.5 + 0.035 * Math.sin(t * 0.9);
    const gr = g.createLinearGradient(0, oy - asc, 0, oy + desc);
    gr.addColorStop(0, '#fffbe0');
    gr.addColorStop(0.2, '#ffe27a');
    gr.addColorStop(m - 0.03, '#e0a21c');
    gr.addColorStop(m + 0.03, '#b8730a');
    gr.addColorStop(0.76, '#ffd659');
    gr.addColorStop(1, '#8a5206');
    g.fillStyle = gr;
    g.fillText(text, ox, oy);
    // 細いハイライトのフチ
    g.strokeStyle = 'rgba(255,246,206,0.85)';
    g.lineWidth = Math.max(1, size * 0.025);
    g.strokeText(text, ox, oy);

    // ゆっくり光沢が横切る（文字の上だけ。4.5秒に1回、残りは少し休む）
    g.globalCompositeOperation = 'source-atop';
    const period = 4.5;
    const k = (t % period) / period;
    const e = Math.min(1, k / 0.7);
    const eased = e * e * (3 - 2 * e);
    const bandW = bw * 0.55;
    const sx = -bandW + eased * (bw + bandW * 2);
    const sg = g.createLinearGradient(sx - bandW / 2, 0, sx + bandW / 2, bh * 0.6);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, 'rgba(255,255,235,0.7)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sg;
    g.fillRect(0, 0, bw, bh);
    g.globalCompositeOperation = 'source-over';

    // 本体に貼る（金色のにじみ光つき）
    // にじみ光は文字の形が変わらない限り同じなので、作り置きを先に貼ってから本体を重ねる
    const dx = x - pad, dy = base - asc - pad;
    const glow = goldGlow(text, size, ox, oy, pw, ph, S);
    if (glow) {
      ctx.drawImage(glow.cv, dx - glow.m / S, dy - glow.m / S, glow.cv.width / S, glow.cv.height / S);
      ctx.drawImage(goldCanvas, 0, 0, pw, ph, dx, dy, pw / S, ph / S);
    } else {
      ctx.save();
      ctx.shadowColor = 'rgba(255,175,40,0.4)';
      ctx.shadowBlur = 8;
      ctx.drawImage(goldCanvas, 0, 0, pw, ph, dx, dy, pw / S, ph / S);
      ctx.restore();
    }
  }
  const goldGlowCache = { key: '', cv: null, m: 0 };
  function goldGlow(text, size, ox, oy, pw, ph, S) {
    const key = text + '|' + size.toFixed(3) + '|' + S.toFixed(4);
    if (goldGlowCache.key === key && goldGlowCache.cv) return goldGlowCache;
    const m = 24; // ぼかしのはみ出し分（画面の点の数）
    const cv = goldGlowCache.cv || document.createElement('canvas');
    cv.width = pw + m * 2;
    cv.height = ph + m * 2;
    const c = cv.getContext('2d');
    if (!c) return null;
    c.setTransform(S, 0, 0, S, m, m);
    c.font = numFont(size);
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.lineJoin = 'round';
    c.lineWidth = Math.max(4, size * 0.14);
    c.strokeStyle = '#000';
    c.fillStyle = '#000';
    // 文字の形に影だけを付ける
    c.shadowColor = 'rgba(255,175,40,0.4)';
    c.shadowBlur = 8;
    c.strokeText(text, ox, oy);
    c.fillText(text, ox, oy);
    c.shadowBlur = 0;
    c.shadowColor = 'rgba(0,0,0,0)';
    // 文字そのものは消して、まわりの光だけ残す（文字は上から本体が重なる）
    c.globalCompositeOperation = 'destination-out';
    c.strokeText(text, ox, oy);
    c.fillText(text, ox, oy);
    c.globalCompositeOperation = 'source-over';
    goldGlowCache.key = key;
    goldGlowCache.cv = cv;
    goldGlowCache.m = m;
    return goldGlowCache;
  }

  // リザルトの数字（黒い太いセリフ体＋うすい影）
  function drawResultText(text, x, base, size, align, minLeft) {
    ctx.save();
    ctx.font = numFont(size);
    let w = ctx.measureText(text).width;
    if (align === 'right' && minLeft !== undefined && x - w < minLeft) {
      size = size * (x - minLeft) / w;
      ctx.font = numFont(size);
    }
    if (align !== 'right' && x + w > LCD.x + LCD.w - 8) {
      size = size * (LCD.x + LCD.w - 8 - x) / w;
      ctx.font = numFont(size);
    }
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(40,40,40,0.45)';
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 3;
    ctx.shadowBlur = 3;
    ctx.fillStyle = '#121212';
    ctx.fillText(text, x, base);
    ctx.restore();
  }

  /* ========= 数字図柄（1〜8）・Stock・正面の大きい数字 ========= */
  // 位置は液晶の左上からの距離（素材 1120×840 の半分の座標）
  const REEL = { xs: [125, 280, 435], y: 190, w: 150, h: 200, size: 200, midScale: 1.07 }; // midScale：真ん中の数字だけ少し大きく（1 で同じ大きさ）
  const STOCK = { x: 281, bottom: 401, w: 74, h: 100 }; // Rush.png の紫の台の上（横幅を台と同じくらいに。前は w 50 / h 68）
  // 画像が無い間の、文字で代用する数字図柄の色（上・真ん中・下）
  const REEL_COLORS = {
    1: ['#eef6ff', '#7fb2ff', '#1d3f9e'],
    2: ['#efffef', '#6fe08a', '#11612c'],
    3: ['#fff2f2', '#ff5a5a', '#7a0d14'],
    4: ['#f7ecff', '#b98aff', '#4a1a8a'],
    5: ['#fff2f2', '#ff5a5a', '#7a0d14'],
    6: ['#eef6ff', '#7fb2ff', '#1d3f9e'],
    7: ['#fff7d0', '#ffc12a', '#a3200a'],
    8: ['#ecffff', '#6fe8ef', '#0f5c66']
  };

  function drawReel(n, cx, cy, alpha, sc) {
    if (alpha <= 0) return;
    if (sc && sc !== 1) { // 拡大して描く（中心はそのまま）
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sc, sc);
      drawReel(n, 0, 0, alpha);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    const img = fxImgs.nums[n];
    if (img) {
      ctx.drawImage(img, cx - REEL.w / 2, cy - REEL.h / 2, REEL.w, REEL.h);
      ctx.restore();
      return;
    }
    // 文字で代用（太いセリフ体＋金属っぽい色＋フチ）→ 作り置きを貼る
    ctx.restore();
    const sp = getSprite('reel|' + n, REEL.size * 0.5 + 50, REEL.size * 0.5 + 50, (c) => paintReelText(c, n, 0, 0));
    if (sp) { drawSprite(sp, cx, cy, Math.min(1, alpha)); return; }
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    paintReelText(ctx, n, cx, cy);
    ctx.restore();
  }
  function paintReelText(ctx, n, cx, cy) {
    ctx.save();
    const text = String(n);
    ctx.font = numFont(REEL.size);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const g = glyphBox(ctx, text, REEL.size);
    const bx = cx + (g.left - g.right) / 2;
    const by = cy + (g.asc - g.desc) / 2;
    const col = REEL_COLORS[n] || REEL_COLORS[1];
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = '#120812';
    ctx.lineWidth = 16;
    ctx.strokeText(text, bx, by);
    ctx.shadowBlur = 0;
    const gr = ctx.createLinearGradient(0, by - g.asc, 0, by + g.desc);
    gr.addColorStop(0, col[0]);
    gr.addColorStop(0.45, col[1]);
    gr.addColorStop(0.55, col[2]);
    gr.addColorStop(0.8, col[1]);
    gr.addColorStop(1, col[0]);
    ctx.fillStyle = gr;
    ctx.fillText(text, bx, by);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.strokeText(text, bx, by);
    ctx.restore();
  }

  function drawReels() {
    const cy = LCD.y + REEL.y;
    if (!rush.busy) {
      for (let i = 0; i < 3; i++) drawReel(rush.reels[i], LCD.x + REEL.xs[i], cy, 1, i === 1 ? REEL.midScale : 1);
      return;
    }
    const t = rush.seqT;
    // 前の図柄：下へ抜けながら消える
    if (t < 0.2) {
      const k = t / 0.2;
      for (let i = 0; i < 3; i++) drawReel(rush.prevReels[i], LCD.x + REEL.xs[i], cy + k * 40, 1 - k, i === 1 ? REEL.midScale : 1);
    }
    // 新しい図柄：左→真ん中→右の順に 0.1秒おきで、上から落ちてくる
    const startY = LCD.y - REEL.h;
    for (let i = 0; i < 3; i++) {
      const ds = MISS.countOut + i * MISS.dropGap;
      if (t < ds) continue;
      const p = Math.min(1, (t - ds) / MISS.fall);
      let y = startY + (cy - startY) * p * p;
      const after = t - ds - MISS.fall;
      if (after > 0 && after < 0.16) {
        const k = after / 0.16;
        y = cy - Math.sin(k * Math.PI) * 12 * (1 - k); // 止まる時に小さく跳ねる
      }
      drawReel(rush.reels[i], LCD.x + REEL.xs[i], y, 1, i === 1 ? REEL.midScale : 1);
    }
  }

  function drawStock(time) {
    if (!rush.busy) return;
    const k = Math.min(1, rush.seqT / 0.15);
    const s = 0.6 + 0.4 * k + Math.sin(k * Math.PI) * 0.15;
    const bob = Math.sin(time * 4) * 2;
    const cx = LCD.x + STOCK.x;
    const bottom = LCD.y + STOCK.bottom + bob;
    const w = STOCK.w * s, h = STOCK.h * s;
    ctx.save();
    ctx.globalAlpha = k;
    // 台の上の光
    const rg = ctx.createRadialGradient(cx, bottom, 0, cx, bottom, 40);
    rg.addColorStop(0, 'rgba(255,120,255,0.55)');
    rg.addColorStop(1, 'rgba(255,120,255,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(cx - 40, bottom - 40, 80, 80);
    if (fxImgs.stock) {
      ctx.drawImage(fxImgs.stock, cx - w / 2, bottom - h, w, h);
    } else {
      // 画像が無い時の代わり（赤い宝石）
      ctx.fillStyle = '#d8d8e8';
      ctx.strokeStyle = '#b0102a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, bottom - h);
      ctx.lineTo(cx + w / 2, bottom - h / 2);
      ctx.lineTo(cx, bottom);
      ctx.lineTo(cx - w / 2, bottom - h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Stock が消える：粒子にくずれて、上へ舞いながらフェードアウト
  const SF_COLS = 9, SF_ROWS = 12;
  function stockGeom(time) {
    return { cx: LCD.x + STOCK.x, bottom: LCD.y + STOCK.bottom + Math.sin(time * 4) * 2 };
  }
  function spawnStockFx() {
    stockFx.length = 0;
    const w = STOCK.w, h = STOCK.h;
    const g = stockGeom(performance.now() / 1000);
    for (let r = 0; r < SF_ROWS; r++) {
      for (let c = 0; c < SF_COLS; c++) {
        const x0 = g.cx - w / 2 + (c + 0.5) * w / SF_COLS;
        const y0 = g.bottom - h + (r + 0.5) * h / SF_ROWS;
        stockFx.push({
          kind: 'piece', r: r, c: c, x0: x0, y0: y0, t: 0,
          delay: (r / SF_ROWS) * 0.3 + Math.random() * 0.08, // 上のほうからくずれる
          life: 0.55 + Math.random() * 0.4,
          vx: (x0 - g.cx) * 2.2 + (Math.random() - 0.5) * 26,
          vy: -(26 + Math.random() * 62),
          rot: (Math.random() - 0.5) * 5
        });
      }
    }
    // 光の粒
    for (let i = 0; i < 26; i++) {
      stockFx.push({
        kind: 'dust', t: 0,
        x0: g.cx + (Math.random() - 0.5) * w * 0.9,
        y0: g.bottom - Math.random() * h,
        delay: Math.random() * 0.3,
        life: 0.5 + Math.random() * 0.5,
        vx: (Math.random() - 0.5) * 50, vy: -(40 + Math.random() * 90),
        size: 1.5 + Math.random() * 2.6,
        col: Math.random() < 0.5 ? '255,170,255' : '255,225,235'
      });
    }
  }
  function drawStockFx() {
    if (!stockFx.length) return;
    const img = fxImgs.stock;
    const cw = STOCK.w / SF_COLS, ch = STOCK.h / SF_ROWS;
    ctx.save();
    for (const p of stockFx) {
      const tt = p.t - p.delay;
      if (p.kind === 'piece') {
        let x = p.x0, y = p.y0, a = 1, sc = 1, rot = 0;
        if (tt > 0) {
          const k = Math.min(1, tt / p.life);
          x += p.vx * tt;
          y += p.vy * tt - 30 * tt * tt;
          a = Math.pow(1 - k, 1.3);
          sc = 1 - k * 0.65;
          rot = p.rot * k;
        }
        if (a <= 0.01) continue;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(x, y);
        ctx.rotate(rot);
        if (img) {
          ctx.drawImage(img, p.c * img.width / SF_COLS, p.r * img.height / SF_ROWS, img.width / SF_COLS, img.height / SF_ROWS,
            -cw * sc / 2, -ch * sc / 2, cw * sc + 0.4, ch * sc + 0.4);
        } else {
          ctx.fillStyle = '#d8d8e8';
          ctx.fillRect(-cw * sc / 2, -ch * sc / 2, cw * sc, ch * sc);
        }
        ctx.restore();
      } else if (tt > 0) {
        const k = tt / p.life;
        if (k >= 1) continue;
        const a = Math.sin(k * Math.PI);
        const x = p.x0 + p.vx * tt, y = p.y0 + p.vy * tt;
        const r = p.size * (1.2 - k * 0.6);
        ctx.globalCompositeOperation = 'lighter';
        const rg = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
        rg.addColorStop(0, 'rgba(' + p.col + ',' + (0.95 * a).toFixed(3) + ')');
        rg.addColorStop(1, 'rgba(' + p.col + ',0)');
        ctx.fillStyle = rg;
        ctx.fillRect(x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.restore();
  }

  // 正面に大きく出る残りの数字（0 の時は LAST）
  function drawBigCount() {
    if (!rush.busy) return;
    const t = rush.seqT;
    if (t >= MISS.countOut) return;
    const last = rush.seqLast;
    const text = last ? 'LAST' : String(rush.remaining);
    let s, a;
    if (t < 0.12) { const k = t / 0.12; s = 2.0 - k; a = k; }
    else if (t < 0.65) { s = 1 + (t - 0.12) * 0.08; a = 1; }
    else { const k = (t - 0.65) / (MISS.countOut - 0.65); s = 1.04 + k * 0.4; a = 1 - k; }
    const size = last ? 150 : 250;
    const cx = LCD.x + LCD.w / 2, cy = LCD.y + 200;

    ctx.save();
    // 出た瞬間の赤い光
    if (t < 0.35) {
      const k = t / 0.35;
      ctx.globalCompositeOperation = 'lighter';
      const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 80 + k * 260);
      rg.addColorStop(0, 'rgba(255,90,110,' + (0.8 * (1 - k)).toFixed(3) + ')');
      rg.addColorStop(1, 'rgba(255,0,40,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.font = numFont(size);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const g = glyphBox(ctx, text, size);
    const bx = (g.left - g.right) / 2;
    const by = (g.asc - g.desc) / 2;
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(255,30,60,0.95)';
    ctx.shadowBlur = 30;
    ctx.strokeStyle = '#3a0008';
    ctx.lineWidth = last ? 12 : 18;
    ctx.strokeText(text, bx, by);
    ctx.shadowBlur = 0;
    const gr = ctx.createLinearGradient(0, by - g.asc, 0, by + g.desc);
    if (last) {
      gr.addColorStop(0, '#fff6c0');
      gr.addColorStop(0.45, '#ffb42a');
      gr.addColorStop(0.55, '#d8301c');
      gr.addColorStop(1, '#ff7a3a');
    } else {
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.6, '#ffffff');
      gr.addColorStop(1, '#ffd0d6');
    }
    ctx.fillStyle = gr;
    ctx.fillText(text, bx, by);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.strokeText(text, bx, by);
    ctx.restore();
  }

  /* ========= リゼ襲来の演出 ========= */
  // 色の組み合わせ（上 → 下）
  const PAL = {
    white: ['#ffffff', '#f4ecff'],
    red: ['#ff2438', '#ff1030'],
    cyan: ['#4ffcff', '#22c8ff'],
    blue: ['#2f4cff', '#4a2cff'],
    magenta: ['#ff2cf0', '#c81cff'],
    yellow: ['#fff23a', '#ffb81c'],
    green: ['#5cff3c', '#18ff96'],
    redyellow: ['#ff1e3c', '#ffe628'],
    greenblue: ['#3cff6e', '#2a8cff', '#4a36ff'],
    bluepurple: ['#2a6cff', '#7a36ff', '#d83aff'],
    purple: ['#6a3aff', '#ff3ad2'],
    pinkred: ['#ff3ad2', '#ff2a48'],
    yellowgreen: ['#ff3c3c', '#ffe02a', '#7aff3a'],
    greencyan: ['#3cff3c', '#2affe6'],
    cyanblue: ['#3cffe6', '#2a8cff', '#3a3aff'],
    pinkyellow: ['#ff3aa0', '#ffd02a', '#c8ff3a'],
    cyanwhite: ['#ffffff', '#8ff8ff', '#c8b0ff'],
    redgreen: ['#ff2a2a', '#ffd22a', '#3cff4a'],
    redyellowgreen: ['#ff2a2a', '#ffe62a', '#3cff3c', '#2affc8'],
    pinkcyan: ['#ff5ae6', '#ffffff', '#5ae6ff'],
    rainbow: ['#ff2a2a', '#ffd02a', '#3cff4a', '#2ac8ff', '#3a3aff', '#c02aff', '#ff2ab0'],
    yellowblue: ['#ffe02a', '#5cff3c', '#2ad2ff', '#3a3aff'],
    greenpurple: ['#3cff8c', '#2a8cff', '#c02aff'],
    cyanpink: ['#5affff', '#8a8aff', '#ff5ae6'],
    bluered: ['#3a6cff', '#c02aff', '#ff2a48'],
    pink: ['#ff8ae6', '#ff3ac8'],
    yellowcyan: ['#ffff5a', '#8aff5a', '#5affff'],
    whitecyan: ['#ffffff', '#c8ffff', '#8ae6ff']
  };

  // 目の演出（実機の動画の秒数で並べる）[秒, 瞳の色, 輪郭の色, 追加]
  const EYE_KEYS = [
    [4.123, null, null, ''],
    [4.19, 'red', null, 'small'],
    [4.257, 'red', 'white', ''],
    [4.285, 'cyan', 'white', 'flash zoom'],
    [4.323, 'red', null, ''],
    [4.356, 'cyan', 'white', 'flash zoom'],
    [4.39, 'red', null, ''],
    [4.413, 'red', 'white', ''],
    [4.48, 'red', 'faint', ''],
    [4.523, null, 'greenblue', ''],
    [4.56, 'cyan', 'greenblue', ''],
    [4.588, 'red', 'faint', ''],
    [4.623, null, 'bluepurple', ''],
    [4.657, 'blue', 'bluepurple', ''],
    [4.719, 'blue', 'faint', ''],
    [4.757, 'magenta', 'purple', ''],
    [4.88, null, 'pinkred', ''],
    [4.923, 'red', 'pinkred', ''],
    [4.96, 'red', 'white', ''],
    [4.99, 'red', null, ''],
    [5.027, 'red', 'redyellow', ''],
    [5.057, null, 'redyellow', ''],
    [5.086, 'red', 'redyellow', ''],
    [5.123, 'red', null, ''],
    [5.161, null, 'yellowgreen', ''],
    [5.208, 'yellow', null, 'rays'],
    [5.243, 'red', null, 'rays'],
    [5.276, 'green', 'white', 'rays'],
    [5.309, null, 'green', 'cross'],
    [5.38, 'green', null, 'rays4'],
    [5.434, null, null, 'flash rays4'],
    [5.467, 'cyan', 'greencyan', ''],
    [5.49, null, null, 'flash'],
    [5.523, 'cyan', null, 'rays'],
    [5.543, 'redyellow', 'faint', 'flash'],
    [5.59, null, null, 'rays4'],
    [5.627, 'red', null, 'flash ring']
  ];

  // リゼの顔（実機の動画の秒数で並べる）[秒, 見せ方, 色, 濃さ, 追加]
  // 見せ方：fill＝塗り / line＝線画 / both＝両方 / white＝白飛び / dark＝暗転
  const FACE_KEYS = [
    [5.673, 'fill', 'cyanblue', 0.75, 'rays'],
    [5.726, 'line', 'pinkyellow', 1, ''],
    [5.79, 'white', 'cyanwhite', 1, ''],
    [5.876, 'both', 'redgreen', 1, ''],
    [5.943, 'line', 'redgreen', 1, ''],
    [5.99, 'fill', 'redgreen', 1, 'glitch'],
    [6.057, 'both', 'redyellowgreen', 1, ''],
    [6.159, 'white', 'pinkcyan', 1, ''],
    [6.223, 'both', 'rainbow', 1, ''],
    [6.327, 'dark', null, 1, ''],
    [6.423, 'both', 'yellowblue', 1, ''],
    [6.574, 'line', 'greenblue', 1, ''],
    [6.623, 'both', 'greenblue', 1, ''],
    [6.676, 'white', 'rainbow', 1, ''],
    [6.729, 'line', 'whitecyan', 1, ''],
    [6.809, 'both', 'greenpurple', 1, ''],
    [6.89, 'line', 'cyanpink', 1, ''],
    [7.009, 'both', 'bluered', 1, ''],
    [7.08, 'line', 'pink', 1, ''],
    [7.121, 'fill', 'purple', 0.5, ''],
    [7.176, 'white', 'yellowcyan', 1, ''],
    [7.241, 'line', 'pinkred', 1, ''],
    [7.306, 'both', 'pinkred', 1, ''],
    [7.393, 'fill', 'red', 0.55, ''],
    [7.458, 'fill', 'pinkred', 0.85, ''],
    [7.523, 'dark', null, 1, ''],
    [7.591, 'fill', 'red', 0.5, ''],
    [7.657, 'white', 'cyan', 1, ''],
    [7.723, 'dark', null, 1, ''],
    [7.857, 'fill', 'redgreen', 1, 'gold'],
    [7.957, 'both', 'redgreen', 1, 'gold'],
    [8.09, 'line', 'yellowgreen', 1, 'gold'],
    [8.19, 'white', 'pinkcyan', 1, ''],
    [8.295, 'fill', 'rainbow', 1, ''],
    [8.357, 'line', 'yellowblue', 1, ''],
    [8.43, 'both', 'greenblue', 1, '']
  ];

  // 瞳の位置（Eye.png）・リゼの目の位置（Rize_face / Rize_line）液晶の左上から
  const EYE_PUPIL = { x: 265.5, y: 213.5, r: 70 };
  const FACE_EYES = [{ x: 227.5, y: 83.5, r: 22 }, { x: 366, y: 111.5, r: 19 }];
  const LINE_EYES = [{ x: 224, y: 90.5, r: 21 }, { x: 366, y: 118.5, r: 18 }];
  // Rize_line.png は Rize_face.png より下にずれて（目で約8px・あごで約16px）縦にも少し伸びているので、
  // 縦方向だけ「y × a + b」で合わせる（画像を重ねてずれを測って決めた値。a=1,b=0 で元の位置）
  const LINE_ADJ = { a: 0.965, b: -5 };

  const RIZE_FLASH_END = 1.12;  // 実機の秒数：閃光の終わり
  const RIZE_EYE_START = 4.123; // 目が出る
  const RIZE_FACE_START = 5.673;// リゼの顔
  const RIZE_FACE_END = 8.49;
  const RIZE_OFFSET = 0.688;    // 実機の動画で閃光が始まる秒数

  // 経過秒 → 実機の動画の秒数（動画と同じ速さ。動画が終わった後は、最後の金色の部分をくり返す）
  const RIZE_LOOP_START = 7.857;
  function rizeOrig(t) {
    const o = t + RIZE_OFFSET;
    if (o < RIZE_FACE_END) return o;
    const len = RIZE_FACE_END - RIZE_LOOP_START;
    return RIZE_LOOP_START + ((o - RIZE_FACE_END) % len);
  }

  // リゼの顔のコマを増やす（FACE_FRAME_RATE 倍）
  //  コマとコマの間に「前と次の間の見た目」のコマを足す。長く止まっているコマから順に割る
  //  元のコマの時間・見た目はそのまま（動画の動きは変えない）
  function midFace(a, b, j) {
    const ma = a[1], mb = b[1];
    if (ma === 'dark' && mb === 'dark') return [0, 'dark', null, 1, ''];
    if (ma === 'dark') return [0, 'fill', b[2], b[3] * 0.45, '']; // 暗転から明るくなる途中
    if (mb === 'dark') return [0, 'fill', a[2], a[3] * 0.45, '']; // 暗転へ向かう途中
    if (ma === 'white') return [0, 'fill', a[2], 1, ''];          // 白飛びの残り
    if (mb === 'white') return [0, 'both', b[2], 1, ''];          // 白飛びの手前
    let mode;
    if (ma === mb) mode = ma === 'both' ? 'line' : 'both';
    else if (ma !== 'both' && mb !== 'both') mode = 'both';       // 塗り ⇔ 線画 の間は両方
    else mode = (ma === 'both' ? mb : ma) === 'fill' ? 'line' : 'fill';
    const gold = (a[4] || '').indexOf('gold') >= 0 && (b[4] || '').indexOf('gold') >= 0;
    const pal = (j % 2 === 1) ? b[2] : a[2];
    return [0, mode, pal, (a[3] + b[3]) / 2, gold ? 'gold' : ''];
  }
  function buildFaceFrames() {
    const keys = FACE_KEYS;
    const n = keys.length;
    const extra = Math.max(0, Math.round(n * (FACE_FRAME_RATE - 1)));
    const loopKey = keyAt(keys, RIZE_LOOP_START);
    const segs = keys.map((k, i) => {
      const next = i + 1 < n ? keys[i + 1] : null;
      return { a: k, b: next || loopKey, t0: k[0], t1: next ? next[0] : RIZE_FACE_END, cut: 0 };
    });
    for (let e = 0; e < extra; e++) {
      let best = null, bestLen = -1;
      for (const sg of segs) {
        if (sg.a[1] === 'dark' && sg.b[1] === 'dark') continue;
        const len = (sg.t1 - sg.t0) / (sg.cut + 1);
        if (len > bestLen + 1e-9) { best = sg; bestLen = len; }
      }
      if (!best) break;
      best.cut++;
    }
    const out = [];
    for (const sg of segs) {
      out.push(sg.a);
      for (let j = 1; j <= sg.cut; j++) {
        const m = midFace(sg.a, sg.b, j);
        m[0] = sg.t0 + (sg.t1 - sg.t0) * j / (sg.cut + 1);
        out.push(m);
      }
    }
    return out;
  }

  function keyAt(keys, o) {
    let k = keys[0];
    for (let i = 0; i < keys.length; i++) {
      if (o >= keys[i][0]) k = keys[i];
      else break;
    }
    return k;
  }
  const FACE_FRAMES = buildFaceFrames(); // 実際に使うリゼの顔のコマ

  function seeded(n) {
    const v = Math.sin(n * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  }

  // 色を付けるための裏キャンバス
  const fxCanvas = document.createElement('canvas');
  const fxc = fxCanvas.getContext('2d');

  function paletteGradient(c, stops, y0, y1, scroll) {
    const h = y1 - y0;
    const n = stops.length;
    if (scroll === undefined) {
      const g = c.createLinearGradient(0, y0, 0, y1);
      for (let i = 0; i < n; i++) g.addColorStop(n === 1 ? 0 : i / (n - 1), stops[i]);
      return g;
    }
    // 上から下へ流れる色（2周分つなげてずらす）
    const off = ((scroll % 1) + 1) % 1;
    const g = c.createLinearGradient(0, y0 - off * h, 0, y0 + 2 * h - off * h);
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < n; i++) g.addColorStop((k + i / n) / 2, stops[i]);
    }
    g.addColorStop(1, stops[0]);
    return g;
  }

  // 画像に色を付ける
  // mode 'source-atop'：色を塗り替える（線画向け）/ 'color'：明るさを残して色だけ変える（塗り向け）
  // 軽くするため、一度作った色付け画像は作り置きして使い回す（リゼ演出が終わったら捨てる）
  const tintCache = new Map();
  const TINT_CACHE_MAX = 90;
  let tintCacheSize = '';
  let tintSeq = 0;
  let tintQueue = []; // 前もって作っておく色付け画像の予定
  function imgId(img) {
    if (!img.__tid) img.__tid = ++tintSeq;
    return img.__tid;
  }
  function tintKeyOf(img, stops, mode, range, scroll) {
    return imgId(img) + '|' + stops.join(',') + '|' + mode + '|' +
      (range ? range.join(',') : '') + '|' + (scroll === undefined ? '' : scroll.toFixed(3));
  }
  function releaseCanvas(c) {
    if (c && c !== fxCanvas) { c.width = 0; c.height = 0; } // iPhone はこうしないとメモリが返らない
  }
  function clearTintCache() {
    tintCache.forEach(releaseCanvas);
    tintCache.clear();
    tintQueue = [];
  }
  function renderTint(c, img, stops, mode, range, scroll, w, h, S) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, w, h);
    c.drawImage(img, 0, 0, w, h);
    if (stops) {
      const y0 = range ? range[0] * S : 0;
      const y1 = range ? range[1] * S : h;
      c.globalCompositeOperation = mode;
      c.fillStyle = paletteGradient(c, stops, y0, y1, scroll);
      c.fillRect(0, 0, w, h);
      if (mode !== 'source-atop') {
        c.globalCompositeOperation = 'destination-in';
        c.drawImage(img, 0, 0, w, h);
      }
      c.globalCompositeOperation = 'source-over';
    }
  }
  function tintLayer(img, stops, mode, range, scroll) {
    if (!stops) return img; // 色を変えない時は元の画像をそのまま使う
    const S = scale;
    const w = Math.max(1, Math.round(LCD.w * S)), h = Math.max(1, Math.round(LCD.h * S));
    const sz = w + 'x' + h;
    if (sz !== tintCacheSize) { // 画面サイズが変わったら作り直す
      tintCache.forEach(releaseCanvas);
      tintCache.clear();
      tintCacheSize = sz;
    }
    const key = tintKeyOf(img, stops, mode, range, scroll);
    const hit = tintCache.get(key);
    if (hit) return hit;
    // 新しく作る（作れない時は、昔と同じ1枚の裏キャンバスで毎回作る）
    let cv = null, c = null;
    if (tintCache.size < TINT_CACHE_MAX) {
      try {
        cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        c = cv.getContext('2d');
      } catch (err) { c = null; }
    }
    if (!c) {
      releaseCanvas(cv);
      if (fxCanvas.width !== w || fxCanvas.height !== h) {
        fxCanvas.width = w;
        fxCanvas.height = h;
      }
      renderTint(fxc, img, stops, mode, range, scroll, w, h, S);
      return fxCanvas;
    }
    renderTint(c, img, stops, mode, range, scroll, w, h, S);
    tintCache.set(key, cv);
    return cv;
  }
  // 虹色の流れは少しずつ段階的に動かす（作り置きできるように）
  function rizeScroll(o) {
    const v = Math.round(o * 0.6 * 40) / 40;
    return ((v % 1) + 1) % 1;
  }
  // リゼ演出で使う色付け画像の一覧（出てくる順）
  function rizeLayerList() {
    const list = [];
    const seen = {};
    const add = (img, stops, mode, range, scroll) => {
      if (!img || !stops) return;
      const k = tintKeyOf(img, stops, mode, range, scroll);
      if (seen[k]) return;
      seen[k] = 1;
      list.push([img, stops, mode, range, scroll]);
    };
    const P = EYE_PUPIL;
    EYE_KEYS.forEach((key) => {
      if (key[2]) add(fxImgs.eye, key[2] === 'faint' ? PAL.white : PAL[key[2]], 'source-atop');
      if (key[1] && key[1] !== 'red' && (key[3] || '').indexOf('ring') < 0) {
        add(fxImgs.eye, PAL[key[1]], 'color', [P.y - 60, P.y + 60]);
      }
    });
    for (let o = RIZE_FACE_START; o < RIZE_FACE_END; o += 1 / 240) {
      const key = keyAt(FACE_FRAMES, o);
      const mode = key[1], pal = PAL[key[2]];
      const scroll = key[2] === 'rainbow' ? rizeScroll(o) : undefined;
      if (mode === 'fill' || mode === 'both' || mode === 'white') add(fxImgs.face, pal, 'color', null, scroll);
      if (mode === 'line' || mode === 'both') add(fxImgs.line, pal, 'source-atop', null, scroll);
    }
    return list;
  }
  // 暗転の間に、少しずつ作っておく（1フレームに最大2枚）
  function warmTints() {
    const t0 = performance.now();
    let n = 0;
    while (tintQueue.length && n < 2) {
      const a = tintQueue.shift();
      const cv = tintLayer(a[0], a[1], a[2], a[3], a[4]);
      // 一度小さく描いておく（初めて画面に出す瞬間の、画像の転送によるカクつきを防ぐ）
      try { if (warmCtx && cv) warmCtx.drawImage(cv, 0, 0, 8, 8); } catch (err) { /* 無視 */ }
      n++;
      if (performance.now() - t0 > 6) break;
    }
  }

  // 液晶に貼る（ax, ay を中心に zoom 倍）
  function blit(src, alpha, zoom, op, ax, ay, dx, adj) {
    if (alpha <= 0) return;
    const z = zoom || 1;
    const cx = ax === undefined ? LCD.w / 2 : ax;
    const cy = ay === undefined ? LCD.h / 2 : ay;
    if (adj) { // 縦に y×a+b で合わせて貼る（Rize_line 用）
      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.globalCompositeOperation = op || 'source-over';
      ctx.drawImage(src, 0, 0, src.width, src.height,
        LCD.x + cx - cx * z + (dx || 0), LCD.y + cy + (adj.b - cy) * z, LCD.w * z, LCD.h * adj.a * z);
      ctx.restore();
      return;
    }
    const sw = src.width, sh = src.height;
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.globalCompositeOperation = op || 'source-over';
    ctx.drawImage(src, 0, 0, sw, sh,
      LCD.x + cx - cx * z + (dx || 0), LCD.y + cy - cy * z, LCD.w * z, LCD.h * z);
    ctx.restore();
  }

  // 横にズレるノイズ
  function blitGlitch(src, alpha, zoom, seed) {
    const strips = 16;
    const sw = src.width, sh = src.height;
    const z = zoom || 1;
    const dw = LCD.w * z, dh = LCD.h * z;
    const ox = LCD.x + (LCD.w - dw) / 2, oy = LCD.y + (LCD.h - dh) / 2;
    ctx.save();
    ctx.globalAlpha = alpha;
    for (let i = 0; i < strips; i++) {
      const r = seeded(seed * 31 + i);
      const shift = r < 0.4 ? (seeded(seed + i * 7) - 0.5) * 60 : 0;
      ctx.drawImage(src, 0, sh * i / strips, sw, sh / strips + 1,
        ox + shift, oy + dh * i / strips, dw, dh / strips + 1);
    }
    ctx.restore();
  }

  // 元の画像の目だけを上から描く（赤い目を残す）
  function drawOrigEyes(img, eyes, zoom, alpha, adj) {
    if (!img || alpha <= 0) return;
    const z = zoom || 1;
    const cx = LCD.w / 2, cy = LCD.h / 2;
    const ya = (y) => (adj ? y * adj.a + adj.b : y); // 縦の合わせ（Rize_line 用）
    ctx.save();
    ctx.beginPath();
    for (const e of eyes) {
      const ex = LCD.x + cx + (e.x - cx) * z, ey = LCD.y + cy + (ya(e.y) - cy) * z;
      ctx.moveTo(ex + e.r * z, ey);
      ctx.arc(ex, ey, e.r * z, 0, Math.PI * 2);
    }
    ctx.clip();
    ctx.globalAlpha = alpha;
    if (adj) ctx.drawImage(img, LCD.x + cx - cx * z, LCD.y + cy + (adj.b - cy) * z, LCD.w * z, LCD.h * adj.a * z);
    else ctx.drawImage(img, LCD.x + cx - cx * z, LCD.y + cy - cy * z, LCD.w * z, LCD.h * z);
    ctx.restore();
    // 赤い光
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of eyes) {
      const ex = LCD.x + cx + (e.x - cx) * z, ey = LCD.y + cy + (ya(e.y) - cy) * z;
      const rg = ctx.createRadialGradient(ex, ey, 0, ex, ey, e.r * z * 2.2);
      rg.addColorStop(0, 'rgba(255,60,60,' + (0.55 * alpha).toFixed(3) + ')');
      rg.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(ex - e.r * z * 2.2, ey - e.r * z * 2.2, e.r * z * 4.4, e.r * z * 4.4);
    }
    ctx.restore();
  }

  // 光線（中心から外へ）
  function drawRay(x0, y0, ang, r0, r1, color, width, alpha) {
    const x1 = x0 + Math.cos(ang) * r0, y1 = y0 + Math.sin(ang) * r0;
    const x2 = x0 + Math.cos(ang) * r1, y2 = y0 + Math.sin(ang) * r1;
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.25, color);
    g.addColorStop(1, color);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = g;
    ctx.lineCap = 'round';
    ctx.lineWidth = width * 3;
    ctx.globalAlpha = alpha * 0.25;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.restore();
  }

  // 十字の星
  function drawStar(x, y, r, color, alpha, colored) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, alpha);
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r * 1.3);
    rg.addColorStop(0, 'rgba(255,255,255,0.9)');
    rg.addColorStop(0.4, color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.3, 0, Math.PI * 2);
    ctx.fill();
    // colored：星の形そのものに色を付ける（中心だけ白）。虹色のキラキラ用
    ctx.fillStyle = colored ? color.replace(/,[0-9.]+\)$/, ',1)') : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x, y - r * 2.4);
    ctx.quadraticCurveTo(x, y, x + r * 2.4, y);
    ctx.quadraticCurveTo(x, y, x, y + r * 2.4);
    ctx.quadraticCurveTo(x, y, x - r * 2.4, y);
    ctx.quadraticCurveTo(x, y, x, y - r * 2.4);
    ctx.fill();
    if (colored) { // 中心の小さな白い光
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 閃光（p：閃光が始まってからの秒数）
  function drawRizeFlash(p) {
    const cx = LCD.x + LCD.w / 2, cy = LCD.y + LCD.h * 0.47;
    if (p < 0.018 && lcdImgs.rush) ctx.drawImage(lcdImgs.rush, LCD.x, LCD.y, LCD.w, LCD.h);
    // 画面が真っ白に飛ぶ
    const w = p < 0.018 ? p / 0.018 : p < 0.055 ? 1 : p < 0.13 ? 1 - (p - 0.055) / 0.075 : 0;
    if (w > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + w.toFixed(3) + ')';
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
      const eg = ctx.createRadialGradient(cx, cy, LCD.h * 0.35, cx, cy, LCD.w * 0.75);
      eg.addColorStop(0, 'rgba(255,120,230,0)');
      eg.addColorStop(1, 'rgba(255,60,210,' + (0.75 * w).toFixed(3) + ')');
      ctx.fillStyle = eg;
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // 光の玉（小さくなりながら消える）
    if (p > 0.04 && p < 0.33) {
      const k = (p - 0.04) / 0.29;
      const r = 170 * Math.pow(1 - k, 1.6) + 6;
      const a = 1 - Math.max(0, (k - 0.7) / 0.3);
      const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      rg.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(3) + ')');
      rg.addColorStop(0.25, 'rgba(240,225,255,' + (0.9 * a).toFixed(3) + ')');
      rg.addColorStop(0.6, 'rgba(120,80,255,' + (0.45 * a).toFixed(3) + ')');
      rg.addColorStop(1, 'rgba(60,20,160,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    // 横の虹色の筋
    if (p > 0.05 && p < 0.11) {
      const a = 1 - Math.abs((p - 0.08) / 0.03);
      const lg = ctx.createLinearGradient(LCD.x, 0, LCD.x + LCD.w, 0);
      ['#ff3a6a', '#ffd23a', '#7aff6a', '#6ae6ff', '#b07aff', '#ff3a6a'].forEach((c, i, arr) => lg.addColorStop(i / (arr.length - 1), c));
      ctx.globalAlpha = Math.max(0, a) * 0.8;
      ctx.fillStyle = lg;
      ctx.fillRect(LCD.x, cy - 8, LCD.w, 16);
      ctx.globalAlpha = 1;
    }
    // 赤い横のレンズフレア
    if (p > 0.08 && p < 0.26) {
      const k = (p - 0.08) / 0.18;
      const len = LCD.w * 0.6 * (1 - k * 0.45);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(len, 5);
      const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      fg.addColorStop(0, 'rgba(255,200,210,' + (1 - k).toFixed(3) + ')');
      fg.addColorStop(0.3, 'rgba(255,30,60,' + (0.9 * (1 - k)).toFixed(3) + ')');
      fg.addColorStop(1, 'rgba(255,0,40,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    // 最後に残る小さな十字の光
    if (p > 0.24 && p < 0.32) drawStar(cx, cy, 4, 'rgba(255,160,230,0.8)', 1 - (p - 0.24) / 0.08);
  }

  // 目が出る
  function drawRizeEye(o) {
    const key = keyAt(EYE_KEYS, o);
    const flags = key[3] || '';
    const flash = flags.indexOf('flash') >= 0;
    const zoom = flags.indexOf('zoom') >= 0 ? 1.25 : 1;
    const small = flags.indexOf('small') >= 0;
    const img = fxImgs.eye;
    const P = EYE_PUPIL;
    const pcx = LCD.x + P.x, pcy = LCD.y + P.y;

    if (flash) {
      ctx.fillStyle = 'rgba(255,255,255,0.93)';
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
      const eg = ctx.createRadialGradient(pcx, pcy, LCD.h * 0.3, pcx, pcy, LCD.w * 0.7);
      eg.addColorStop(0, 'rgba(255,190,240,0)');
      eg.addColorStop(1, 'rgba(230,120,255,0.55)');
      ctx.fillStyle = eg;
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    }

    // 目の輪郭（瞳の部分は抜く）
    if (key[2] && img) {
      const faint = key[2] === 'faint';
      const cv = tintLayer(img, faint ? PAL.white : PAL[key[2]], 'source-atop');
      ctx.save();
      ctx.beginPath();
      ctx.rect(LCD.x, LCD.y, LCD.w, LCD.h);
      ctx.moveTo(pcx + P.r * zoom, pcy);
      ctx.arc(pcx, pcy, P.r * zoom, 0, Math.PI * 2, true);
      ctx.clip('evenodd');
      blit(cv, faint ? 0.35 : 1, zoom, 'source-over', P.x, P.y);
      if (!flash) blit(cv, faint ? 0.15 : 0.55, zoom, 'lighter', P.x, P.y);
      ctx.restore();
    }

    // 瞳
    if (key[1]) {
      const s = zoom * (small ? 0.6 : 1);
      if (flags.indexOf('ring') >= 0) {
        ctx.save();
        ctx.lineWidth = 9;
        ctx.strokeStyle = '#ff1430';
        ctx.beginPath(); ctx.arc(pcx, pcy, 42, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(pcx, pcy, 26, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#ff1430';
        ctx.beginPath(); ctx.arc(pcx, pcy, 15, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (img) {
        const cv = key[1] === 'red'
          ? tintLayer(img, null)
          : tintLayer(img, PAL[key[1]], 'color', [P.y - 60, P.y + 60]);
        ctx.save();
        ctx.beginPath();
        ctx.arc(pcx, pcy, P.r * s, 0, Math.PI * 2);
        ctx.clip();
        blit(cv, 1, s, 'source-over', P.x, P.y);
        blit(cv, 0.45, s, 'lighter', P.x, P.y);
        ctx.restore();
      } else {
        // Eye.png が無い時の代わり
        const c = (PAL[key[1]] || PAL.red)[0];
        ctx.save();
        ctx.fillStyle = c;
        ctx.shadowColor = c;
        ctx.shadowBlur = 30;
        ctx.beginPath(); ctx.arc(pcx, pcy, 55 * s, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // 光線
    const rayCols = ['#ffe02a', '#5cff3c', '#2ad2ff', '#ff3ac8', '#ff3a3a', '#8a5aff'];
    if (flags.indexOf('rays4') >= 0) {
      for (let i = 0; i < 4; i++) {
        const ang = Math.PI / 4 + i * Math.PI / 2 + (seeded(key[0] * 10) - 0.5) * 0.2;
        drawRay(pcx, pcy, ang, 70, 420, rayCols[(i + Math.floor(key[0] * 10)) % rayCols.length], 4, 1);
      }
    } else if (flags.indexOf('rays') >= 0) {
      for (let i = 0; i < 5; i++) {
        const ang = seeded(key[0] * 100 + i) * Math.PI * 2;
        drawRay(pcx, pcy, ang, 80, 260 + seeded(i + key[0]) * 160, rayCols[i % rayCols.length], 3, 0.95);
      }
    }
    if (flags.indexOf('cross') >= 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(80,255,80,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(LCD.x, pcy); ctx.lineTo(LCD.x + LCD.w, pcy); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,60,60,0.9)';
      ctx.beginPath(); ctx.moveTo(pcx, LCD.y); ctx.lineTo(pcx, LCD.y + LCD.h); ctx.stroke();
      ctx.restore();
    }
  }

  // リゼの顔
  function drawRizeFace(o) {
    const key = keyAt(FACE_FRAMES, o);
    const mode = key[1], pal = PAL[key[2]], alpha = key[3], flags = key[4] || '';
    const face = fxImgs.face, line = fxImgs.line;
    // ゆっくり寄っていく＋切り替わりの瞬間に少し跳ねる
    const prog = Math.min(1, Math.max(0, (rush.rizeT + RIZE_OFFSET - RIZE_FACE_START) / (rush.rizeDur + RIZE_OFFSET - RIZE_FACE_START)));
    const punch = Math.max(0, 1 - (o - key[0]) / 0.06) * FACE_PUNCH; // 脈打つ動き（今は 0 で無し）
    const zoom = 1 + prog * 0.06 + punch;
    const scroll = key[2] === 'rainbow' ? rizeScroll(o) : undefined;

    if (mode === 'dark') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const e of FACE_EYES) {
        const ex = LCD.x + LCD.w / 2 + (e.x - LCD.w / 2) * zoom, ey = LCD.y + LCD.h / 2 + (e.y - LCD.h / 2) * zoom;
        const rg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 26);
        rg.addColorStop(0, 'rgba(255,40,50,0.8)');
        rg.addColorStop(1, 'rgba(255,0,0,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(ex - 26, ey - 26, 52, 52);
      }
      ctx.restore();
      return;
    }

    const drawFill = (a) => {
      if (!face) return;
      const cv = tintLayer(face, pal, 'color', null, scroll);
      if (flags.indexOf('glitch') >= 0) blitGlitch(cv, a, zoom, Math.floor(o * 30));
      else blit(cv, a, zoom);
      drawOrigEyes(face, FACE_EYES, zoom, a);
    };
    const drawLine = (a, op) => {
      if (!line) return;
      const cv = tintLayer(line, pal, 'source-atop', null, scroll);
      blit(cv, a, zoom, op || 'source-over', undefined, undefined, 0, LINE_ADJ);
      blit(cv, a * 0.6, zoom, 'lighter', undefined, undefined, 0, LINE_ADJ);
      drawOrigEyes(line, LINE_EYES, zoom, a, LINE_ADJ);
    };

    if (mode === 'fill') {
      drawFill(alpha);
    } else if (mode === 'line') {
      drawLine(alpha);
    } else if (mode === 'both') {
      drawFill(alpha * 0.9);
      drawLine(alpha * 0.85, 'lighter');
    } else if (mode === 'white') {
      // 白飛び：明るい色で画面を埋めて、顔を上から重ねる（黒い背景の上に白を重ねると灰色になるため）
      ctx.fillStyle = paletteGradient(ctx, pal, LCD.y, LCD.y + LCD.h, scroll);
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
      if (face) {
        blit(tintLayer(face, pal, 'color', null, scroll), 0.8, zoom, 'multiply');
        drawOrigEyes(face, FACE_EYES, zoom, 0.85);
      }
      const wx = LCD.x + LCD.w / 2, wy = LCD.y + LCD.h * 0.4;
      const wg = ctx.createRadialGradient(wx, wy, 0, wx, wy, LCD.w * 0.6);
      wg.addColorStop(0, 'rgba(255,255,255,0.55)');
      wg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = wg;
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    }

    if (flags.indexOf('rays') >= 0) {
      const bx = LCD.x + LCD.w / 2, by = LCD.y + LCD.h * 0.72;
      drawRay(bx, by, Math.PI * 0.82, 60, 330, '#ff2a6a', 3, 0.9);
      drawRay(bx, by, Math.PI * 0.18, 60, 330, '#ff2a6a', 3, 0.9);
    }
  }

  // リゼ演出・3000 画面のキラキラを出す
  // 虹色（色相 0〜360）
  function rainbowCss(h, a) { return 'hsla(' + Math.round(h) + ',100%,65%,' + a + ')'; }

  // 下から上に上がっていく虹色の泡（リゼの顔の間だけ）
  function spawnFxBubbles(dt) {
    if (!RIZE_BUBBLES || game.phase !== 'rize') return;
    if (rizeOrig(rush.rizeT) < RIZE_FACE_START) return;
    const n = BUBBLE_RATE * dt;
    let count = Math.floor(n) + (Math.random() < n - Math.floor(n) ? 1 : 0);
    while (count-- > 0 && fxBubbles.length < BUBBLE_MAX) {
      const big = Math.random() < 0.25;
      fxBubbles.push({
        x: LCD.x + 12 + Math.random() * (LCD.w - 24),
        y0: LCD.y + LCD.h + 12,
        rise: LCD.h + 40,                       // 上がる高さ
        t: 0,
        life: BUBBLE_LIFE[0] + Math.random() * (BUBBLE_LIFE[1] - BUBBLE_LIFE[0]), // 短いほど速く上がる
        r: big ? 11 + Math.random() * 7 : 4 + Math.random() * 6,
        sway: 6 + Math.random() * 12,           // 横ゆれの幅
        ph: Math.random() * Math.PI * 2,
        hue: Math.random() * 360
      });
    }
  }
  function drawFxBubbles() {
    if (!fxBubbles.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of fxBubbles) {
      const k = b.t / b.life;
      const x = b.x + Math.sin(b.ph + b.t * 2.2) * b.sway;
      const y = b.y0 - b.rise * k;
      const a = Math.min(1, k * 6) * Math.min(1, (1 - k) * 4); // すっと出て、すっと消える
      const hue = b.hue + b.t * 140;                            // 虹色に変わり続ける
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = rainbowCss(hue, 0.16);
      ctx.beginPath();
      ctx.arc(x, y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, b.r * 0.16);
      ctx.strokeStyle = rainbowCss(hue + 40, 0.85);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; // 泡のつや
      ctx.beginPath();
      ctx.arc(x - b.r * 0.35, y - b.r * 0.35, Math.max(1, b.r * 0.2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function spawnFxSparks(dt) {
    let rate = 0, cols = null;
    if (game.phase === 'rize') {
      const o = rizeOrig(rush.rizeT);
      if (!RIZE_SPARKLES) return; // リゼの顔の時のキラキラは出さない（出したい時は true）
      if (o < RIZE_FACE_START) return;
      const key = keyAt(FACE_FRAMES, o);
      const gold = (key[4] || '').indexOf('gold') >= 0;
      rate = gold ? 16 : 9;
      cols = null; // 虹色（下で1つずつ色相をランダムに決める）
    } else if (game.phase === 'bonus') {
      rate = 10;
      cols = ['rgba(255,210,80,0.9)', 'rgba(255,240,170,0.9)'];
    } else {
      return;
    }
    const n = rate * dt;
    let count = Math.floor(n) + (Math.random() < n - Math.floor(n) ? 1 : 0);
    while (count-- > 0 && fxSparks.length < 30) {
      fxSparks.push({
        x: LCD.x + 10 + Math.random() * (LCD.w - 20),
        y: LCD.y + 10 + Math.random() * (LCD.h - 20),
        t: 0,
        life: 0.35 + Math.random() * 0.4,
        size: (2.5 + Math.random() * 4) * (cols ? 1 : 1.35), // 虹色の星は色が見えるよう少し大きめ
        rainbow: !cols,
        hue: Math.random() * 360,
        col: cols ? cols[Math.floor(Math.random() * cols.length)] : rainbowCss(Math.random() * 360, 0.9)
      });
    }
  }
  function drawFxSparks() {
    for (const s of fxSparks) drawStar(s.x, s.y, s.size * (0.5 + Math.sin(s.t / s.life * Math.PI) * 0.7), s.col, Math.sin(s.t / s.life * Math.PI), s.rainbow);
  }

  function drawRize() {
    ctx.fillStyle = '#000';
    ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    const o = rizeOrig(rush.rizeT);
    if (o < RIZE_FLASH_END) drawRizeFlash(o - RIZE_OFFSET);
    else if (o < RIZE_EYE_START) { /* 暗転（溜め） */ }
    else if (o < RIZE_FACE_START) drawRizeEye(o);
    else drawRizeFace(o);
    drawFxBubbles();
    drawFxSparks();
  }

  // 3000.png（最初に白く光って、少し寄った所から戻る）
  function drawBonus(time) {
    const t = rush.bonusT;
    ctx.fillStyle = '#000';
    ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    // 6000発演出：手が落ち始めたら、段階ごとの画面（3000 の手が落ちている間も含めて）
    if (rush.big && rush.bigStage > 0) {
      drawBig(time);
      return;
    }
    const z = 1 + 0.12 * Math.pow(Math.max(0, 1 - t / 0.35), 2);
    if (fxImgs.bonus) {
      blit(fxImgs.bonus, 1, z);
    } else {
      // 画像が無い時の代わり
      ctx.save();
      ctx.font = numFont(150);
      const w = ctx.measureText('3000').width;
      ctx.restore();
      drawGoldNumber('3000', LCD.x + (LCD.w + w) / 2, LCD.y + 260, 150, LCD.x + 10, time);
    }
    drawFxSparks();
    const fl = Math.max(0, 1 - t / 0.3);
    if (fl > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + fl.toFixed(3) + ')';
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    }
  }

  /* ========= 6000発演出：3000 → 4000 → 5000 → 6000（段階は BIG の説明を参照） ========= */
  //   1・2 段目：手が落ちる → 白く光る → 暗転して Rize_Break1/2.png → ガラスが飛び散る → 手が戻る → 4000/5000 → Rize_Wait1/2
  function bigLen(stage) {
    if (stage === 1) return lengthOf(break1Bgm, BIG.lens.b1);
    if (stage === 2) return lengthOf(break2Bgm, BIG.lens.b2);
    if (stage === 3) return lengthOf(break3Bgm, BIG.lens.b3);
    return lengthOf(bgm6000, BIG.lens.s6000);
  }
  // 手が戻りきる秒（ここから 4000 / 5000 を出す）
  function bigUpDone() { return BIG.numAt[rush.bigStage] || (RIZE_FALL.fall + BIG.backAfter + BIG.upTime); } // v0.22：実機の秒（4000 / 5000 に切り替わる）
  // Rize_Wait1/2 を出す秒（4000 / 5000 が少しは見えるように、手が戻りきった後にする）
  function bigWaitAt() { return BIG.waitAt[rush.bigStage] || Math.max(bigUpDone() + 0.3, rush.stageLen - BIG.waitBefore); } // v0.22：実機の秒
  function pbTotal() { return BIG.pbEach * 3 * BIG.pbCycles; } // （v0.25 まで使っていた点滅の長さ）
  // v0.26：PB の点滅が始まる秒 / 6000_Wait が出る秒（曲が短い時は最後に合わせる）
  function pbStartAt() { return Math.min(BIG.pbFrom, rush.stageLen - 0.6); }
  function waitStartAt() { return Math.max(pbStartAt() + 0.2, Math.min(BIG.pbTo, rush.stageLen - BIG.waitSnap - 0.1)); }
  function enterBig(stage) {
    rush.bigStage = stage;
    rush.stageT = 0;
    rush.stageLen = bigLen(stage);
    stopAudio(bonusBgm);  // 3000.mp3 を即停止
    stopBigAudio();
    glassFx.length = 0;
    if (stage === 1 || stage === 2) {
      playAudio(stage === 1 ? break1Bgm : break2Bgm);
      dropHand({ target: rizeFallTarget(), fall: RIZE_FALL.fall, shake: false, bounce: false, land: true });
    } else if (stage === 3) {
      // 落ち始め＝0 秒：Rize_Break3.mp3 ＋ 顔と手が一緒に落ちる → 切り替え演出 → 虹色
      playAudio(break3Bgm);
      yaku.darkTo = 0;
      yaku.dark = 0;
      rush.rbStop = -1;
      if (rush.rbTest) rush.stageLen = RAINBOW_TEST_LEN;
      dropHand({ target: rizeFallTarget(BIG.hand3), fall: BIG.fall3, shake: false, bounce: false, trail: true, land: true });
      dropFace(BIG.face3, BIG.faceFall3);
    } else if (stage === 4) {
      fxSparks.length = 0;
      playAudio(bgm6000);
    }
  }
  function startRizeFall() { // v0.19 の入口（デバッグ用）。いまは 1 段目に入る
    if (!rush.big) rush.big = true;
    enterBig(1);
  }
  function onRizeFallHit() {
    fxSparks.length = 0;
    yaku.darkTo = 1;      // 金木の顔を暗くする（位置はそのまま）
    spawnGlass();
  }
  function crossed(prev, now, at) { return prev < at && now >= at; }
  // ③：手は 6.2 秒、顔は 6.6 秒で上がり始める（一定の速さ。顔は上がりながら傾きが戻る）
  function bigRise3(prev, t) {
    if (crossed(prev, t, BIG.handUp3)) raiseHand({ dur: BIG.upTime, linear: true });
    if (crossed(prev, t, BIG.faceUp3)) raiseFace({ dur: BIG.faceUpTime3, linear: true, tilt: BIG.faceTilt3 });
  }
  function updateBig(dt) {
    if (rush.bigStage === 0) {
      // 確認用：3000 の途中から ③ だけを出す
      if (rush.rbTest) {
        if (rush.bonusT >= RAINBOW_TEST_AT) enterBig(3);
        return;
      }
      // 3000.mp3 が鳴り始めて BIG.start1 秒後に 1 段目へ
      if (rush.bonusT >= BIG.start1) enterBig(1);
      return;
    }
    const prev = rush.stageT;
    rush.stageT += dt;
    rush.bigT = rush.stageT;
    rbWatchFps(dt);
    const t = rush.stageT;
    const st = rush.bigStage;
    if (st === 1 || st === 2) {
      if (crossed(prev, t, RIZE_FALL.fall)) onRizeFallHit();
      // 落ちきってから 2.5 秒後に、2.5 秒かけて一定の速さで戻る（顔も明るく戻る）
      if (crossed(prev, t, RIZE_FALL.fall + BIG.backAfter)) raiseHand({ dur: BIG.upTime, linear: true });
      if (t >= rush.stageLen) enterBig(st + 1);
    } else if (st === 3 && rush.rbTest) {
      // 確認用：約 12 秒で虹色を止めて、いつもの流れ（スタート画面）へ
      bigRise3(prev, t);
      if (t >= rush.stageLen) { stopRainbow(); finishBonus(); }
    } else if (st === 3) {
      if (crossed(prev, t, pbStartAt())) { stopRainbow(); rush.pbI = 0; rush.pbAcc = 0; rush.pbFrames = 0; rush.pbSince = 0; } // v0.26：PB の点滅が始まる所（6.9 秒）で虹色を止める
      if (t >= pbStartAt()) stepPB(t - prev);
      bigRise3(prev, t);
      if (t >= rush.stageLen) enterBig(4);
    } else if (st === 4) {
      if (t >= rush.stageLen) finishBonus();
    }
  }
  // 3000（または 6000）が終わったら、スタート画面へ
  function finishBonus() {
    stopAudio(bonusBgm);
    stopBigAudio();
    rush.big = false;
    rush.bigT = -1;
    rush.bigStage = 0;
    rush.stageT = 0;
    rush.rbStop = -1;
    rush.rbTest = false;
    glassFx.length = 0;
    raiseFace();
    startIntro(); // Start.png ＋ Keep.mp3 からもう一周（手もここで戻る）
  }
  // 液晶いっぱいに画像を出す（zoom は中心から寄る量）。無い時は名前を文字で出す（キャラは描かない）
  function drawBigImg(name, zoom) {
    const img = fxImgs.big[name];
    if (img) {
      blit(img, 1, zoom || 1);
      return;
    }
    ctx.save();
    ctx.fillStyle = '#140a1c';
    ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    ctx.fillStyle = '#f0d8ff';
    ctx.font = '700 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, LCD.x + LCD.w / 2, LCD.y + LCD.h / 2);
    ctx.restore();
  }
  // 4000 / 5000 / 6000 が出た瞬間：白く光って、少し寄った所から戻る（3000 と同じ）
  function drawBigPop(name, k) {
    const z = 1 + BIG.popZoom * Math.pow(Math.max(0, 1 - k / BIG.popTime), 2);
    drawBigImg(name, z);
    if (name === '6000') drawFxSparks();
    const fl = Math.max(0, 1 - k / 0.3);
    if (fl > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + fl.toFixed(3) + ')';
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    }
  }
  // v0.26：6000_PB1〜3 の点滅（k：点滅が始まってからの秒、len：点滅の長さ）
  //   PB1 → PB2 → PB3 → PB2 → PB1 … を高速で切り替え、切り替わるたびに白く光る。少しずつ寄っていく
  // v0.27：PB を 1 枚ずつ進める（コマの間隔が長くても PB3 を飛ばさない。どの 1 枚も最低 pbMinFrames コマは出す）
  function stepPB(dt) {
    const each = Math.max(0.02, BIG.pbEach);
    rush.pbAcc += dt;
    rush.pbSince += dt;
    rush.pbFrames++;
    if (rush.pbAcc >= each && rush.pbFrames >= BIG.pbMinFrames) {
      rush.pbAcc = Math.min(each, rush.pbAcc - each); // 遅れても一度に 2 枚以上は進めない
      rush.pbI++;
      rush.pbFrames = 0;
      rush.pbSince = 0;
    }
  }
  function drawBigPB(k, len) {
    const order = BIG.pbOrder && BIG.pbOrder.length ? BIG.pbOrder : [1, 2, 3, 2];
    const each = Math.max(0.02, BIG.pbEach);
    const i = rush.pbI; // v0.26 までは Math.floor(k / each)（コマが飛ぶと PB3 が出ないことがあった）
    const name = '6000_PB' + order[i % order.length];
    const p = len > 0 ? Math.min(1, Math.max(0, k / len)) : 1;
    const z = 1 + (BIG.pbZoomTo - 1) * p; // 一定の速さで少しずつ寄る
    ctx.fillStyle = '#000';
    ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    drawBigImg(name, z);
    const kk = rush.pbSince / each;
    const fl = BIG.pbFlash * Math.max(0, 1 - kk * 2.5);
    if (fl > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + fl.toFixed(3) + ')';
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    }
  }
  // v0.26：6000_Wait.png（k：出てからの秒、len：6000.png までの秒）
  //   寄った状態（6 と 0 が少し見切れる）→ ほんの少しずつ寄る（溜め）→ 最後の waitSnap 秒で一気に元の大きさへ「どーん」
  function waitZoomAt(k, len) {
    const snapAt = Math.max(0, len - BIG.waitSnap);
    if (k < snapAt) {
      const p = snapAt > 0 ? k / snapAt : 1;
      return BIG.waitZoom + (BIG.waitZoomEnd - BIG.waitZoom) * p;
    }
    const q = Math.min(1, (k - snapAt) / Math.max(0.01, BIG.waitSnap));
    const e = q * q * q * q; // ゆっくり動き出して一気に戻る（緩急）
    return BIG.waitZoomEnd + (1 - BIG.waitZoomEnd) * e;
  }
  function drawBigWait(k, len) {
    ctx.fillStyle = '#000';
    ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    drawBigImg('6000_Wait', waitZoomAt(k, len));
    // 出た瞬間だけ白く光る（PB の点滅からのつなぎ）
    const fl = Math.max(0, 0.5 * (1 - k / 0.15));
    if (fl > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + fl.toFixed(3) + ')';
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    }
  }
  // v0.26：6000.png ＋ 金のキラキラ → 虹のキラキラ（画面全体の上にのせる）
  //   0 秒：金色で画面がおおわれて、金の星がはじける → だんだん 6000.png が見えてくる
  //   rbSparkIn 秒から：虹色の星がきらきら → rbSparkOut 秒で消える
  //   出た瞬間は「どーん」の勢いで少しだけ揺れる
  function drawBig6000(k) {
    const sh = Math.max(0, 1 - k / 0.25);
    const sx = sh > 0 ? Math.sin(k * 90) * BIG.waitShake * sh : 0;
    const sy = sh > 0 ? Math.cos(k * 73) * BIG.waitShake * 0.6 * sh : 0;
    ctx.fillStyle = '#000';
    ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(LCD.x, LCD.y, LCD.w, LCD.h);
    ctx.clip();
    ctx.translate(sx, sy);
    drawBigImg('6000', 1 + 0.02 * sh);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(LCD.x, LCD.y, LCD.w, LCD.h);
    ctx.clip();
    drawGoldSparkle(k);
    drawRainbowSparkle(k);
    ctx.restore();
    drawFxSparks(); // （v0.25 までの 6000 のキラキラ。いまは何も出ない時もある）
  }
  // 金のキラキラ：金色の光で画面をおおう → 星がはじけて広がりながら消える
  function drawGoldSparkle(k) {
    const a0 = BIG.goldIn, a1 = BIG.goldOut;
    if (k < a0 || k > a1) return;
    const p = (k - a0) / Math.max(0.01, a1 - a0); // 0 → 1
    const cx = LCD.x + LCD.w / 2, cy = LCD.y + LCD.h / 2;
    // 金色のおおい（中心ほど明るい）
    const cover = BIG.goldCover * Math.pow(1 - p, 1.6);
    if (cover > 0.01) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, cover);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, LCD.w * 0.75);
      g.addColorStop(0, 'rgba(255,250,215,1)');
      g.addColorStop(0.35, 'rgba(255,214,90,1)');
      g.addColorStop(1, 'rgba(190,120,10,1)');
      ctx.fillStyle = g;
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
      ctx.restore();
    }
    // 金の星：中心から画面全体へ広がる
    const n = BIG.goldStars;
    for (let i = 0; i < n; i++) {
      const ang = seeded(i * 3.1 + 7) * Math.PI * 2;
      const dist = (0.15 + seeded(i * 5.7 + 2) * 0.95) * LCD.w * 0.62;
      const spd = 0.55 + seeded(i * 1.9 + 4) * 0.6;
      const r = Math.min(1, p * spd * 1.6);
      const ease = 1 - Math.pow(1 - r, 3);
      const x = cx + Math.cos(ang) * dist * ease;
      const y = cy + Math.sin(ang) * dist * ease * 0.8;
      const tw = 0.6 + 0.4 * Math.sin(k * 40 + i);
      const al = Math.min(1, (1 - p) * 1.8) * tw;
      const size = (3 + seeded(i * 9.3 + 1) * 6) * (1.2 - p * 0.5);
      drawStar(x, y, size, 'rgba(255,205,60,0.9)', al, true);
    }
  }
  // 虹のキラキラ：画面のあちこちで虹色の星がまたたく
  function drawRainbowSparkle(k) {
    const a0 = BIG.rbSparkIn, a1 = BIG.rbSparkOut;
    if (k < a0 || k > a1) return;
    const p = (k - a0) / Math.max(0.01, a1 - a0); // 0 → 1
    const whole = p < 0.15 ? p / 0.15 : Math.pow(1 - (p - 0.15) / 0.85, 1.3);
    // うっすら虹色の光（画面全体）
    if (whole > 0.01) {
      const sh = (k * 420) % 360;
      const g = ctx.createLinearGradient(LCD.x, LCD.y + LCD.h, LCD.x + LCD.w, LCD.y);
      for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, 'hsl(' + Math.round((sh + i * 60) % 360) + ',100%,60%)');
      ctx.save();
      ctx.globalAlpha = 0.28 * whole;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
      ctx.restore();
    }
    const n = BIG.rbStars;
    for (let i = 0; i < n; i++) {
      const born = seeded(i * 2.3 + 11) * 0.6;   // 星ごとに出る時間をずらす
      const life = 0.25 + seeded(i * 4.1 + 3) * 0.3;
      const q = (p - born) / life;
      if (q <= 0 || q >= 1) continue;
      const x = LCD.x + seeded(i * 6.7 + 5) * LCD.w;
      const y = LCD.y + seeded(i * 8.9 + 9) * LCD.h - q * 18;
      const hue = Math.round((seeded(i * 3.3 + 1) * 360 + k * 300) % 360);
      const size = 3 + seeded(i * 7.1 + 2) * 7;
      drawStar(x, y, size * (0.5 + Math.sin(q * Math.PI) * 0.7), hslaToRgba(hue, 0.9), Math.sin(q * Math.PI) * whole * 1.4, true);
    }
  }
  // drawStar は rgba(...) で色を受け取るので、色相から rgba を作る
  function hslaToRgba(h, a) {
    const f = (n) => {
      const kk = (n + h / 30) % 12;
      const c = 0.62 - 0.38 * Math.max(-1, Math.min(kk - 3, 9 - kk, 1));
      return Math.round(c * 255);
    };
    return 'rgba(' + f(0) + ',' + f(8) + ',' + f(4) + ',' + a + ')';
  }
  // 虹色のグラデーション（流れる）
  function drawRainbowLcd(a, time) {
    if (a <= 0) return;
    const sh = (time * BIG.rainbowSpeed) % 360;
    const g = ctx.createLinearGradient(LCD.x, LCD.y + LCD.h, LCD.x + LCD.w, LCD.y);
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, 'hsl(' + Math.round((sh + i * 60) % 360) + ',100%,60%)');
    ctx.save();
    ctx.globalAlpha = a;
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = g;
    ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    ctx.restore();
  }
  function drawRainbowFrame(a, time) {
    if (a <= 0 || !BIG.rainbowFrame) return;
    const sh = (time * BIG.rainbowSpeed) % 360;
    ctx.save();
    ctx.globalAlpha = a;
    const pad = 14;
    const g = ctx.createLinearGradient(LCD.x - pad, LCD.y - pad, LCD.x + LCD.w + pad, LCD.y + LCD.h + pad);
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, 'hsl(' + Math.round((sh + i * 60) % 360) + ',100%,60%)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 12;
    ctx.shadowColor = 'hsl(' + Math.round(sh) + ',100%,65%)';
    ctx.shadowBlur = 24;
    ctx.strokeRect(LCD.x - 8, LCD.y - 8, LCD.w + 16, LCD.h + 16);
    ctx.restore();
  }
  // 3 段目の虹色の濃さ（出てくる → 戻る直前まで）
  // 虹色の濃さ（0.72〜0.88 秒でなめらかに出る → stopRainbow() で消える）
  function rainbowAlpha() {
    if (!rush.big || rush.bigStage !== 3) return 0;
    const t = rush.stageT;
    const inA = rbSS(0.72, 0.88, t);
    const outA = rush.rbStop < 0 ? 1 : Math.max(0, 1 - (t - rush.rbStop) / Math.max(0.01, RAINBOW.stopFade));
    return inA * outA;
  }
  // 虹色を止める（実機の秒数がわかったら、ここを呼ぶ場所を合わせる）
  function stopRainbow() {
    if (rush.bigStage === 3 && rush.rbStop < 0) rush.rbStop = rush.stageT;
  }
  function smoothstep01(k) { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); }
  function rbSS(a, b, x) { return smoothstep01((x - a) / (b - a)); }
  function rbFr(x) { return x - Math.floor(x); }
  // 表 LT の c 秒の [色相, 明るさ]（色相は近い向きに回す）
  function rbLc(c) {
    const L = RAINBOW.LT, P = RAINBOW.loopSec;
    c = ((c % P) + P) % P;
    for (let i = 0; i < L.length - 1; i++) {
      const a = L[i], b = L[i + 1];
      if (c >= a[0] && c <= b[0]) {
        const u = (c - a[0]) / (b[0] - a[0]);
        const dh = ((b[1] - a[1] + 540) % 360) - 180;
        return [(a[1] + dh * u + 360) % 360, a[2] + (b[2] - a[2]) * u];
      }
    }
    return [270, 0.15];
  }
  // 表 TR の t 秒の [R, G, B]
  function rbTrc(t) {
    const T = RAINBOW.TR;
    if (t <= T[0][0]) return T[0][1];
    for (let i = 0; i < T.length - 1; i++) {
      const a = T[i], b = T[i + 1];
      if (t >= a[0] && t <= b[0]) {
        const u = (t - a[0]) / (b[0] - a[0]);
        return [0, 1, 2].map((k) => a[1][k] + (b[1][k] - a[1][k]) * u);
      }
    }
    return T[T.length - 1][1];
  }
  // 星・光の筋・雲の配置（試作と同じ乱数で 1 回だけ作る）
  const rbStars = [], rbStreaks = [], rbBlobs = [];
  (function buildRainbowParts() {
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 90; i++) rbStars.push([LCD.x + rnd() * LCD.w, LCD.y + rnd() * LCD.h, rnd() * 6, 0.6 + rnd() * 1.4]);
    for (let i = 0; i < 60; i++) rbStreaks.push([rnd() * 6.283, rnd(), 0.06 + rnd() * 0.16, 1 + rnd() * 1.6]);
    for (let i = 0; i < 16; i++) rbBlobs.push([i / 16 * 6.283 + rnd() * 0.3, rnd(), 0.7 + rnd() * 0.6]);
  })();
  // 重い時は雲と筋を減らす（虹色が出ている間の FPS を見る。1.0 → 最低 0.4 倍まで）
  const rbPerf = { scale: 1, acc: 0, frames: 0 };
  function rbWatchFps(dt) {
    if (!RAINBOW.autoLight || rainbowAlpha() <= 0) { rbPerf.acc = 0; rbPerf.frames = 0; return; }
    rbPerf.acc += dt;
    rbPerf.frames++;
    if (rbPerf.acc >= 0.5) {
      const fps = rbPerf.frames / rbPerf.acc;
      if (fps < 40 && rbPerf.scale > 0.4) rbPerf.scale = Math.max(0.4, rbPerf.scale - 0.2);
      rbPerf.acc = 0;
      rbPerf.frames = 0;
    }
  }
  // ③ の背景：切り替え演出（0〜0.8 秒）→ 虹色（中心から外へ色が流れる）。参考実装（試作）と同じ描き方
  function drawBreak3Bg(t) {
    const RA = RAINBOW;
    const CX = LCD.x + LCD.w / 2, CY = LCD.y + LCD.h * RA.centerY, R = RA.radius;
    const T = t + RA.timeOfs, dl = RA.delay, sp = RA.speed;
    ctx.save();
    ctx.fillStyle = '#03030a';
    ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    const ra = rbSS(0.72, 0.88, t);
    const ra2 = rainbowAlpha(); // stopRainbow() で消える分も入れた濃さ
    // 切り替え演出（虹色が出きるまで）
    if (ra < 1) {
      const c = rbTrc(t);
      const g = ctx.createRadialGradient(CX, CY, 10, CX, CY, R);
      g.addColorStop(0, 'rgb(' + (c[0] * 0.5 | 0) + ',' + (c[1] * 0.5 | 0) + ',' + (c[2] * 0.5 | 0) + ')');
      g.addColorStop(1, 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')');
      ctx.globalAlpha = 1 - ra;
      ctx.fillStyle = g;
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
      // 白い放射状の筋（44 本）
      const ry = (1 - ra) * rbSS(0.40, 0.45, t) * (1 - rbSS(0.50, 0.55, t));
      if (ry > 0) {
        ctx.globalAlpha = ry;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        for (let i = 0; i < 44; i++) {
          const a = i / 44 * 6.283 + 0.07;
          ctx.beginPath();
          ctx.moveTo(CX + Math.cos(a) * 40, CY + Math.sin(a) * 40);
          ctx.lineTo(CX + Math.cos(a) * R, CY + Math.sin(a) * R);
          ctx.stroke();
        }
      }
      // 黄緑と赤の円い弧（中心から広がる）
      const rg = rbSS(0.57, 0.62, t) * (1 - rbSS(0.74, 0.82, t));
      if (rg > 0) {
        ctx.globalAlpha = rg;
        ctx.lineWidth = 5;
        const rr = 110 + (t - 0.57) * 700;
        ctx.strokeStyle = 'hsl(80,100%,55%)';
        ctx.beginPath(); ctx.arc(CX, CY, rr, 0.5, 4.2); ctx.stroke();
        ctx.strokeStyle = 'hsl(0,100%,50%)';
        ctx.beginPath(); ctx.arc(CX, CY, rr + 22, 3.6, 6.0); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // 虹色
    if (ra2 > 0) {
      // 星（液晶全体で小さく瞬く）
      ctx.fillStyle = '#fff';
      const ns = Math.min(rbStars.length, Math.round(RA.stars));
      for (let i = 0; i < ns; i++) {
        const st = rbStars[i];
        const a = ra2 * (0.35 + 0.5 * Math.sin(T * 4 + st[2]));
        if (a <= 0) continue;
        ctx.globalAlpha = a;
        ctx.fillRect(st[0], st[1], st[3], st[3]);
      }
      // 中心から外へ色が流れる（中心は暗く、外ほど明るい）
      ctx.globalAlpha = ra2;
      const g2 = ctx.createRadialGradient(CX, CY, 5, CX, CY, R);
      for (let k = 0; k <= 10; k++) {
        const rho = k / 10, cc = rbLc(T - rho * dl);
        const al = Math.min(1, cc[1] * (0.08 + 0.92 * Math.pow(rho, 0.8))) * 0.85;
        g2.addColorStop(rho, 'hsla(' + cc[0].toFixed(0) + ',100%,50%,' + al.toFixed(3) + ')');
      }
      ctx.fillStyle = g2;
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
      // 雲と光の筋（加算合成）
      ctx.globalCompositeOperation = 'lighter';
      const nb = Math.min(rbBlobs.length, Math.round(RA.clouds * rbPerf.scale));
      for (let i = 0; i < nb; i++) {
        const b = rbBlobs[i];
        const rho = rbFr(T * sp * 0.8 + b[1]);
        const a = b[0] + Math.sin(T * 0.5 + i) * 0.1;
        const x = CX + Math.cos(a) * rho * R * 0.95, y = CY + Math.sin(a) * rho * R * 0.95;
        const rd = (40 + rho * 110) * b[2];
        const cc = rbLc(T - rho * dl);
        const al = Math.sin(Math.PI * rho) * (0.2 + 0.6 * cc[1]) * 0.7 * ra2;
        if (al <= 0.003) continue;
        const bg = ctx.createRadialGradient(x, y, 0, x, y, rd);
        bg.addColorStop(0, 'hsla(' + cc[0].toFixed(0) + ',100%,55%,' + al.toFixed(3) + ')');
        bg.addColorStop(1, 'hsla(' + cc[0].toFixed(0) + ',100%,55%,0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = bg;
        ctx.fillRect(x - rd, y - rd, rd * 2, rd * 2);
      }
      const n = Math.min(rbStreaks.length, Math.round(RA.streaks * rbPerf.scale));
      ctx.lineCap = 'round';
      ctx.globalAlpha = 1;
      for (let i = 0; i < n; i++) {
        const st = rbStreaks[i];
        const rho = rbFr(T * sp * 1.8 + st[1]);
        const rt = Math.max(0, rho - st[2]);
        const cc = rbLc(T - rho * dl);
        const al = Math.sin(Math.PI * rho) * (0.35 + 0.65 * cc[1]) * 0.9 * ra2;
        if (al <= 0.003) continue;
        ctx.strokeStyle = 'hsla(' + cc[0].toFixed(0) + ',100%,72%,' + al.toFixed(3) + ')';
        ctx.lineWidth = st[3];
        ctx.beginPath();
        ctx.moveTo(CX + Math.cos(st[0]) * rt * R, CY + Math.sin(st[0]) * rt * R);
        ctx.lineTo(CX + Math.cos(st[0]) * rho * R, CY + Math.sin(st[0]) * rho * R);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    // 黒くて細い横帯（液晶の上から 47%）
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(LCD.x, LCD.y + LCD.h * RA.centerY - RA.bandH / 2, LCD.w, RA.bandH);
    ctx.restore();
  }
  function drawBig(time) {
    const t = rush.stageT;
    const st = rush.bigStage;
    const F = RIZE_FALL;
    if (st === 1 || st === 2) {
      const upDone = bigUpDone();
      const waitAt = bigWaitAt();
      if (t < F.fall) {
        // 手が落ちている間：前の画面（3000 / Rize_Wait1）→ 落ちきる直前に白く飛ばす
        if (st === 1) {
          if (fxImgs.bonus) blit(fxImgs.bonus, 1, 1);
          drawFxSparks();
        } else {
          drawBigImg('Rize_Wait1', 1);
        }
        drawRizeFallFlash(t);
      } else if (t < upDone) {
        // 割れた画面 ＋ ガラスの破片
        drawBreakImg(st === 1 ? 'Rize_Break1' : 'Rize_Break2', t);
        drawGlass();
        drawRizeFallFlash(t);
      } else if (t < waitAt) {
        drawBigPop(st === 1 ? '4000' : '5000', t - upDone);
      } else {
        const k = t - waitAt;
        drawBigImg(st === 1 ? 'Rize_Wait1' : 'Rize_Wait2', 1);
        const fl = Math.max(0, 0.6 * (1 - k / 0.2));
        if (fl > 0) {
          ctx.fillStyle = 'rgba(255,255,255,' + fl.toFixed(3) + ')';
          ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
        }
      }
    } else if (st === 3) {
      // 0 秒から：切り替え演出 → 虹色 → 6.9 秒から 6000_PB1〜3 が点滅 → 8.63 秒から 6000_Wait
      drawBreak3Bg(t);
      const pbStart = pbStartAt();
      const waitStart = waitStartAt();
      if (!rush.rbTest && t >= waitStart) {
        drawBigWait(t - waitStart, rush.stageLen - waitStart);
      } else if (!rush.rbTest && t >= pbStart) {
        drawBigPB(t - pbStart, waitStart - pbStart);
      }
    } else if (st === 4) {
      drawBig6000(t); // v0.26：6000.png ＋ 金 → 虹のキラキラ（v0.25 までは drawBigPop('6000', t)）
    }
  }
  function randIn(a) { return a[0] + Math.random() * (a[1] - a[0]); }
  // ガラスの破片：手が当たった所を中心に、液晶全体から外へゆっくり飛び散る
  function spawnGlass() {
    glassFx.length = 0;
    const F = RIZE_FALL;
    const tg = rizeFallTarget();
    const ox = Math.max(LCD.x + 40, Math.min(LCD.x + LCD.w - 40, tg.x));
    const oy = Math.max(LCD.y + 40, Math.min(LCD.y + LCD.h - 40, tg.y - 40));
    const colors = ['210,238,255', '200,255,225', '235,215,255', '255,250,215'];
    for (let i = 0; i < F.shards; i++) {
      const ang = Math.random() * Math.PI * 2;
      // 半分は当たった所の近く、残りは液晶全体に散らばった所から
      const near = i % 2 === 0;
      const r0 = near ? 10 + Math.random() * 90 : 60 + Math.random() * 260;
      const x = ox + Math.cos(ang) * r0;
      const y = oy + Math.sin(ang) * r0 * 0.75;
      const sp = randIn(F.shardSpeed) * (near ? 1.25 : 1);
      const size = randIn(F.shardSize);
      const n = 3 + Math.floor(Math.random() * 3);
      const pts = [];
      const a0 = Math.random() * Math.PI * 2;
      for (let k = 0; k < n; k++) {
        const a = a0 + (k / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.9;
        const rr = size * (0.45 + Math.random() * 0.55);
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
      }
      glassFx.push({
        x: x, y: y,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 35,
        rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 3.2,
        pts: pts, col: colors[Math.floor(Math.random() * colors.length)],
        t: 0, life: randIn(F.shardLife)
      });
    }
  }
  function updateGlass(dt) {
    for (const g of glassFx) {
      g.t += dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.vy += RIZE_FALL.shardGravity * dt;
      g.vx *= 1 - 0.4 * dt; // 少しずつ減速（ゆっくり舞う）
      g.rot += g.vr * dt;
    }
    for (let i = glassFx.length - 1; i >= 0; i--) {
      if (glassFx[i].t >= glassFx[i].life) glassFx.splice(i, 1);
    }
  }
  function drawGlass() {
    if (!glassFx.length) return;
    ctx.save();
    ctx.lineJoin = 'round';
    for (const g of glassFx) {
      let a = 1;
      if (g.t < 0.08) a = g.t / 0.08;
      else if (g.t > g.life * 0.6) a = Math.max(0, (g.life - g.t) / (g.life * 0.4));
      if (a <= 0) continue;
      // くるくる回るので、面の明るさを回転に合わせて変える（光が反射する感じ）
      const shine = 0.5 + 0.5 * Math.abs(Math.sin(g.rot * 1.7));
      ctx.setTransform(scale, 0, 0, scale, 0, 0); // 破片ごとに位置と回転をやり直す
      ctx.translate(g.x, g.y);
      ctx.rotate(g.rot);
      ctx.beginPath();
      ctx.moveTo(g.pts[0][0], g.pts[0][1]);
      for (let k = 1; k < g.pts.length; k++) ctx.lineTo(g.pts[k][0], g.pts[k][1]);
      ctx.closePath();
      ctx.fillStyle = 'rgba(' + g.col + ',' + (a * (0.18 + 0.32 * shine)).toFixed(3) + ')';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,' + (a * (0.5 + 0.45 * shine)).toFixed(3) + ')';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // 一辺だけ強く光らせる
      ctx.beginPath();
      ctx.moveTo(g.pts[0][0], g.pts[0][1]);
      ctx.lineTo(g.pts[1][0], g.pts[1][1]);
      ctx.strokeStyle = 'rgba(255,255,255,' + (a * shine).toFixed(3) + ')';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    ctx.restore();
  }
  // 割れた画面（Rize_Break1/2.png）：液晶いっぱいに（縦横比はそのまま、はみ出しは切る）。四辺を RIZE_FALL.crop ずつ切って枠を隠す
  function drawRizeFallImg(d) { drawBreakImg('Rize_Break1', d); } // v0.19 の名前（残しておく）
  function drawBreakImg(name, d) {
    const F = RIZE_FALL;
    const k = Math.min(1, Math.max(0, (d - F.fall) / 0.5));
    const z = 1 + F.zoom * Math.pow(1 - k, 2);
    ctx.save();
    ctx.translate(LCD.x + LCD.w / 2, LCD.y + LCD.h / 2);
    ctx.scale(z, z);
    const img = fxImgs.big[name];
    if (img) {
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      let sx = iw * F.crop, sy = ih * F.crop;
      let sw = iw - sx * 2, sh = ih - sy * 2;
      const want = LCD.w / LCD.h;
      if (sw / sh > want) { const nw = sh * want; sx += (sw - nw) / 2; sw = nw; }
      else { const nh = sw / want; sy += (sh - nh) / 2; sh = nh; }
      ctx.drawImage(img, sx, sy, sw, sh, -LCD.w / 2, -LCD.h / 2, LCD.w, LCD.h);
    } else {
      // 画像が無い時の代わり（キャラは描かない）
      ctx.fillStyle = '#1a0d22';
      ctx.fillRect(-LCD.w / 2, -LCD.h / 2, LCD.w, LCD.h);
      ctx.fillStyle = '#e8c8ff';
      ctx.font = '700 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, 0, 0);
    }
    ctx.restore();
  }
  // 白い光・暗転（液晶の中だけ。手は液晶より手前なので光らない）
  function drawRizeFallFlash(d) {
    const F = RIZE_FALL;
    let col = null, a = 0;
    if (d < F.fall) {
      a = Math.min(1, Math.max(0, (d - (F.fall - F.whiteUp)) / F.whiteUp));
      col = '255,255,255';
    } else if (d < F.fall + F.black) {
      a = F.blackAlpha;
      col = '0,0,0';
    } else {
      const k = (d - F.fall - F.black) / F.whiteFade;
      if (k < 1) { a = F.whiteStart * (1 - k); col = '255,255,255'; }
    }
    if (col && a > 0) {
      ctx.fillStyle = 'rgba(' + col + ',' + a.toFixed(3) + ')';
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    }
  }

  function drawLcdOverlay() {
    const t = performance.now() / 1000;
    ctx.save();
    ctx.beginPath();
    ctx.rect(LCD.x, LCD.y, LCD.w, LCD.h);
    ctx.clip();
    if (game.phase === 'rush') {
      drawReels();
      drawStock(t);
      drawStockFx();
      drawRemain();
      drawGoldNumber(String(Math.floor(rush.shownTotal)),
        LCD.x + OVL.total.right, LCD.y + OVL.total.base, OVL.total.size, LCD.x + OVL.total.minLeft, t);
      drawBigCount();
    } else if (game.phase === 'rize') {
      drawRize();
    } else if (game.phase === 'bonus') {
      drawBonus(t);
    } else if (game.phase === 'result') {
      drawResultText(String(rush.bonus), LCD.x + OVL.resBonus.x, LCD.y + OVL.resBonus.base, OVL.resBonus.size, 'left');
      drawResultText(String(rush.total), LCD.x + OVL.resPt.right, LCD.y + OVL.resPt.base, OVL.resPt.size, 'right', LCD.x + OVL.resPt.left);
    }
    ctx.restore();
  }

  /* ========= 役物（金木の顔・手）を描く ========= */
  function lerpN(a, b, k) { return a + (b - a) * k; }
  function easeInOut(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
  // 画像を中心 (x, y)・幅 w・傾き rot で描く。画像が無い時は枠と文字で代用（キャラは描かない）
  function drawYakuPart(img, x, y, w, rot, label, glow) {
    const h = img ? w * (img.naturalHeight || img.height) / (img.naturalWidth || img.width) : w * 0.75;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    if (glow) { // 役物を色付きで光らせる（画像の形にそって光る）
      ctx.shadowColor = glow;
      ctx.shadowBlur = 36;
    }
    if (img) {
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    } else {
      ctx.fillStyle = 'rgba(255,190,150,0.18)';
      ctx.strokeStyle = 'rgba(255,190,150,0.8)';
      ctx.lineWidth = 2;
      ctx.fillRect(-w * 0.35, -h * 0.35, w * 0.7, h * 0.7);
      ctx.strokeRect(-w * 0.35, -h * 0.35, w * 0.7, h * 0.7);
      ctx.fillStyle = 'rgba(255,220,200,0.95)';
      ctx.font = '700 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 0);
    }
    ctx.restore();
  }
  // 顔の暗さ（0〜1。1 で真っ黒）。③ は 0.05〜0.2 秒で明るさ 50% にして、戻る時に明るく戻す
  //   v0.22：ふだんは少し暗い（YAKU_DIM）。③ で落ちてから 6000.png までは「少し暗い ⇔ 元の明るさ」で点滅
  //   （v0.21 の「③ で明るさ 50%」は、この点滅に置き換えた）
  function yakuFlash3() {
    return rush.big && rush.bigStage === 3 && game.phase === 'bonus';
  }
  function yakuDimNow() {
    if (yakuFlash3()) return Math.floor(rush.stageT / BIG.flash3) % 2 === 0 ? 0 : YAKU_DIM;
    return YAKU_DIM;
  }
  function faceDarkAmount() {
    return Math.max(yaku.dark * RIZE_FALL.faceDark, yakuDimNow());
  }
  // 手の暗さ（顔と同じ。レインボーで光っている間は暗くしない）
  function handDarkAmount() {
    return yakuDimNow();
  }
  // 手のレインボー点滅をする時か
  function handRainbowOn() {
    if (game.phase === 'rize') return rush.rizeT < HAND_RAINBOW.rize;
    if (game.phase !== 'bonus') return false;
    if (!rush.big || rush.bigStage === 0) return true; // 3000.png が出ている間（6000 当選は最初の手落ちまで）
    if (rush.bigStage === 3) return rush.stageT >= HAND_RAINBOW.b3[0] && rush.stageT < HAND_RAINBOW.b3[1];
    if (rush.bigStage === 4) return rush.stageT < HAND_RAINBOW.s6000;
    return false;
  }
  // 色を付けた手（色ごとに 1 枚だけ作って使い回す）。黒い爪・輪郭は色を付けない
  const rainbowHandCache = [];
  let handSkinCv = null; // 手の画像から、暗い所（爪・輪郭）を抜いたもの
  function buildHandSkin(im) {
    const w = 560, h = Math.round(560 * (im.naturalHeight || 840) / (im.naturalWidth || 1120));
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    c.drawImage(im, 0, 0, w, h);
    const d = c.getImageData(0, 0, w, h);
    const px = d.data, th = HAND_RAINBOW.dark;
    for (let i = 0; i < px.length; i += 4) {
      const lum = px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
      if (lum < th) px[i + 3] = 0;                                  // 暗い所は色を付けない
      else if (lum < th + 40) px[i + 3] = px[i + 3] * (lum - th) / 40; // 境目はなだらかに
    }
    c.putImageData(d, 0, 0);
    return cv;
  }
  function rainbowHand(time) {
    const im = fxImgs.kHand;
    if (!im) return null;
    const n = HAND_RAINBOW.colors.length;
    const idx = Math.floor(time / HAND_RAINBOW.step) % n;
    if (rainbowHandCache[idx]) return rainbowHandCache[idx];
    try {
      if (!handSkinCv) handSkinCv = buildHandSkin(im);
      const w = handSkinCv.width, h = handSkinCv.height;
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const c = cv.getContext('2d');
      c.drawImage(im, 0, 0, w, h);                     // 元の手
      const tint = document.createElement('canvas');   // 色を付けた「爪を除いた手」
      tint.width = w; tint.height = h;
      const t = tint.getContext('2d');
      t.drawImage(handSkinCv, 0, 0);
      t.globalCompositeOperation = 'source-in';
      t.fillStyle = HAND_RAINBOW.colors[idx];
      t.fillRect(0, 0, w, h);
      c.globalAlpha = HAND_RAINBOW.tint;
      c.drawImage(tint, 0, 0);
      c.globalAlpha = 1;
      rainbowHandCache[idx] = cv;
      return cv;
    } catch (err) { return null; }
  }
  // 暗くした顔（1回だけ作って使い回す）
  let darkFaceCv = null;
  const darkCvCache = new Map(); // 画像ごとの「真っ黒にした形」（暗くする時に上に重ねる）
  function darkOf(im) {
    if (!im) return null;
    if (darkCvCache.has(im)) return darkCvCache.get(im);
    let cv = null;
    try {
      cv = document.createElement('canvas');
      cv.width = 560; cv.height = Math.round(560 * (im.naturalHeight || 840) / (im.naturalWidth || 1120));
      const c = cv.getContext('2d');
      c.drawImage(im, 0, 0, cv.width, cv.height);
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = '#000';
      c.fillRect(0, 0, cv.width, cv.height);
    } catch (err) { cv = null; }
    darkCvCache.set(im, cv);
    return cv;
  }
  function darkFace() {
    if (darkFaceCv || !fxImgs.kFace) return darkFaceCv;
    try {
      const im = fxImgs.kFace;
      const cv = document.createElement('canvas');
      cv.width = 560; cv.height = Math.round(560 * (im.naturalHeight || 840) / (im.naturalWidth || 1120));
      const c = cv.getContext('2d');
      c.drawImage(im, 0, 0, cv.width, cv.height);
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = '#000';
      c.fillRect(0, 0, cv.width, cv.height);
      darkFaceCv = cv;
    } catch (err) { darkFaceCv = null; }
    return darkFaceCv;
  }
  // 落ちきった後の跳ね（RIZE_FALL.land の順に、だんだん小さく）
  function landHop(t) {
    for (const hop of RIZE_FALL.land) {
      if (t < hop[1]) { const u = t / hop[1]; return 4 * hop[0] * u * (1 - u); }
      t -= hop[1];
    }
    return 0;
  }
  // 設定の「座標表示」：いまの顔と手の位置（画像の中心）・幅・傾きをリアルタイムで表示する
  const yakuPose = { face: null, hand: null };
  // v0.28：画面のズレ調べ用（座標表示 ON の時だけ、画面の下に出す）
  function drawLayoutInfo() {
    const vv = window.visualViewport;
    const r = canvas.getBoundingClientRect();
    const txt = 'inner ' + window.innerWidth + 'x' + window.innerHeight +
      (vv ? ' vv ' + vv.scale.toFixed(2) + ' off' + Math.round(vv.offsetLeft) + ',' + Math.round(vv.offsetTop) : '') +
      ' scr' + Math.round(window.scrollX) + ',' + Math.round(window.scrollY) +
      ' cv ' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height);
    ctx.save();
    ctx.font = '600 20px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(8, H - 34, ctx.measureText(txt).width + 12, 26);
    ctx.fillStyle = '#9dffb0';
    ctx.fillText(txt, 14, H - 21);
    ctx.restore();
  }
  function drawCoordInfo() {
    if (!debug.coord) return;
    drawLayoutInfo();
    if (game.phase === 'title') return;
    const rows = [['顔', yakuPose.face, '#ffd27a'], ['手', yakuPose.hand, '#7ad7ff']];
    ctx.save();
    ctx.font = '600 22px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    rows.forEach((r, i) => {
      const o = r[1];
      if (!o) return;
      // 画像の中心に十字を出す
      ctx.strokeStyle = r[2];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(o.x - 10, o.y); ctx.lineTo(o.x + 10, o.y);
      ctx.moveTo(o.x, o.y - 10); ctx.lineTo(o.x, o.y + 10);
      ctx.stroke();
      const txt = r[0] + ' x' + Math.round(o.x) + ' y' + Math.round(o.y) + ' w' + Math.round(o.w) + ' rot' + o.rot.toFixed(2);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(8, 22 + i * 32 - 14, ctx.measureText(txt).width + 12, 28);
      ctx.fillStyle = r[2];
      ctx.fillText(txt, 14, 22 + i * 32);
    });
    ctx.restore();
  }
  function drawYakumono() {
    if (game.phase === 'title') return; // タイトル画面の裏では出さない
    // 6000発演出 ③：液晶の周りの虹色（役物より奥）
    drawRainbowFrame(rainbowAlpha(), performance.now() / 1000);
    // 顔：ふだんは待機位置。6000発演出 ③ では液晶の正面に落ちる
    const f0 = YAKU.face, ft = yakuFace.target || YAKU.face;
    const fp = faceFallP();
    let fr = yakuFace.mode === 'fall' ? Math.min(1, fp * 1.6) : fp;
    // 上がる時：傾きは位置とは別に、tiltDur 秒で待機の傾きに戻す
    if (yakuFace.mode === 'rise' && yakuFace.tiltDur > 0) fr = yakuFace.riseFrom * (1 - Math.min(1, yakuFace.t / yakuFace.tiltDur));
    const f = { x: lerpN(f0.x, ft.x, fp), y: lerpN(f0.y, ft.y, fp), w: lerpN(f0.w, ft.w, fr), rot: lerpN(f0.rot, ft.rot, fr) };
    // 目：ふだんは暗い目。③ で顔が落ちている間だけ明るい目（上がり始めたら、また暗い目）
    const brightEye = rush.big && rush.bigStage === 3 && (yakuFace.mode === 'fall' || yakuFace.mode === 'down');
    const faceImg = brightEye ? fxImgs.kFace : (fxImgs.kFaceDark || fxImgs.kFace);
    drawYakuPart(faceImg, f.x, f.y, f.w, f.rot, '顔');
    yakuPose.face = f;
    // 顔を暗くする（暗い色の顔を上に重ねる）：ふだんは少し暗い・③ は点滅・割れた時はもっと暗い
    const fdk = faceDarkAmount();
    if (fdk > 0) {
      const dk = darkOf(faceImg);
      if (dk) {
        ctx.save();
        ctx.globalAlpha = fdk;
        drawYakuPart(dk, f.x, f.y, f.w, f.rot, '顔');
        ctx.restore();
      }
    }

    // 手
    const a = YAKU.hand, b = yaku.target || YAKU.handDown;
    let p = 0;          // 0＝待機、1＝液晶の正面
    let ox = 0, oy = 0, orot = 0; // 揺れ・弾み
    if (yaku.mode === 'shake') {
      // 落ちる前にガタガタ揺れる（だんだん強く）
      const k = Math.min(1, yaku.t / HAND_SHAKE);
      const amp = 2 + 4 * k;
      ox = Math.sin(yaku.t * 90) * amp;
      oy = Math.cos(yaku.t * 70) * amp * 0.5;
      orot = Math.sin(yaku.t * 80) * 0.03 * k;
    } else if (yaku.mode === 'fall') {
      const k = Math.min(1, yaku.t / yaku.fallDur);
      p = yaku.land ? Math.pow(k, RIZE_FALL.fallPow) : k * k; // だんだん速く（6000発演出は勢いよく）落ちる
    } else if (yaku.mode === 'down' && yaku.land) {
      p = 1;
      oy = -landHop(yaku.t); // 床に落とした物のように、小さく跳ねて止まる
    } else if (yaku.mode === 'down' && !yaku.bounce) {
      p = 1; // 弾まずにそのまま止まる（6000発演出）
    } else if (yaku.mode === 'down') {
      p = 1;
      // 落ちきった所で、上に小さく弾む
      const k = Math.min(1, yaku.t / HAND_BOUNCE);
      const damp = Math.pow(1 - k, 2);
      oy = -Math.abs(Math.sin(yaku.t * 16)) * 16 * damp;
      orot = Math.sin(yaku.t * 20) * 0.035 * damp;
    } else if (yaku.mode === 'rise') {
      const k = Math.min(1, yaku.t / (yaku.upDur || HAND_UP));
      p = yaku.riseFrom * (1 - (yaku.upLinear ? k : easeInOut(k))); // 6000発演出は一定の速さで戻る
    }
    // 向き・大きさは位置より少し早く戻る（落ちながら、まっすぐ前を向く）
    const r = yaku.mode === 'fall' ? Math.min(1, p * 1.6) : p;
    // ③：落ちる間の残像（少し前の位置を薄く重ねる）
    if (yaku.trail && yaku.mode === 'fall' && fxImgs.kHand) {
      for (const tr of BIG.trail) {
        const tt = yaku.t - tr[0];
        if (tt <= 0) continue;
        const kk = Math.min(1, tt / yaku.fallDur);
        const pp = yaku.land ? Math.pow(kk, RIZE_FALL.fallPow) : kk * kk;
        const rr = Math.min(1, pp * 1.6);
        ctx.save();
        ctx.globalAlpha = tr[1];
        drawYakuPart(fxImgs.kHand, lerpN(a.x, b.x, pp), lerpN(a.y, b.y, pp), lerpN(a.w, b.w, rr), lerpN(a.rot, b.rot, rr), '手');
        ctx.restore();
      }
    }
    // ③：落ち始めの 0.1 秒、手が 赤 → 青 → 緑 → オレンジ と光る
    let glow = null;
    if (yaku.trail && rush.big && rush.bigStage === 3 && rush.stageT < BIG.glowTime) {
      const gi = Math.min(BIG.glowColors.length - 1, Math.floor(rush.stageT / (BIG.glowTime / BIG.glowColors.length)));
      glow = BIG.glowColors[gi];
    }
    const hx = lerpN(a.x, b.x, p) + ox, hy = lerpN(a.y, b.y, p) + oy;
    const hw = lerpN(a.w, b.w, r), hr = lerpN(a.rot, b.rot, r) + orot;
    yakuPose.hand = { x: hx, y: hy, w: hw, rot: hr };
    // レインボー点滅（3000 の間・Rize.mp3 の最初・Rize_Break3 の後半・6000 の最初）
    const now = performance.now() / 1000;
    const rbCv = handRainbowOn() ? rainbowHand(now) : null;
    if (rbCv) {
      const gc = HAND_RAINBOW.colors[Math.floor(now / HAND_RAINBOW.step) % HAND_RAINBOW.colors.length];
      drawYakuPart(rbCv, hx, hy, hw, hr, '手', gc);
    } else {
      drawYakuPart(fxImgs.kHand, hx, hy, hw, hr, '手', glow);
      // 手もふだんは少し暗い（③ は顔と一緒に点滅）
      const hdk = handDarkAmount();
      const dh = hdk > 0 ? darkOf(fxImgs.kHand) : null;
      if (dh) {
        ctx.save();
        ctx.globalAlpha = hdk;
        drawYakuPart(dh, hx, hy, hw, hr, '手');
        ctx.restore();
      }
    }

    // 落ちきった瞬間、液晶を白く光らせる
    if (yaku.mode === 'down' && yaku.bounce && yaku.t < 0.18) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,255,255,' + (0.45 * (1 - yaku.t / 0.18)).toFixed(3) + ')';
      ctx.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
      ctx.restore();
    }
  }

  // 盤面の動かない部分は、裏のキャンバスに1回だけ描いて使い回す（軽くするため）
  //   下の層：背景・液晶の下地 / 上の層：役物エリア・枠・レール・文字
  function drawBoardUnder(c) {
    // 盤面背景
    c.fillStyle = '#0a0d16';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#10162a';
    c.fillRect(0, 0, W, BOARD_H);
    c.strokeStyle = '#2a3558';
    c.lineWidth = 2;
    c.strokeRect(1, 1, W - 2, BOARD_H - 2);

    // 液晶（欠けずに全体が見える）
    c.save();
    c.fillStyle = '#1a1030';
    c.fillRect(LCD.x, LCD.y, LCD.w, LCD.h);
    c.strokeStyle = 'rgba(255,255,255,0.12)';
    c.lineWidth = 1;
    for (let gx = LCD.x; gx <= LCD.x + LCD.w; gx += 60) {
      c.beginPath(); c.moveTo(gx, LCD.y); c.lineTo(gx, LCD.y + LCD.h); c.stroke();
    }
    for (let gy = LCD.y; gy <= LCD.y + LCD.h; gy += 60) {
      c.beginPath(); c.moveTo(LCD.x, gy); c.lineTo(LCD.x + LCD.w, gy); c.stroke();
    }
    c.fillStyle = '#d9c8ff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 40px sans-serif';
    c.fillText('液晶', LCD.x + LCD.w / 2, LCD.y + LCD.h / 2 - 28);
    c.font = '600 30px sans-serif';
    c.fillText('560 × 420', LCD.x + LCD.w / 2, LCD.y + LCD.h / 2 + 18);
    c.font = '400 22px sans-serif';
    c.fillStyle = '#a79cc8';
    c.fillText('素材は2倍の 1120 × 840 で作成', LCD.x + LCD.w / 2, LCD.y + LCD.h / 2 + 58);
    c.restore();
  }
  function drawBoardOver(c) {
    // 役物エリア（仮表示：役物の素材が読めたら出さない）
    if (!fxImgs.kFace && !fxImgs.kHand) {
    c.save();
    c.setLineDash([10, 8]);
    c.strokeStyle = 'rgba(255,170,120,0.55)';
    c.lineWidth = 2;
    c.strokeRect(YAKUMONO.x, YAKUMONO.y, YAKUMONO.w, YAKUMONO.h);
    c.setLineDash([]);
    c.fillStyle = 'rgba(255,190,150,0.75)';
    c.font = '400 22px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('役物エリア（あとで素材を置く）', YAKUMONO.x + YAKUMONO.w / 2, YAKUMONO.y + YAKUMONO.h / 2);
    c.restore();
    }

    // 液晶の枠
    c.save();
    c.strokeStyle = 'rgba(217,200,255,0.7)';
    c.lineWidth = 2;
    c.strokeRect(LCD.x, LCD.y, LCD.w, LCD.h);
    c.restore();

    // 透明レール（帯）
    c.beginPath();
    polyPath(c, railBand);
    c.closePath();
    c.fillStyle = 'rgba(255,255,255,0.09)';
    c.fill();

    // レール壁
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.lineWidth = 2.5;
    c.beginPath(); polyPath(c, outerWall); c.stroke();
    c.beginPath(); polyPath(c, innerWall); c.stroke();

    // 発射位置マーカー
    c.fillStyle = '#ffb74d';
    c.beginPath();
    c.arc(launchMid[0], launchMid[1], 6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffd9a0';
    c.font = '400 22px sans-serif';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText('発射', launchMid[0] + 40, launchMid[1] + 26);

    // ヘソセンサー
    const sx1 = SENSOR.x1, sx2 = SENSOR.x2;
    c.strokeStyle = 'rgba(255,120,120,0.9)';
    c.lineWidth = 3;
    c.setLineDash([6, 6]);
    c.beginPath(); c.moveTo(sx1, SENSOR.y); c.lineTo(sx2, SENSOR.y); c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#ff9a9a';
    c.font = '600 26px sans-serif';
    c.textAlign = 'center';
    c.fillText('ヘソ', (sx1 + sx2) / 2, SENSOR.y + 40);

    // サイズ表記
    c.fillStyle = 'rgba(200,210,235,0.55)';
    c.font = '400 20px sans-serif';
    c.textAlign = 'left';
    c.fillText('盤面 750×1000 / 基盤 v0.30', 16, 984);

  }
  const underCv = document.createElement('canvas');
  const overCv = document.createElement('canvas');
  // 文字の形を本体と同じにするため、見えない場所でページの中（日本語扱い）に置く
  const layerHolder = document.createElement('div');
  layerHolder.setAttribute('aria-hidden', 'true');
  layerHolder.lang = 'ja';
  layerHolder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none;';
  underCv.style.display = 'none';
  overCv.style.display = 'none';
  layerHolder.appendChild(underCv);
  layerHolder.appendChild(overCv);
  document.body.appendChild(layerHolder);
  let boardLayerKey = '';
  let boardLayersOk = false;
  function buildBoardLayers() {
    const key = canvas.width + 'x' + canvas.height + '@' + scale;
    if (key === boardLayerKey) return;
    boardLayerKey = key;
    try {
      underCv.width = canvas.width; underCv.height = canvas.height;
      overCv.width = canvas.width; overCv.height = canvas.height;
      const u = underCv.getContext('2d');
      const o = overCv.getContext('2d');
      if (!u || !o) throw new Error('canvas');
      u.setTransform(scale, 0, 0, scale, 0, 0);
      drawBoardUnder(u);
      o.setTransform(scale, 0, 0, scale, 0, 0);
      drawBoardOver(o);
      boardLayersOk = true;
    } catch (err) {
      boardLayersOk = false;
    }
  }
  // 文字（フォント）の読み込みが終わったら、作り置きを描き直す
  function invalidateBoardLayers() { boardLayerKey = ''; }
  try {
    if (document.fonts) {
      if (document.fonts.ready) document.fonts.ready.then(invalidateBoardLayers);
      document.fonts.addEventListener('loadingdone', invalidateBoardLayers);
    }
  } catch (err) { /* 無視 */ }
  window.addEventListener('load', invalidateBoardLayers);
  function pasteLayer(cv) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(cv, 0, 0);
    ctx.restore();
  }

  function drawBoard() {
    buildBoardLayers();
    if (boardLayersOk) pasteLayer(underCv);
    else drawBoardUnder(ctx);
    const lcdImg = currentLcdImage();
    if (lcdImg) ctx.drawImage(lcdImg, LCD.x, LCD.y, LCD.w, LCD.h);
    drawLcdOverlay(); // 残り・TOTAL・リザルトの数字

    if (boardLayersOk) pasteLayer(overCv);
    else drawBoardOver(ctx);

    // 役物（金木の顔・手）：液晶や枠より手前
    drawYakumono();
    drawCoordInfo();

    // デバッグモードで遊んでいる時の目印（最高記録は更新しない）
    if (rush.debugRun && game.phase !== 'title') {
      ctx.save();
      ctx.fillStyle = 'rgba(255,110,110,0.9)';
      ctx.font = '700 22px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('DEBUG（記録しない）', 16, 952);
      ctx.restore();
    }

    // 入賞フラッシュ
    for (const f of state.flashes) {
      const k = f.t / 0.6;
      ctx.strokeStyle = 'rgba(255,230,120,' + (1 - k).toFixed(3) + ')';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 14 + k * 50, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 玉
    for (const b of state.balls) {
      const g = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, BALL_R);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.6, '#c4ccd8');
      g.addColorStop(1, '#6d7686');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
    }

  }

  function render() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawBoard();
  }

  let lastT = performance.now();
  function loop(now) {
    const dt = (now - lastT) / 1000;
    lastT = now;
    update(dt);
    render();
    updateExitBtn();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  /* ========= 入力（ボタン長押しで連射） ========= */
  const btn = document.getElementById('fireBtn');
  let repeatTimer = null;

  function startFire() {
    fire();
    btn.classList.add('pressed');
    if (repeatTimer) clearInterval(repeatTimer);
    repeatTimer = setInterval(fire, 40); // 長押し中は0.5秒たつたびに自動で1球
  }
  function stopFire() {
    btn.classList.remove('pressed');
    if (repeatTimer) {
      clearInterval(repeatTimer);
      repeatTimer = null;
    }
  }

  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { btn.setPointerCapture(e.pointerId); } catch (err) { /* 無視 */ }
    startFire();
  });
  btn.addEventListener('pointerup', stopFire);
  btn.addEventListener('pointercancel', stopFire);
  btn.addEventListener('lostpointercapture', stopFire);
  window.addEventListener('blur', stopFire);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (game.phase === 'title') { beginIntro(); return; }
      if (game.phase === 'result') {
        if (!retryBtn.classList.contains('wait')) backToTitle();
        return;
      }
      if (!e.repeat) startFire();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') stopFire();
  });

  /* ========= 音量 ON/OFF ボタン（右上の 🔊） ========= */
  const soundBtn = document.getElementById('soundBtn');
  function applySound() {
    if (masterGain && actx) {
      try {
        masterGain.gain.cancelScheduledValues(actx.currentTime);
        masterGain.gain.setValueAtTime(soundOn ? 1 : 0, actx.currentTime);
      } catch (err) { masterGain.gain.value = soundOn ? 1 : 0; }
    }
    allSnds.forEach((a) => { if (a.el) a.el.muted = !soundOn; });
    if (soundBtn) {
      soundBtn.textContent = soundOn ? '🔊' : '🔇';
      soundBtn.classList.toggle('off', !soundOn);
      soundBtn.setAttribute('aria-pressed', soundOn ? 'false' : 'true');
    }
  }
  if (soundBtn) {
    soundBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      soundOn = !soundOn;
      try { localStorage.setItem(SOUND_KEY, soundOn ? '1' : '0'); } catch (err) { /* 保存できなくても動く */ }
      unlockAudioCtx();
      applySound();
      try { soundBtn.blur(); } catch (err) { /* 無視 */ }
    });
  }
  applySound();

  /* ========= ルール（タイトルの「ルール」ボタン）：ポップアップ ========= */
  const ruleBtn = document.getElementById('ruleBtn');
  const rulePanel = document.getElementById('rulePanel');
  const ruleClose = document.getElementById('ruleClose');
  function openRule() {
    if (game.phase !== 'title' || !rulePanel) return;
    rulePanel.classList.remove('hide');
  }
  function closeRule() {
    if (rulePanel) rulePanel.classList.add('hide');
  }
  if (ruleBtn) ruleBtn.addEventListener('click', (e) => { e.stopPropagation(); openRule(); });
  if (ruleClose) ruleClose.addEventListener('click', (e) => { e.stopPropagation(); closeRule(); });
  if (rulePanel) {
    // 枠の外（暗い所）をタップしても閉じる
    rulePanel.addEventListener('click', (e) => { if (e.target === rulePanel) closeRule(); });
  }

  /* ========= 設定（タイトル左上の ⚙️）：デバッグモード ========= */
  const setBtn = document.getElementById('setBtn');
  const setPanel = document.getElementById('setPanel');
  const dbgToggle = document.getElementById('dbgToggle');
  const dbgItems = document.getElementById('dbgItems');
  const dbgHitOn = document.getElementById('dbgHitOn');
  const dbgHitAt = document.getElementById('dbgHitAt');
  const dbgBig = document.getElementById('dbgBig');
  const dbgRb = document.getElementById('dbgRb');
  const setCoord = document.getElementById('setCoord');
  const setClose = document.getElementById('setClose');
  function applyDebugUi() {
    if (dbgToggle) {
      dbgToggle.textContent = debug.on ? 'ON' : 'OFF';
      dbgToggle.classList.toggle('on', debug.on);
      dbgToggle.setAttribute('aria-pressed', debug.on ? 'true' : 'false');
    }
    if (dbgItems) dbgItems.classList.toggle('hide', !debug.on);
    if (dbgHitOn) dbgHitOn.checked = debug.hitOn;
    if (dbgHitAt) dbgHitAt.value = String(debug.hitAt);
    if (dbgBig) dbgBig.checked = debug.big;
    if (dbgRb) dbgRb.checked = debug.rb;
    if (setCoord) setCoord.checked = debug.coord;
    if (setBtn) setBtn.classList.toggle('dbg', debug.on);
  }
  function openSettings() {
    if (game.phase !== 'title' || !setPanel) return;
    applyDebugUi();
    setPanel.classList.remove('hide');
  }
  function closeSettings() {
    if (setPanel) setPanel.classList.add('hide');
  }
  if (dbgHitAt) {
    for (let n = ST_SPINS; n >= 1; n--) {
      const op = document.createElement('option');
      op.value = String(n);
      op.textContent = String(n);
      dbgHitAt.appendChild(op);
    }
  }
  if (setBtn) setBtn.addEventListener('click', (e) => { e.stopPropagation(); openSettings(); });
  if (setClose) setClose.addEventListener('click', (e) => { e.stopPropagation(); closeSettings(); });
  if (setPanel) {
    // 枠の外（暗い所）をタップしても閉じる
    setPanel.addEventListener('click', (e) => { if (e.target === setPanel) closeSettings(); });
  }
  if (dbgToggle) {
    dbgToggle.addEventListener('click', (e) => {
      e.preventDefault();
      debug.on = !debug.on;
      saveDebug();
      applyDebugUi();
    });
  }
  if (dbgHitOn) dbgHitOn.addEventListener('change', () => { debug.hitOn = dbgHitOn.checked; saveDebug(); });
  if (dbgHitAt) {
    dbgHitAt.addEventListener('change', () => {
      const n = Math.floor(Number(dbgHitAt.value));
      if (n >= 1 && n <= ST_SPINS) debug.hitAt = n;
      saveDebug();
    });
  }
  if (dbgBig) dbgBig.addEventListener('change', () => { debug.big = dbgBig.checked; saveDebug(); });
  if (dbgRb) dbgRb.addEventListener('change', () => { debug.rb = dbgRb.checked; saveDebug(); });
  if (setCoord) setCoord.addEventListener('change', () => { debug.coord = setCoord.checked; saveDebug(); });
  applyDebugUi();

  /* ========= Safari対策（長押し・ダブルタップ・拡大） ========= */
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('selectstart', (e) => e.preventDefault());
  document.addEventListener('dragstart', (e) => e.preventDefault());
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => {
    document.addEventListener(n, (e) => e.preventDefault());
  });
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTouchEnd < 350 && e.target.tagName !== 'A') e.preventDefault();
    lastTouchEnd = now;
  }, { passive: false });
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) e.preventDefault();
  }, { passive: false });
  document.addEventListener('wheel', (e) => {
    if (e.ctrlKey) e.preventDefault();
  }, { passive: false });

  /* デバッグ用（テスト用の入口） */
  window.__pachi = { state, game, rush, fire, beginIntro, beginResult, backToTitle, onHeso, beginRize, beginBonus, startIntro, yaku, dropHand, raiseHand, YAKU, RIZE_FALL, BIG, debug, glassFx, startRizeFall, enterBig, yakuFace, RAINBOW, rbPerf, stopRainbow, HAND_RAINBOW, rizeOrig, Snd, actx, tintInfo: () => ({ cached: tintCache.size, queued: tintQueue.length }), FACE_FRAMES, sounds: { startBgm, keepBgm, rushBgm, resultBgm, rizeBgm, bonusBgm, break1Bgm, break2Bgm, break3Bgm, bgm6000, countVoices }, SENSOR, launchPos, launchDir, innerWall, outerWall, LCD };
})();
