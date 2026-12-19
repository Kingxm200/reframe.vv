/**
 * Transcript-based clip candidate ranking.
 *
 * This is a deterministic first-pass heuristic, not an AI model. It turns
 * timestamped transcript segments into reviewable candidate ranges. A future
 * transcription/LLM provider can supply the same input shape without coupling
 * the editor to a particular vendor.
 */
export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}
export interface ClipSuggestion {
  start: number;
  end: number;
  duration: number;
  score: number;
  title: string;
  transcript: string;
}
export interface ClipSuggestionOptions {
  minDuration?: number;
  maxDuration?: number;
  maxSuggestions?: number;
  minScore?: number;
}
const HOOK_TERMS = new Set([
  "actually", "because", "biggest", "cannot", "couldn't", "discover",
  "ever", "everyone", "how", "important", "mistake", "never", "nobody",
  "problem", "secret", "should", "surprising", "truth", "why", "worst",
]);
const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "from",
  "i", "if", "in", "is", "it", "of", "on", "or", "that", "the", "this",
  "to", "was", "we", "were", "with", "you", "your",
]);
function wordsIn(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
}
function scoreTranscript(text: string, duration: number): number {
  const words = wordsIn(text);
  if (words.length === 0) return 0;
  const uniqueContentWords = new Set(words.filter((word) => !STOP_WORDS.has(word)));
  const hookCount = words.filter((word) => HOOK_TERMS.has(word)).length;
  const punctuationBonus = /[!?]/.test(text) ? 0.12 : 0;
  const questionBonus = /\?/.test(text) ? 0.08 : 0;
  const density = words.length / Math.max(duration, 1);
  const densityScore = Math.min(density / 2.5, 1) * 0.18;
  const hookScore = Math.min(hookCount / 3, 1) * 0.38;
  const varietyScore = Math.min(uniqueContentWords.size / 24, 1) * 0.24;
  const lengthScore = duration >= 20 && duration <= 45 ? 0.16 : 0.08;
  return Math.min(1, hookScore + varietyScore + densityScore + punctuationBonus + questionBonus + lengthScore);
}
function makeTitle(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "Suggested clip";
  const sentence = clean.split(/(?<=[.!?])\s+/)[0] ?? clean;
  return sentence.length > 72 ? `${sentence.slice(0, 69).trimEnd()}…` : sentence;
}
/**
 * Rank contiguous transcript windows and return the strongest non-overlapping
 * suggestions. Input segments are expected in chronological order.
 */
export function suggestClips(input: TranscriptSegment[], options: ClipSuggestionOptions = {}): ClipSuggestion[] {
  const minDuration = options.minDuration ?? 15;
  const maxDuration = options.maxDuration ?? 60;
  const maxSuggestions = options.maxSuggestions ?? 5;
  const minScore = options.minScore ?? 0.2;
  if (!Number.isFinite(minDuration) || !Number.isFinite(maxDuration) ||
      minDuration <= 0 || maxDuration < minDuration ||
      !Number.isInteger(maxSuggestions) || maxSuggestions <= 0) return [];
  const segments = input
    .filter((segment) => Number.isFinite(segment.start) &&
      Number.isFinite(segment.end) && segment.start >= 0 &&
      segment.end > segment.start && typeof segment.text === "string" &&
      segment.text.trim().length > 0)
    .slice()
    .sort((a, b) => a.start - b.start);
  const candidates: ClipSuggestion[] = [];
  for (let first = 0; first < segments.length; first += 1) {
    for (let last = first; last < segments.length; last += 1) {
      const start = segments[first].start;
      const end = segments[last].end;
      const duration = end - start;
      if (duration > maxDuration) break;
      if (duration < minDuration) continue;
      const transcript = segments.slice(first, last + 1)
        .map((segment) => segment.text.trim()).join(" ");
      const score = scoreTranscript(transcript, duration);
      if (score < minScore) continue;
      candidates.push({
        start, end, duration, score: Number(score.toFixed(3)),
        title: makeTitle(transcript), transcript,
      });
    }
  }
  candidates.sort((a, b) => b.score - a.score || a.start - b.start);
  const selected: ClipSuggestion[] = [];
  for (const candidate of candidates) {
    const overlaps = selected.some((chosen) => candidate.start < chosen.end && candidate.end > chosen.start);
    if (!overlaps) selected.push(candidate);
    if (selected.length >= maxSuggestions) break;
  }
  return selected.sort((a, b) => a.start - b.start);
}
