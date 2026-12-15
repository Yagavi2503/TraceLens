# TraceLens

**Did the release introduce a new error, or did traffic just double?** TraceLens normalizes changing request IDs and durations, then compares event frequencies across two log windows. Analysis and storage run inside the browser.

## Where to start

| Symptom | Screen | Next step |
|---|---|---|
| A deployment produced a wall of logs | Input | Load the earlier window. Check unrecognized lines before comparing counts. |
| Request IDs change but errors look similar | Patterns | Search for timeout and inspect the first matching event. |
| Errors doubled after an update | Compare | Save an earlier baseline, analyze the later input and compare rates per 1,000 events. |

Switching screens keeps the current analysis in memory. A fresh page opens with a clearly labeled sample.

## Three-minute investigation

Serve this directory with `python3 -m http.server 8010 --bind 127.0.0.1` and open http://127.0.0.1:8010 in a modern browser. No package install or backend is needed.

1. Open **Compare** and select **Compare samples**. The earlier five-event window contains one disk warning. The new five-event window includes two checkout errors and the same warning.
2. Inspect **New** for checkout timeout. Two occurrences out of five produce a change of **+400 per 1,000 events**. The disk frequency is stable, so it stays out of the change list.
3. Open **Patterns** and select **Warning** to isolate disk messages in the current window. This filter only affects recurring incidents.
4. For your own comparison, open **Input** and analyze an earlier log, save its baseline and analyze a later log. Clear removes the current input. Forget baseline removes the stored summary.

## Processing model

| Stage | Behavior |
|---|---|
| Parse | Plain text uses the first recognized severity. JSON Lines accepts level or severity and message or msg. |
| Group | Mask request identifiers, UUIDs and millisecond durations. Keep severity class and HTTP codes distinct. |
| Compare | Subtract baseline occurrences per 1,000 nonblank events from the current frequency. Rank by signed change. |
| Review | Show new, higher, lower and absent patterns with raw counts. Stable groups remain available in the current report. |
| Retain | IndexedDB keeps one optional baseline of pattern keys, counts and totals per browser origin. |

A pattern occurring once in 4 events and twice in 8 has zero change. New or absent means observed in only one window. Small samples are noisy. Logging policy changes and malformed inputs affect the denominator. These rates describe log events rather than requests or users.

## Data handling and limits

The app contains no telemetry or upload endpoint. The recorded baseline excludes raw log lines, but normalized messages may still include private text. Redact data before use. JSON export includes all groups from the last analysis. Unrecognized events count toward volume. File input supports up to 2 MiB. The view caps each results list at 100 rows. Stack traces spanning several lines are not reconstructed. Suggestions are troubleshooting heuristics.

## Verification

Use Node 18+ from the project root.

```sh
node test.js
node comparison.test.js
```

Tests cover malformed input, grouping, stable rates at different volumes, HTTP code separation, missing groups and empty windows. [CI configuration](.github/workflows/check.yml)
