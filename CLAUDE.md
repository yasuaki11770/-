# このリポジトリで作業するときの約束（Claude 向け）

ヤスさんが、スマホの Claude アプリから頼んで作っている作品集。GitHub Pages で公開（`main` ブランチ、`.nojekyll`）。
公開URL は `https://yasuaki11770.github.io/-/` ＋ フォルダ名。作品ごとの説明は README.md。

- クラウドのセッションからは github.io に接続できない（プロキシで拒否される）。確認は、リポジトリを `python3 -m http.server` で配って、Playwright（Chromium は入っている）で開く
- 作業は指定の `claude/…` ブランチに push。公開（main への取りこみ）はヤスさんが決める
- 返事・コミット・README は日本語。むずかしい言葉を使わず、何がどう変わったかを書く

## 作品の場所

| フォルダ | 作品 | 作り |
|---|---|---|
| `index.html`（一番上） | マジックシティ地下迷宮 | 1ファイル（three.js を CDN から） |
| `leo/` | 地下迷宮 ヤスとレオ | 上の別版。1ファイル。直しても上には反映されない |
| `bushou/` | 武将迷宮 ヤスとレオ | ヤスとレオの外伝。1ファイル |
| `kyukyu/` | その瞬間、あなたは（救急） | 1ファイル。教育目的のフィクション |
| `dokusho/` | 名作のなかへ（読書百選158冊） | 読書4サイトの**元** |
| `gogo/` | 午後の書斎 | dokusho から生成＋独自の作品 |
| `okurimono/` | 川村さんへの贈り物 | gogo から生成＋独自の作品 |
| `kodai/` | 古代図書館（三つをまとめた270作） | okurimono から生成。作品は三つのフォルダのものを読みこむ |
| `kobo/` | ヤスの工房（作品の入口） | 1ファイル。公開中の作品が増えたら `WORKS` に1行と `img/` に写真（贈り物は個人あてなので載せない） |

main に入っていない作品が `claude/…` ブランチに残っている（2026-11-28 時点で9本：haou・kessen・abake・saihai×2・baseball・tsunami・yasu1・keiba）。
新しく作る前に `git branch -r` と `git log origin/main..origin/<ブランチ>` で、同じものがないか確かめる。

## 読書の4サイト（いちばん手が入る所）

- 仕組み（`engine.js`・`index.html`・`art.js`）は `dokusho/` が元。gogo・okurimono・kodai のこの3つと `kodai/books.js` は**生成物なので直接直さない**
- 直したら `python3 gogo/build_from_dokusho.py` を1回。gogo → okurimono → kodai の順に自動で作りなおす
- ビルドは文字列の置換（`sub()`）で、置換の目印が見つからないと assert で止まる。dokusho の文を変えて止まったら、ビルドスクリプトの置換を合わせる。サイトごとの違いは、各ビルドスクリプトの置換で書く
- 4サイトは同じオリジン（yasuaki11770.github.io）なので、保存キーに接頭辞をつけて分けている：dokusho `yrt_*`／gogo `gogo_*`／okurimono `okuri_*`／kodai `kodai_*`（IndexedDB は meisaku・gogo・okurimono・kodai）。新しいキーを足したら、3つのビルドの名前替えの一覧にも足す
- キャッシュよけの `?v=YYMMDDHHMM`：dokusho/index.html は自分で上げる（`sed -i -E "s/\?v=[0-9]+\"/?v=$(date -u +%y%m%d%H%M)\"/g" dokusho/index.html`）。ほかの3つはビルドが上げる
- 作品のデータ：`<フォルダ>/ep_*.js` と `books.js`（okurimono の四つの棚は `THEMES`、「選んだわけ」で語る作品は `CHOSEN`）。kodai に作品が増えたら `kodai/categories.json` にも足す（足し忘れるとビルドが止まる）。古代図書館だけの作品は `kodai/ep_*.js` と `kodai/books_kodai.json`
- ホーム画面のアイコンと manifest：`node tools/icons/make_icons.js`
- オルゴール：mp3 を dokusho/ に置き、dokusho/engine.js の `SONGS` に1行。合成は `dokusho/tools/orgel*.py`。漢字にする道具は `dokusho/tools/kanji/`

## 書くときのルール（破らない）

- 著作権の保護期間中の作品は、本文・台詞・歌詞・詩を引用しない。独自の言葉で書く。海外の作品は既存の邦訳を使わない
- 実在の人物は、本や映画で公に知られている範囲で、敬意をもって描く
- 人の死や差別は描写を控えめに。必要なら相談窓口を案内する
- 名作と呼ぶには早い作品は「名作のわけ」でなく「選んだわけ」（`CHOSEN`）。前置きは作品の古さに合わせる（百年たっていない作品に「何百年」と言わない）
- 贈り物（okurimono）：年齢を直接言うことば（五十七歳など）を使わない。仕事・家族のことは書かない。作品の数は books.js から自動で数え、文に数字を書きこまない
- ミネル先生の言葉は `dokusho/adult.js` で大人向けに言いかえる（地の文・台詞・引用は変えない）

## 確かめ方

- 変更のあとは `node tools/check/smoke.mjs`（全サイトをスマホの画面で開き、全話を最後まで進めて、エラーや表示の崩れを数える。全部で約10分、`--quick` で2〜4分、`node tools/check/smoke.mjs gogo kodai` のようにサイトを選べる）
- three.js の CDN はこの環境から届かないので、点検の道具は npm の同じ版（three@0.128.0）を `tools/check/.cache/` に取ってきて代わりに使う（.cache は git に入れない）
- 見た目は Playwright でスクリーンショットを撮って確かめる。iPhone の画面（`devices['iPhone 13']`）で

## コミットと README

- コミットのメッセージ：「サイト名：何をどう変えたか（理由）」。複数のサイトに効くときは「（4つのサイト共通）」のように書く
- 機能を足したり変えたりしたら、README の該当する節に、同じ口調で書き足す
