# Emoji Search JA/EN

日本語と英語で探せる、端末内の絵文字検索。たとえば `きまず` / `kimaz` → 🙃、`no cap` → 🧢、`lmao` → 💀。`嘘` に 🧢 は出しません。俗語の解釈は例示で、すべての地域や話者に共通という意味ではありません。

**[ブラウザ用デモ](https://kinariku.github.io/emoji-search-ja-en/demo/)** · 素の JavaScript、検索時の通信なし。

## 使い方 / Use

`npm install github:kinariku/emoji-search-ja-en`

```js
import { searchEmoji } from 'emoji-search-ja-en';

searchEmoji('tsund', { limit: 3 });          // [{ id: '😳', emoji: '😳', ... }, ...]
searchEmoji('no cap', { language: 'ja' });   // Japanese explanation of the slang
searchEmoji('すし sushi');                  // mixed-language words
```

`language` は表示とランキング上の優先言語（`auto`、`ja`、`en`）で、もう一方の辞書を除外しません。返り値には安定した `id`、絵文字、ラベル、一部の文化差メモ（`difference`）が入ります。スコアは順位の目安で、確率ではありません。絵文字そのもの・完全一致・打ちかけ・部分一致を処理し、未一致時のみ一部の英字の1文字タイポを拾います。ローマ字は登録済みの語・接頭辞に対応し、任意の漢字を読みへ変換する機能はまだありません。

```sh
npm test
npm run bench
npm run demo  # http://localhost:8765/demo/
```

## Data, ranking, portability

- 1,644 fully-qualified glyphs from [Unicode Emoji 17.0](https://www.unicode.org/Public/17.0.0/emoji/emoji-test.txt), excluding flags, skin-tone variants and stand-alone components. Some modern glyphs may not render on older systems. No graphic or font assets are bundled.
- English/Japanese names and keywords from [Unicode CLDR 48.2](https://github.com/unicode-org/cldr/tree/release-48-2/common), plus hand-authored language-specific aliases and notes in `aliases.json`. Neither third-party private messages nor Nook data were used. `python3 scripts/build.py` fetches the pinned inputs and checks their hashes before rebuilding the artifacts.
- The dependency-free engine is separate from the bundle: `createSearch(records, aliases)` takes stable IDs and language-specific text records. This can also underpin an icon-set search with its own metadata and licensing. No icon set is included.
- `kotlin/` contains the same generated records and a dependency-free JVM/Kotlin search class for Android integrations. The browser-only display notes are currently JS-side. Keep both license files with the implementation and data.
- This v0.1 is a **deterministic lexical baseline**, not a trained n-gram or Transformer model, and does not guarantee answers to arbitrary phrases. The 100-case smoke suite is partly seeded by the curated aliases, not a held-out user study.
- On the development Mac, the 5,000-query warm Node benchmark measured around 0.6 ms at p95; scripts + data ≈284 kB raw / 81 kB gzip. That excludes page-load cost and DOM rendering; run the benchmark on your own hardware. A wider independent benchmark and learned model are follow-ups.

## Licensing

Implementation and original aliases: [MIT](LICENSE). Unicode-derived data: [Unicode-3.0](UNICODE-LICENSE.txt).
