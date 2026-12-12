# Changelog

## [0.2.0](https://github.com/hsiez/even/compare/v0.1.0...v0.2.0) (2026-12-12)


### Features

* **installer:** choose the workbench release tested with local Eve ([70e359f](https://github.com/hsiez/even/commit/70e359fc4227e35a171413d0d7908301fe56a55d))
* **installer:** choose the workbench release tested with local Eve ([9f2db2b](https://github.com/hsiez/even/commit/9f2db2bd5a20fde9b20b7fc9566bc970d6898252))
* **installer:** choose the workbench release tested with local Eve ([#43](https://github.com/hsiez/even/issues/43)) ([70e359f](https://github.com/hsiez/even/commit/70e359fc4227e35a171413d0d7908301fe56a55d))
* **release:** verify the workbench tarball before publishing ([b2b923d](https://github.com/hsiez/even/commit/b2b923dd2089fd1516cb6cd54fe160fd9fc622b6))
* **release:** verify the workbench tarball before publishing ([76880f8](https://github.com/hsiez/even/commit/76880f89ffd45e5eac78463998b508c96d4dfd32))
* **release:** verify the workbench tarball before publishing ([#42](https://github.com/hsiez/even/issues/42)) ([b2b923d](https://github.com/hsiez/even/commit/b2b923dd2089fd1516cb6cd54fe160fd9fc622b6))
* **trace:** refine the tree and timeline views ([#46](https://github.com/hsiez/even/issues/46)) ([0bccd94](https://github.com/hsiez/even/commit/0bccd94735aaff97022a95f50565bbce5bfc2625))


### Bug Fixes

* **ci:** give the Eve credential check an authored fixture ([9afdfa6](https://github.com/hsiez/even/commit/9afdfa66a3e631b1023cd632c773cc9d7afab77e))
* **ci:** use real test results for the Eve compatibility gate ([9ca295d](https://github.com/hsiez/even/commit/9ca295d057113ff3c35d0f1953ff7d20ef2f3609))
* **installer:** check the Eve lock before changing the project ([d211aca](https://github.com/hsiez/even/commit/d211acac01923bfe820f1b2c8b9934e7194ddcf9))
* **release:** test installed code and reject stale publish retries ([dce7926](https://github.com/hsiez/even/commit/dce7926ce1ca10f32a0a5369762e37dd6509f619))
* **trace:** align clipped bars with timeline edges ([#47](https://github.com/hsiez/even/issues/47)) ([e0ef0fe](https://github.com/hsiez/even/commit/e0ef0fe5fca3c6053e39f43c783ba6b7b84fb7f0))

## Changelog

## Unreleased

### Added

- Preview sent images, PDFs, documents, and code files from the chat transcript.
- Scroll through pending attachments in one row. Cards compress at the ends so more attachments stay visible.
- Inspect trace operations in a tree or on a zoomable timeline.
- Try chat, the trace table, and the trace viewer in the marketing site demo.

- The plus button opens **+ New Tab** immediately. Its launcher offers two actions and recent sessions from the current server run; New Chat opens a searchable agent picker only when multiple workspace roots are available. Choices replace the launcher in the same tab; resuming replays and continues through Eve's native hook without creating a new session.
- Session rows show their first user message, agent and relative last activity, with the newest first. Details come from finite native Eve reads with incremental positions; no generated title or extra model call is needed.

- Live chat playgrounds powered by Eve's React hook, with independent per-tab sessions and drafts, cancellation, reconnecting, and native approval, question, and sign-in requests.
- Local file attachments through Eve's native message parts. A metadata preflight checks the authored channel's upload policy and Eve's message-part limit before reading bytes; rejected files and drafts remain available for retry.
- Safe Markdown rendering for agent replies, reasoning, and text outputs from delegated agents.
- Shared Activity, Reasoning, InteractionRequest, Markdown, and Playground components with stories and behavior coverage.
- A deterministic Storybook chat-flow simulator for reasoning, streaming arguments, parallel tools, skills, subagents, approvals, replies, failures, cancellation, and multiple conversation turns.

### Changed

- Chat uses left-aligned agent replies, right-aligned user bubbles, and a bottom composer with attachment, send, and interrupt controls.
- Background work is grouped under a disclosure that stays open during a turn and collapses on settlement, respecting reader choices. Elapsed time comes from Eve's recorded turn timestamps.
- Active reasoning and calls use a token-driven text glow, with static reduced-motion and forced-color treatments. Routine Thinking and Running labels are visually hidden.
- Completed turns offer a blue **View trace →** action using their recorded, sampled trace context.
- Disclosure panels make space below their triggers. Conversation auto-follow yields to disclosure interaction so opening and closing keep the trigger under the cursor.

### Fixed

- Unchanged historical Markdown and collapsed tool payloads no longer repeat expensive formatting during streamed updates.
- The simulator preserves completed turns and disclosure choices across new prompts; Reset clears the conversation.
- Attachment preparation validates metadata first, reads files sequentially, and abandons preparation when its composer closes.
- The simulator fills the viewport without borrowing a panel-width token for height, and parent work disclosures no longer have a vertical border.

The integration targets Eve 1.0.0-rc.6. Eve remains responsible for session state, event reduction, execution, encoding, and final upload validation. The workbench adds no agent tools or extensions. The reviewed effect count remains nine.
