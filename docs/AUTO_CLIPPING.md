# Automatic clip suggestions

## Current implementation

Reframe remains a statically exported Next.js application. Video editing and FFmpeg processing happen in the browser. The original editor and export pipeline remain the source of truth for approved clip exports.

The AI clipper work now includes:

- A provider-neutral transcript segment format: `{ start, end, text }`.
- A deterministic first-pass candidate ranker in `src/lib/clipSuggestions.ts`.
- A review panel integrated into the source-video workspace.
- Candidate preview controls and an action that applies a suggestion's start/end values to Reframe's existing trim controls.
- A transcription adapter in `src/lib/transcription.ts` that calls a separately hosted HTTPS service.
- A manual timestamped JSON transcript import path for testing the ranking and review experience before a provider is connected.

The current ranker is a transparent heuristic, not a generative AI model. It ranks transcript windows using speech density, vocabulary hooks, word variety, punctuation and duration. Scores are candidate-ranking signals, not probabilities of virality.

## Transcription service contract

Set `NEXT_PUBLIC_TRANSCRIPTION_API_URL` at build time to the HTTPS endpoint of a transcription service. The frontend sends a multipart request with a `file` field containing the selected video.

The service must return JSON in this shape:

```json
{
  "segments": [
    { "start": 0.0, "end": 4.2, "text": "The spoken words." },
    { "start": 4.2, "end": 8.7, "text": "The next sentence." }
  ]
}
```

The endpoint must:
- Accept browser CORS requests from the deployed Reframe origin.
- Enforce file-size, duration, rate and request limits.
- Authenticate/limit usage to prevent public endpoint abuse.
- Keep all AI provider secrets on the server.
- Return timestamps in seconds relative to the start of the source video.
- Return clear non-sensitive HTTP errors for unsupported or oversized media.
- Disclose retention and processing practices to users.

The UI asks for consent before sending the video to the configured service. This transfers the source video and consumes network data. Editing and export remain local after the video has been selected.

## Social-platform links

A YouTube, TikTok, Instagram or Facebook share URL is not the same as a direct video-file URL. Public embed/oEmbed metadata does not grant permission to download the underlying media. The app must not scrape private endpoints, bypass login requirements, DRM, regional restrictions or platform download controls.

For platform URLs, a future import integration must use an official/authorised API or a user-provided downloadable source that the user has permission to process. Until such an integration is configured, the supported source remains a local video file or a direct media URL that permits browser access. A remote URL import still downloads the bytes to the browser and therefore uses data.

## Workflow

1. Select a local video (or a future authorised import source).
2. Obtain a timestamped transcript through the configured transcription adapter, or import a timestamped transcript JSON for development.
3. Rank candidate ranges and show their transcript, start/end time and score.
4. Preview, adjust and approve a candidate.
5. Apply its time range to Reframe's existing trim controls and export through the existing FFmpeg engine.

## Remaining integration work

- Select and deploy the transcription backend/provider; the frontend adapter is not itself a transcription engine.
- Implement an authorised platform-link resolver only for providers whose terms/API grant access to the media.
- Improve ranking with semantic relevance, complete-thought boundaries, speaker turns and visual scene-change signals.
- Add automated end-to-end tests for transcription errors, clip review and trim handoff.
- Run the repository's lint, unit-test and production-build commands before merging.
