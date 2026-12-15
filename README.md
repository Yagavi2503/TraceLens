# TraceLens

Group repeated errors and warnings across plain text and JSON Lines. Open **index.html** alongside **analyze.js** in a modern browser. Processing runs locally. No account, model download or backend is required.

## Reproduce the sample

The five sample events contain two checkout errors with different request IDs and durations. The normalized pattern groups both occurrences. Select Warning to isolate the disk event. Clear the sample before pasting your own data. Press Analyze after editing.

- Text lines use the first recognized severity word. JSON lines accept level or severity and message or msg.
- Counts use nonblank events. Unrecognized lines and malformed JSON are counted separately. Multiline stack traces are not reconstructed.
- Files are limited to 2 MiB. Search filters the top display to 100 matching groups. Export JSON includes all groups from the last analysis.
- Hints are keyword-based troubleshooting suggestions. Inspect original records before drawing conclusions. Normalization can merge unrelated incidents. Exported text may retain sensitive values.

Run `node test.js` with Node 18+ to check grouping, input handling and distinct HTTP codes.
