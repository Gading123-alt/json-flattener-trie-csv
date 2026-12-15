# Fastest Nested JSON Flattener to Dotted CSV

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/Gading123-alt/json-flattener-trie-csv/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/Gading123-alt/json-flattener-trie-csv/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Entry for the make.fun bounty "Fastest Nested JSON Flattener to Dotted CSV"
($2 USDC across the top 3, least CPU time wins). `main.ts` is a one-line
import of `main.mjs`, run by Node.js 22 as `node main.ts`. Each run reads
the only file in `$MAKEFUN_INPUT_DIR` (fallback `/input`) and writes the
matching `.out` file in `$MAKEFUN_OUTPUT_DIR` (fallback `/output`).

## Approach

- One `JSON.parse`, then a recursive walk over a **trie of key segments**:
  each node caches its column index, so a repeated path costs one small
  null-prototype map lookup per key instead of rebuilding and hashing the
  whole dotted name. A dotted key (`"a.b"`) and the nested path `a.b`
  merge into one column through the name registry.
- Cells are finished during the walk (strings CSV-quoted only when they
  hold a comma, quote, CR or LF; arrays via `JSON.stringify`; null and
  missing as empty; empty objects name no column) and stored as sparse
  `[columnIndex, text]` pairs in one flat array with a row-start table.
- Header names sort once with JavaScript's default string sort; each row
  is a dense join over a reused array, flushed to disk in pieces. Every
  line ends with LF, including the last; `[]` yields a single LF.

## Verification

- All 5 public examples byte-identical to the kit references, the brief
  sample exact, plus edge cases: `__proto__`/`constructor` keys, dotted
  key merging, arrays of objects, exponent numbers, quoting of header
  names, padded strings left unquoted, empty rows, mixed scalar/object
  shapes. Two runs on the practice input are byte-identical.
- Local timing (whole process, ~85 ms of it Node start): practice input
  (~0.8 MB, ~900 columns) median ~170 ms; a generated 50,000-row nested
  input median ~629 ms producing 5.4 MB of CSV; wide-sparse and
  deep-nesting synthetics ~109–110 ms median.
