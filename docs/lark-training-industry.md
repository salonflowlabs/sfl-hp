# Lark DX研修：業種別コースを足す手順

業種別コース（2026/12/16 時点：訪問看護・美容サロン・製造業）を1つ足すときの手順です。最後に `npm run check` を実行すると、載せ忘れ・ページ数や容量の食い違い・PDFに残った表記を見つけられます。

## 0. 受け取るもの

- 研修のPDF（下の「PDFの表記ルール」に沿ったもの）
- 研修料の書き方（決まるまでは「お見積もり」）

キー（URLとファイル名に使う英小文字）を決めます。例：`dental`（歯科）、`logistics`（物流）。以下では `<key>` と書きます。

## 1. PDFと閲覧用画像

1. PDFを `public/assets/pdf/sfl-lark-<key>-15h.pdf` に置く
2. 閲覧用画像を作る：`swift scripts/pdf-previews.swift public/assets/pdf/sfl-lark-<key>-15h.pdf public/assets/pdf/preview <key>`
   - 一覧のカードに表紙を出すので、`--cover` を付けて `<key>-cover.jpg` も作る
3. `public/assets/site/js/pdf-viewer.js` の `DOCS` に `<key>` を足す
   - `title`：`◯◯向け Lark DX研修 カリキュラム`（`◯◯向け` の部分が、検査でコース名として使われる）
   - `pdf`：`/assets/pdf/sfl-lark-<key>-15h.pdf?v=<日付>`
   - `file`：ダウンロード時の名前。`SFL_◯◯向けLarkDX研修_カリキュラム.pdf`
   - `width` `height`：画像を作ったときに表示される大きさ
   - `pages`：作った画像を全部
4. 容量の表記は「バイト数 ÷ 1,000,000 を小数2けた」（例：1,384,745 → 1.38MB）

## 2. 専用ページ

1. `public/lark-training/home-nursing/index.html` を写して、`public/lark-training/<key>/index.html` を作る
2. 中身はPDFに合わせて書き換える。`<head>` の title・description・canonical・OG・JSON-LD（パンくず・FAQ）も直す
3. 載せる順番は、ほかの業種と同じ。#roles（または #goals）→ #instructor → #curriculum → #case → #after → #guide → #faq → 末尾の帯
4. PDF欄（`pdf-box`）はページ上部と #curriculum の2か所。`data-pdf-view="<key>"` を付ける

## 3. ほかのページに載せる

| 場所 | 直すところ |
|---|---|
| `public/lark-training/index.html` | コース一覧の業種別カード（`id="course-<key>"`。上に `industry-cover` で `<key>-cover.jpg` を入れ、本文は `industry-card-body` に入れる。ほかのカードと同じ書き方）。料金欄「業種別コース」の文と `#guide` へのリンク。FAQ「業種別の研修はありますか？」の本文・リンク・JSON-LD（「◯つのコース」の数も）。meta description |
| `public/services/index.html` | `#lark-education` のリンク |
| `public/sitemap.xml` | `https://salonflowlab.com/lark-training/<key>/` |
| `public/internal/index.html` | 料金の掲載箇所・ページ一覧 |

CSS・JSを変えたときは、各ページの `?v=` を上げます。

## 4. 確認と公開

1. `npm run check`（`check:courses` が上の載せ漏れとPDFの中身を見る）・`git diff --check`・`node --check public/assets/site/js/*.js`
2. 手元（`python3 -m http.server 8123 --directory public`）で、新しいページと研修ページを PC と 390px 幅で見る。「PDFを見る」で開く・進む・閉じるを確かめる
3. 公開はオーナーの確認を取ってから（手順は AGENTS.md と `docs/deployment/`）

業種が6つを超えて手作業が重くなったら、業種ごとの中身を1つの表にまとめて、ページを自動で作る仕組みに切り替えます（2026/12/16 の打ち合わせで決めた目安）。

## PDFの表記ルール（PDFを作る人に渡す）

- **特定の会社向けの言い方を入れない**：「両社」「各社」「グループ共通」「御社」「貴社」、実在の会社名・店名・人名
- **作成途中の表記を入れない**：「案」「（案）」「ドラフト」「DRAFT」
- **表紙の形をそろえる**：右上に「企業内研修｜20XX年◯月版」、会社名は「合同会社SFL」
- **事例は架空と明記する**：数字・品名・時刻は架空の例として書く
- **時間の数え方をそろえる**：「全◯回・15時間」（標準学習時間）だけを書く。各回5分の小休止は標準学習時間に含め、「休憩」「休憩込み」「所要時間」は書かない（2026/12/19 オーナー決定）。一覧表の列名は「研修計」、講師の説明は「解説・進行」
- **1ファイルにまとめる**：サイトの表示を軽くするため、容量はおおむね3MBまで

`npm run check` は、上の表記のうち「両社」「各社」「グループ共通」「御社」「貴社」「カリキュラム案」「（案）」「ドラフト」「DRAFT」を見つけると止まります。「株式会社」「有限会社」は、注意として表示します。語を足すときは `scripts/check-courses.mjs` の `NG_WORDS` に書きます。
