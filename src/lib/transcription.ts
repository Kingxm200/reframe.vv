import type { TranscriptSegment } from "./clipSuggestions";

/**
 * Calls an independently hosted transcription service. The static Reframe
 * frontend never contains provider credentials; the service owns those keys.
 *
 * Contract:
 * POST multipart/form-data with field "file"
 * JSON response: { segments: [{ start: number, end: number, text: string }] }
 */
export async function transcribeVideoFile(
  file: File,
  options: { signal?: AbortSignal } = {}
): Promise<TranscriptSegment[]> {
  const endpoint = process.env.NEXT_PUBLIC_TRANSCRIPTION_API_URL?.trim();
  if (!endpoint) {
    throw new Error(
      "Transcription is not connected yet. Configure NEXT_PUBLIC_TRANSCRIPTION_API_URL with your transcription service endpoint."
    );
  }

  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new Error("The configured transcription service URL is invalid.");
  }
  if (url.protocol !== "https:" && url.hostname !== "localhost") {
    throw new Error("The transcription service must use HTTPS.");
  }

  const body = new FormData();
  body.append("file", file, file.name);

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method: "POST",
      body,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new Error("Could not reach the transcription service. Check your connection and try again.");
  }

  if (!response.ok) {
    const safeMessage = response.status === 413
      ? "This video is too large for the transcription service."
      : response.status === 429
        ? "The transcription service is busy. Try again later."
        : response.status >= 500
          ? "The transcription service is temporarily unavailable."
          : "The transcription service rejected this video.";
    throw new Error(safeMessage);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The transcription service returned an invalid response.");
  }

  if (!payload || typeof payload !== "object" || !("segments" in payload) ||
      !Array.isArray((payload as { segments: unknown }).segments)) {
    throw new Error("The transcription response must contain a segments array.");
  }

  const segments = (payload as { segments: unknown[] }).segments;
  const valid = segments.filter((item): item is TranscriptSegment => {
    if (!item || typeof item !== "object") return false;
    const segment = item as Record<string, unknown>;
    return typeof segment.start === "number" && Number.isFinite(segment.start) &&
      typeof segment.end === "number" && Number.isFinite(segment.end) &&
      segment.start >= 0 && segment.end > segment.start &&
      typeof segment.text === "string" && segment.text.trim().length > 0;
  }).map((segment) => ({
    start: segment.start,
    end: segment.end,
    text: segment.text.trim(),
  })).sort((a, b) => a.start - b.start);

  if (valid.length === 0) {
    throw new Error("No timestamped speech was found in this video.");
  }
  return valid;
}
