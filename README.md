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

## Evidence-aware release comparison

A raw frequency difference is useful for triage, but a few events can produce a
large change per 1,000. TraceLens now shows an exploratory evidence label next
to the effect size. Each pattern is tested against all other events with a
probability-ordered, two-sided Fisher exact test; Holm adjustment includes
every observed pattern from both windows, including stable rows hidden from
the view. By default, adjusted p <= 0.05 and absolute rate change >= 5 per 1,000
are both required for "Supported change". Smaller supported effects are labeled
separately. An inconclusive result is not proof of no change. The threshold is
an example practical rule, not a service-level target.

The conditional exact test assumes events are exchangeable under the null.
Production logs may contain repeated retries, correlated requests, sampling
changes and bursty events. Treat labels as exploratory, not causal conclusions,
and validate with request-level metrics and deployment context. Numerical
summations use log probabilities and include near-tied tables conservatively.
The browser implementation precomputes log factorials, then visits the possible
pattern counts; validated disjoint groups bound total work by the event
volumes plus sorting costs. No logs are transmitted or externally stored.

Run node comparison.test.js to reproduce tests for sparse samples, known exact
probabilities, stable frequencies under volume changes, Holm adjustment,
practical effect thresholds and malformed baselines.

## On-device distributed trace inspector

Open Traces, then paste or import normalized NDJSON (one JSON object per line).
Required fields: traceId, spanId, name, service, startMs, endMs. parentSpanId is
optional for roots. Times are finite nonnegative milliseconds on a shared clock.
Try the built-in sample to inspect parallel spans. The analyzer computes observed
wall-time envelopes and estimates self time by subtracting the union of direct
child intervals, not their summed durations. Duplicate IDs, invalid records and
oversized inputs are rejected; missing parents, multiple roots, cycles and
out-of-parent timestamps suppress self-time ranking for that trace. A complete
observed tree does not prove every span was captured. Clock skew, asynchronous
work, undetected sampling and missing instrumentation limit interpretation.
No critical-path or CPU-time claim is made. Maximum 2 MiB / 10,000 spans;
the UI shows up to 100 traces and ten ranked spans per consistent trace.
Raw span data stays in memory and is not saved to baseline storage.
Run node spans.test.js for reproducible regression checks.
