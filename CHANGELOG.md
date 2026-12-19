# Changelog

## Unreleased

The first local build targets stable Eve 1.21.0. It uses Eve’s in-process development server, compiled channel metadata and local trace reader.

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

The integration targets Eve 1.21.0. Eve remains responsible for session state, event reduction, execution, encoding, and final upload validation. The workbench adds no agent tools or extensions. The reviewed effect count remains nine.
