# Fastest Nested JSON Flattener to Dotted CSV

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/tkwsnb/makefun-json-flattener/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/tkwsnb/makefun-json-flattener/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

## Design

`main.ts` flattens an array of nested JSON objects to a deterministic dotted-column CSV using only Node.js `node:fs` (loaded synchronously via `process.getBuiltinModule("node:fs")` to avoid ESM loader startup overhead):

- **Single parse & single walk**: Reads the `.in` file as UTF-8, decodes with native `JSON.parse`, and walks each row once recursively (depth <= 32). Empty nested objects `{}` register no column; `null` and `""` register their column without storing a cell value; arrays serialize with compact `JSON.stringify`; numbers and booleans convert directly via `String` without quoting.
- **Null-prototype column registry & path trie**: Tracks unique column names in `Object.create(null)` backed by a null-prototype key trie so repeated nested paths avoid string concatenation and keys like `__proto__`, `constructor`, and `toString` remain safe own properties. Dotted keys and nested paths that resolve to the same name share one column index.
- **Default sort & remap**: Sorts column names in place with `Array.prototype.sort()` (UTF-16 code-unit order) and builds an `Int32Array` remap from discovery index to sorted column position.
- **Quote-only-when-needed**: Tests fields with `/[,"\r\n]/`; fields needing quotes wrap in `"` directly when free of inner quotes or double quotes via `split('"').join('""')`.
- **Hybrid chunked output**: Sparse rows slice prebuilt commas between sorted populated cells; denser rows populate and dirty-reset a single reusable row buffer; lines flush in 128 KB chunks via `writeSync` with LF endings throughout.

## Run it

```bash
MAKEFUN_INPUT_DIR=/path/to/input MAKEFUN_OUTPUT_DIR=/path/to/output node main.ts
```

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
