# Automatic clip suggestions: implementation plan

## Existing application constraints

Reframe is a statically exported Next.js application. Video editing and FFmpeg processing happen in the browser, and the current architecture has no server-side API runtime. This is valuable for privacy and low-cost hosting, but a private AI provider key must never be placed in browser code.

## First milestone

The new src/lib/clipSuggestions.ts module accepts timestamped transcript segments and ranks contiguous ranges as candidate clips. It is deliberately deterministic and provider-neutral. It does not claim to transcribe audio or understand video content; it provides a tested foundation for later transcription and semantic-ranking stages.

## Planned workflow

1. Select a local video.
2. Obtain a timestamped transcript through a replaceable transcription adapter.
3. Rank candidate ranges and show their transcript, start/end time, and score.
4. Let the user preview, adjust, and approve each candidate.
5. Reuse the existing editor export pipeline for vertical presets and downloads.

## AI integration boundary

A real AI transcription or semantic-ranking provider requires a server-side component or a carefully selected in-browser model. Because the current app uses static export, server routes cannot simply be added to this deployment unchanged. The backend hosting choice must be made before wiring a hosted AI provider.

## Product safeguards

- Suggestions are editable; never auto-publish or overwrite source media.
- Preserve the existing local-only editing workflow.
- Explain clearly when a suggestion is heuristic rather than AI-generated.
- Keep transcription opt-in and disclose when media leaves the device for a hosted provider.
