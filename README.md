# 2D 水面エフェクト実験室

日本語 | [English](README.en.md)

[![森の池に水しぶきが上がり、オレンジの玉が浮かんでいる](images/hero.jpg)](https://kumi0708.github.io/2d-water-fx-lab/)

**3D を使わずに描いた水です。** 3D モデルも、カメラも、奥行きの計算もありません。平らな絵を重ねるだけで、波、屈折、反射、しぶきを作っています。

### ▶ [ブラウザで遊ぶ](https://kumi0708.github.io/2d-water-fx-lab/)

インストールは不要です。スマホでも動きます。技術を順に読みたい方は、[絵で見る解説記事](article/README.md)へどうぞ。

| 操作 | 起きること |
| --- | --- |
| 水面をタップ | しぶきが上がり、波が広がる |
| 空をタップ | 水滴が落ちてくる |
| 水中をタップ | 泡がわき、魚が逃げる |
| 玉をドラッグ | つかんで投げる、沈める |
| 背景をドラッグ、ホイール、ピンチ | 見わたす、拡大する |
| **分解して見る** | ベタ塗りの状態から、11 の効果を 1 つずつ足していく |

<table>
<tr>
<td width="60%"><img src="images/splash-realistic.gif" alt="本物の画風で水しぶきが上がる動画"></td>
<td><img src="images/splash-ukiyoe.gif" alt="浮世絵の画風で水しぶきが上がる動画"><br><img src="images/splash-biolum.gif" alt="夜光虫の画風で水しぶきが上がる動画"></td>
</tr>
</table>

![操作画面。右のパネルで、効果の ON/OFF、つまみの調整、途中の絵を見ることができる](images/screen.ja.jpg)

---

## 目次

- [ひと目でわかる仕組み](#ひと目でわかる仕組み)
- [11 の効果](#11-の効果)
- [主役の技術を図で](#主役の技術を図で): [波](#1-波は横一列の点だけ)・[奥行き](#2-奥行きは時間の遅れで描く)・[光の柱](#3-光の柱)・[しぶき](#4-しぶき)・[深さの色と反射](#5-深さの色と反射)・[浮く玉](#6-浮く玉)
- [9 つの画風](#9-つの画風)
- [景色も数式で描く](#景色も数式で描く)
- [2D ならではの近道](#2d-ならではの近道)
- [動かす、改造する](#動かす改造する)

---

## ひと目でわかる仕組み

池を横から切った断面として見ます。画面は 3 つの部分でできています。

1. **上: 空と岸**
2. **中: 水面の帯。** 向こう岸まで続く水面を、細い帯として描く
3. **下: 水の断面。** 底、水草、魚、光の柱が見える

1 コマの絵は、次の 6 枚の途中の絵から作ります。デモの「中身を見る → しくみ」で、動いている途中の絵を見られます。

| | | |
| --- | --- | --- |
| ![森の岸だけの絵](images/pass-backdrop.jpg)<br>**岸と空**<br>反射もしぶきも、この 1 枚をずらして使う | ![白い筋の絵](images/pass-beams.jpg)<br>**光の柱**<br>水面で曲がった光を足した明るさ | ![水底と魚の絵](images/pass-beneath.jpg)<br>**水の中**<br>屈折でゆらす前の、底と水草と魚 |
| ![青白い点の集まり](images/pass-splash.jpg)<br>**しぶきの濃さ**<br>ぼけた点の足し算 | ![部分ごとに色分けした絵](images/pass-ids.jpg)<br>**レイヤー番号**<br>輪郭線を引く場所を決める | ![V 字の模様](images/pass-waves.jpg)<br>**波の履歴**<br>横が場所、縦が時間 |

これを波の形に沿って重ね、にじみと色を整えると完成です。

![完成した絵](images/pass-final.jpg)

## 11 の効果

![ベタ塗りから 1 つずつ効果が増える動画](images/build.gif)

左が「足す前」、右が「足した後」です。同じ瞬間を、条件だけ変えて撮っています。

### 1. 透明
![](images/layer-bed.jpg)
ベタ塗りをやめて、水中の絵を見せます。まだ水には見えません。

### 2. 光の吸収
![](images/layer-depth.jpg)
光は水の中を進むほど弱くなります。青緑の水なら赤が先に消えるので、深いほど水の色に染まります。残る光は `exp(-距離 × 減りやすさ)` です。

### 3. 反射
![](images/layer-reflection.jpg)
岸の絵を、水際で上下に折り返して重ねます。別のカメラで撮り直す必要はありません。

### 4. フレネル
![](images/layer-fresnel.jpg)
水面は、浅い角度で見るほど鏡に近づきます。帯の奥ほど反射を強く、手前ほど底が透けるようにします。

### 5. 波
![](images/layer-waves.jpg)
横一列に並んだ点が、となりと引っぱり合って揺れます。この揺れが、反射にも屈折にも光にも使われます。

### 6. 屈折
![](images/layer-refraction.jpg)
水面が傾いた所では、水中の絵が傾きのぶんだけずれて見えます。

### 7. 集まる光
![](images/layer-caustics.jpg)
波はレンズのように光を集めます。重なった所が、光の柱と、底の網目になります。

### 8. さざ波
![](images/layer-micro.jpg)
計算するには細かすぎる波は、模様で傾きだけを足します。遠くて 1 画素より小さくなる波は、ちらつくので消します。

### 9. きらめき
![](images/layer-glints.jpg)
水面の傾きが、ちょうど太陽を映す向きになった所だけを光らせます。

### 10. 泡
![](images/layer-foam.jpg)
波が荒れた場所に「空気の量」をため、少しずつ減らします。細かい模様と比べて、多い所だけを白くします。

### 11. しぶき
![](images/layer-spray.jpg)
数百の粒を飛ばし、近い粒どうしをつなげて、水のかたまりに見せます。

---

## 主役の技術を図で

図の波や光は、デモと同じ計算コードを動かして描いたものです（[tools/diagrams.mjs](tools/diagrams.mjs)）。

### 1. 波は、横一列の点だけ

![点がとなりに引かれる図と、着水のあと波が左右へ広がる様子](images/fig-wave.ja.svg)

水面は 768 個の「高さ」でできています。どの点も、両どなりの平均へ近づこうとします。このルールだけで、たたいた所から波が左右へ伝わります。

実際には、これに 3 つの工夫を足しています。

- **水位を戻す弱い力。** 1 次元の波は、通りすぎた後に段差を残します。平らへ戻す力で消します。
- **粘り。** となりと速さをならし、ギザギザを防ぎます。
- **端の吸収。** 画面の端へ近づくほど波を弱め、跳ね返りをなくします。

コード: [docs/js/waves.mjs](docs/js/waves.mjs)

### 2. 奥行きは、時間の遅れで描く

![過去の波形を奥へ並べると、奥行きのある水面になる図](images/fig-delay.ja.svg)

このデモの中心になる考え方です。

手前で起きた波は、少し遅れて奥へ届きます。それなら、**奥の水面には、少し前の手前の水面を描けばよい**ことになります。過去 256 コマの波形を 1 枚の絵に記録しておき、奥の行ほど古い記録を読みます。面全体の計算をせずに、広がる波が見えます。

形は 2 つの方法で整えます。

- **行ごとの拡大率。** 奥の行ほど模様を縮めます。昔のゲーム機の「モード 7」と同じ、横 1 行ずつの遠近です。
- **手前が奥を隠す。** 画素ごとに手前から奥へ 22 歩進み、最初に届いた水面を描きます。その後、範囲を半分にする作業を 5 回くり返し、位置を細かく決めます。

コード: [docs/js/water.glsl.mjs](docs/js/water.glsl.mjs) の `climb` と `main`

### 3. 光の柱

![波の下で光の帯が曲がり、集まって明るい筋になる図](images/fig-rays.ja.svg)

水面に並べた 900 本の細い光の帯を、水へ通します。帯の右端と左端を別々に、**スネルの法則**で曲げます。

波の山の下では右端と左端が近づき、帯が細くなります。光の量は変わらないので、細いほど明るくします。最後に全部を足すと、集まった所が光の柱になります。浮き球の下では帯を暗くするので、影も落ちます。

水底の光の網は別の方法です。散らばった点に「いちばん近い点はどれか」で縄張りを作り、その境目を光らせます（ボロノイ図）。

コード: [docs/js/scene.glsl.mjs](docs/js/scene.glsl.mjs) の `beamVertex`

### 4. しぶき

![ぼけた点を足し、しきい値で切ると、つながった形になる図](images/fig-blobs.ja.svg)

粒をそのまま描くと、ばらばらの点に見えます。そこで、ふちをぼかした点を足し合わせ、濃さが 0.42 を超えた所だけを水とみなします。近い粒は自然につながり、離れるとちぎれます。**メタボール**という方法です。

着水では、左右 2 枚のひれの形に粒を飛ばします。0.2 秒ほど後に、中央から細い水柱を立てます。先に飛び出した粒ほど速いので、根元から先までつながった膜になります。

透けた水の質感は、濃さの傾きから作ります。傾きの向きに岸の絵をずらすと、うしろの景色がゆがんで見えます。

コード: [docs/js/actors.mjs](docs/js/actors.mjs) の `Spray`

### 5. 深さの色と反射

![色ごとに光が減る曲線と、奥ほど反射が強くなる曲線](images/fig-curves.ja.svg)

左は、水の中を進んだ後に残る光です。**水の色に多く含まれる色ほど、減りにくく**しています。そのため水の色を 1 つ選ぶだけで、青い氷も緑の沼も、それらしい深さになります。

右は、水面の帯で反射がどれだけ強いかを表します。

コード: [docs/js/water.glsl.mjs](docs/js/water.glsl.mjs) の `through` と `paintSurface`

### 6. 浮く玉

![沈んだ面積と浮力の関係](images/fig-float.ja.svg)

玉には、沈んだ面積のぶんだけ上向きの力がかかります（**アルキメデスの原理**）。玉の重さは水の 0.4 倍なので、4 割沈んだ所でつり合います。

玉が沈むと、押しのけた水のぶんだけ周りの水面を持ち上げます。玉が波を立て、波が玉を揺らします。

---

## 9 つの画風

![9 つの画風が切り替わる動画](images/looks.gif)

**9 つとも、同じ水と同じシェーダー**（画素の色を決めるプログラム）です。違うのは設定の数字だけなので、切り替えると途中の絵がなめらかに変化します。設定は [docs/js/looks.mjs](docs/js/looks.mjs) にまとまっています。

| | | |
| --- | --- | --- |
| [![](images/look-realistic.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?look=realistic)<br>**本物**<br>11 の効果をすべて重ねる | [![](images/look-cel.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?look=cel)<br>**セル画**<br>反射を消し、光の網を水面へ上げて、くっきり切り抜く | [![](images/look-ukiyoe.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?look=ukiyoe)<br>**浮世絵**<br>波の高さが同じ所に線を引く。輪郭は墨、仕上げに紙の目 |
| [![](images/look-pixel.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?look=pixel)<br>**ドット絵**<br>最初から小さな絵として描き、32 色と市松模様で塗る | [![](images/look-biolum.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?look=biolum)<br>**夜光虫**<br>波の傾きが急な所だけ、光の粒を灯す | [![](images/look-synthwave.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?look=synthwave)<br>**シンセウェーブ**<br>光の網の乱れを 0 にする。すると、まっすぐな格子になる |
| [![](images/look-lava.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?look=lava)<br>**溶岩**<br>岩の皮を浮かべ、光の網を割れ目に見せる | [![](images/look-ice.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?look=ice)<br>**氷**<br>波と時間を止める。光の網が割れ目になる | [![](images/look-swamp.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?look=swamp)<br>**沼**<br>光を強く吸う水に、浮き草。水がはねると草がどく |

輪郭線の引き方にも工夫があります。3D なら奥行きの差を使う所ですが、このデモには奥行きがありません。代わりに「岸は何番、水面は何番」という**レイヤー番号**を絵に書き込み、番号が変わる所に線を引きます。

## 景色も数式で描く

画像ファイルは 1 枚も使っていません。木、葉、シダ、岩、砂、魚まで、起動時にプログラムが描きます。

基本の道具は「絵筆」です。1 筆は、曲がった細長い帯です。太さや曲がり方を変えると、葉にも、草にも、枝にもなります。

絵には色を保存しません。明るさ、素材の種類、色のばらつき、形だけを残します。色は表示する時に決めるので、同じ木が昼の森にも、夜の影にも、雪の木にもなります。

コード: [docs/js/painter.mjs](docs/js/painter.mjs)

## 2D ならではの近道

正確な計算ではなく、それらしく見せている所です。

| 見えるもの | 本当にやっていること |
| --- | --- |
| 奥へ広がる波 | 手前の波の過去の形を並べている。奥から手前へ戻る波は出ない |
| 水面への映り込み | 岸の絵を折り返しただけ。玉やしぶきは映らない |
| 丸い玉 | 円の中で、光の当たり方だけを球のように計算 |
| 立体的なしぶき | 平らな濃さの絵から、傾きを読み取っている |
| 屈折 | 絵を引く場所をずらしている。光の道筋は追っていない |

そのぶん軽く動きます。Apple M2 で測ると、1600 × 900 の描画は 1 コマ 7〜10 ミリ秒でした。端末が重いと感じた時は、自動で絵の細かさを下げます。

---

## 動かす、改造する

依存ライブラリも、ビルド作業もありません。`docs/` をそのまま配信すれば動きます。必要なものは [Node.js](https://nodejs.org/) 22 以降です。

```bash
git clone https://github.com/kumi0708/2d-water-fx-lab.git
```

```bash
cd 2d-water-fx-lab && npm start
```

テストは `npm test` です。ブラウザでの確認や README の画像作りには、先に `npm install` が必要です。

| 命令 | 内容 |
| --- | --- |
| `npm start` | 手もとで開く |
| `npm test` | 波が暴れないか、玉が浮くか、設定に漏れがないか |
| `npm run check` | 本物のブラウザで、タップやドラッグを試す |
| `npm run bench` | 1 コマの描画時間を測る |
| `npm run media` | この README の写真と動画を作り直す |
| `npm run article` | 解説記事の表紙と図を作り直す |

| ファイル | 役割 |
| --- | --- |
| [waves.mjs](docs/js/waves.mjs) | 波の計算と、波の履歴 |
| [actors.mjs](docs/js/actors.mjs) | 玉、しぶき、泡、魚 |
| [painter.mjs](docs/js/painter.mjs) | 景色を描く絵筆 |
| [scene.glsl.mjs](docs/js/scene.glsl.mjs) | 空と岸、水の中、光の柱 |
| [water.glsl.mjs](docs/js/water.glsl.mjs) | 水面と断面。このデモの本体 |
| [finish.glsl.mjs](docs/js/finish.glsl.mjs) | にじみ、輪郭線、ドット化、紙の目 |
| [renderer.mjs](docs/js/renderer.mjs) | 描く順番 |
| [settings.mjs](docs/js/settings.mjs) | つまみの一覧 |
| [looks.mjs](docs/js/looks.mjs) | 9 つの画風 |

**画風を足すには**、`looks.mjs` に 1 つ書き足します。初期値と違う設定だけを書けば、ボタンも自動で増えます。

URL でも状態を指定できます。例: [`?look=ukiyoe`](https://kumi0708.github.io/2d-water-fx-lab/?look=ukiyoe)、[`?layers=bed,depth,waves`](https://kumi0708.github.io/2d-water-fx-lab/?layers=bed,depth,waves)、[`?ui=0`](https://kumi0708.github.io/2d-water-fx-lab/?ui=0)（操作画面を隠す）

## 元になった作品と参考文献

[dxu/wobble-fx](https://github.com/dxu/wobble-fx)（MIT）に刺激を受けて作りました。水を 11 の層に分ける見せ方と、9 つの画風という構成は、この作品の `realistic-water` と `stylized-water` によるものです。元の作品は three.js を使った 3D です。このリポジトリは 2D で作り直したもので、コードはすべて新しく書きました。

- Matthias Müller, *Fast Water Simulation for Games Using Height Fields*（GDC 2008）: 高さで表す水と、物体が水を押しのける考え方
- James F. Blinn, *A Generalization of Algebraic Surface Drawing*（1982）: メタボール
- Craig W. Reynolds, *Flocks, Herds, and Schools*（1987）: 魚の群れ
- Steven Worley, *A Cellular Texture Basis Function*（1996）: 光の網のもとになる模様
- Mark Jarzynski, Marc Olano, *Hash Functions for GPU Rendering*（JCGT 2020）: 乱数
- Krzysztof Narkowicz, *ACES Filmic Tone Mapping Curve*（2016）: 仕上げの色

## ライセンス

[MIT](LICENSE)
