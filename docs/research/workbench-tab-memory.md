# Workbench tab memory

H5-31 profiled the built workbench on macOS arm64, Node 24.20.0, and Chromium 158.0.8127.18. The script uses six traces, each with 160 spans and a 4 KiB payload per span (about 3.75 MiB of generated payload text). It also loads three chat histories of 12 turns each with a user message and a Markdown reply containing 48 list items per turn. The trace reader and search index use real Eve-format local files. Chat replays run through the native browser hook against synthetic NDJSON. The profile makes no model calls.

## Reproduce the profile

```sh
npm run build:ui
EVEN_TEST_NODE_MODULES="$PWD/frontend/node_modules" \
  node --expose-gc frontend/scripts/profile-tab-memory.mjs
```

The script uses one browser page with reduced motion. At each checkpoint it waits for two animation frames, requests renderer garbage collection, and runs Node garbage collection. Browser JavaScript, browser embedder heap, and live DOM-node counts come from Chromium DevTools. The server column samples the Node main isolate. It excludes the SQLite index worker and native allocations. The figures are point-in-time heap observations, and should be compared within a run.

| Checkpoint | Browser JS (MiB) | Browser embedder (MiB) | DOM nodes | Server JS (MiB) |
| --- | ---: | ---: | ---: | ---: |
| Trace dashboard | 6.69 | 1.76 | 605 | 41.10 |
| Six trace tabs, last visible | 16.98 | 9.33 | 11,992 | 47.61 |
| Six trace tabs, all hidden | 18.42 | 9.70 | 14,469 | 47.52 |
| Trace tabs closed | 13.62 | 7.07 | 2,787 | 47.57 |
| Three chat tabs, last visible | 16.12 | 6.60 | 13,878 | 48.02 |
| Three chat tabs, all hidden | 17.15 | 8.00 | 15,939 | 47.99 |
| Chat tabs closed | 14.84 | 6.93 | 2,745 | 47.99 |

The run used Chromium's single-process option due to the local execution environment. Browser backing storage stayed between 1.44 and 1.46 MiB. A fresh process starts from the dashboard baseline. Closing tabs within the same process also leaves previously loaded modules and caches warm.

## Findings

- The workbench keeps visited panels mounted after navigation. With all six trace tabs hidden, closing them freed 4.80 MiB of browser JavaScript heap and about 11,700 DOM nodes. The trace panels retain the trace record, its derived tree, and rendered rows.
- Closing the hidden chats freed 2.31 MiB of browser JavaScript heap and about 13,200 DOM nodes. Mounted chats retain projected Eve events, messages, and formatted message elements. The synthetic histories exercise replay and rendering, with no active turn or transport contention.
- Server JavaScript stayed roughly level after closing trace tabs. Eve's per-source trace store retains parsed and assembled traces independently of browser panels. Exact retained server objects were not attributed with a heap snapshot.

## Proposed follow-up

Start with inactive trace detail tabs. Preserve the selected span, activation scope, expansion, and reading position separately from the mounted panel. Release older inactive panels and restore them on revisit. Measure retained heap and revisit latency on the same workload before choosing the retention limit. Chat has independent requirements for drafts and active streams, so evaluate its lifetime separately. Trace-store eviction belongs to the server and would need its own measurement and design.
