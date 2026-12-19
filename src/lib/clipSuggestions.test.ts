import { describe, expect, it } from "vitest";
import { suggestClips, type TranscriptSegment } from "./clipSuggestions";
const transcript: TranscriptSegment[] = [
  { start: 0, end: 8, text: "Today we are discussing a very important mistake." },
  { start: 8, end: 18, text: "Why do people keep making this mistake? The truth is surprising!" },
  { start: 18, end: 30, text: "Because nobody explains the problem clearly, and everyone repeats it." },
  { start: 30, end: 42, text: "Here is how you can avoid it and discover a better approach." },
  { start: 42, end: 55, text: "First, understand the reason and then make a simple plan." },
];
describe("suggestClips", () => {
  it("creates timestamped suggestions within the requested duration", () => {
    const suggestions = suggestClips(transcript, { minDuration: 15, maxDuration: 45 });
    expect(suggestions.length).toBeGreaterThan(0);
    for (const suggestion of suggestions) {
      expect(suggestion.duration).toBeGreaterThanOrEqual(15);
      expect(suggestion.duration).toBeLessThanOrEqual(45);
      expect(suggestion.end - suggestion.start).toBeCloseTo(suggestion.duration);
      expect(suggestion.transcript.length).toBeGreaterThan(0);
    }
  });
  it("returns chronological, non-overlapping suggestions", () => {
    const suggestions = suggestClips(transcript, { minDuration: 15, maxDuration: 45 });
    for (let index = 1; index < suggestions.length; index += 1) {
      expect(suggestions[index].start).toBeGreaterThanOrEqual(suggestions[index - 1].end);
    }
  });
  it("ignores invalid segments and rejects invalid options", () => {
    expect(suggestClips([
      { start: -1, end: 4, text: "invalid" },
      { start: 4, end: 4, text: "empty" },
    ])).toEqual([]);
    expect(suggestClips(transcript, { minDuration: 60, maxDuration: 10 })).toEqual([]);
    expect(suggestClips(transcript, { maxSuggestions: 0 })).toEqual([]);
  });
  it("honours the requested maximum number of suggestions", () => {
    expect(suggestClips(transcript, {
      minDuration: 8, maxDuration: 45, maxSuggestions: 1,
    })).toHaveLength(1);
  });
});
