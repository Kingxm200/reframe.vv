"use client";

import { useMemo, useState } from "react";
import { LoaderCircle, Play, Sparkles, Scissors } from "lucide-react";
import { suggestClips, type ClipSuggestion, type TranscriptSegment } from "@/lib/clipSuggestions";
import { transcribeVideoFile } from "@/lib/transcription";

interface Props {
  file: File;
  duration: number;
  onApply: (start: number, end: number) => void;
  onPreview: (time: number) => void;
}

function timeLabel(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`
    : `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function scoreLabel(score: number): string {
  return `Signal score ${Math.round(score * 100)}/100`;
}

export default function ClipSuggestionsPanel({ file, duration, onApply, onPreview }: Props) {
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [transcriptText, setTranscriptText] = useState("");
  const configured = Boolean(process.env.NEXT_PUBLIC_TRANSCRIPTION_API_URL?.trim());

  const suggestions = useMemo<ClipSuggestion[]>(
    () => suggestClips(segments, { minDuration: 15, maxDuration: 60, maxSuggestions: 8 }),
    [segments]
  );

  const handleTranscribe = async () => {
    const accepted = window.confirm(
      "Transcription sends this video file to the configured transcription service. This uses mobile data and the service may process the video outside your device. Continue?"
    );
    if (!accepted) return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const result = await transcribeVideoFile(file);
      setSegments(result);
      setNotice(`Transcript ready: ${result.length} timestamped segments ranked.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Transcription failed.");
    } finally {
      setLoading(false);
    }
  };

  const handlePasteTranscript = () => {
    setError("");
    setNotice("");
    try {
      const parsed: unknown = JSON.parse(transcriptText);
      if (!Array.isArray(parsed)) throw new Error();
      const cleaned = parsed.filter((item): item is TranscriptSegment => {
        if (!item || typeof item !== "object") return false;
        const row = item as Record<string, unknown>;
        return typeof row.start === "number" && typeof row.end === "number" &&
          typeof row.text === "string";
      });
      if (!cleaned.length) throw new Error();
      setSegments(cleaned);
      setNotice(`Loaded ${cleaned.length} timestamped transcript segments.`);
    } catch {
      setError('Paste a JSON array using [{"start":0,"end":5,"text":"spoken words"}].');
    }
  };

  return (
    <section aria-labelledby="clip-suggestions-title" className="space-y-4 rounded-[4px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles size={16} aria-hidden="true" className="text-[var(--accent)]" />
            <h2 id="clip-suggestions-title" className="text-sm font-semibold text-[var(--text)]">
              AI clipper
            </h2>
          </div>
          <p className="mt-1 max-w-xl text-xs leading-5 text-[var(--muted)]">
            Transcribe speech, rank promising moments, review the timestamps, then send a selection to the editor.
          </p>
        </div>
        <button
          type="button"
          onClick={handleTranscribe}
          disabled={loading || !configured}
          className="btn btn-primary btn-sm shrink-0"
          title={!configured ? "Configure the transcription service endpoint to enable transcription" : undefined}
        >
          {loading ? <LoaderCircle size={14} className="animate-spin" /> : <Sparkles size={14} />}
          {loading ? "Transcribing…" : "Transcribe video"}
        </button>
      </div>

      <p className="text-[11px] leading-5 text-[var(--muted)]">
        Transcription sends the video to the configured service and uses data. Your editing and export still run in this browser.
      </p>
      {!configured && (
        <p className="callout callout-warning text-xs">
          The clip-ranking and review interface is ready, but live transcription needs a separately hosted HTTPS service. The service must accept a video file and return timestamped transcript segments. Provider credentials must stay on that service, never in this browser app.
        </p>
      )}

      <details className="rounded-control border border-[var(--border)] p-3">
        <summary className="cursor-pointer text-xs font-medium text-[var(--text-secondary)]">
          Import an existing timestamped transcript
        </summary>
        <p className="mt-2 text-xs text-[var(--muted)]">
          Paste a JSON array with start, end and text fields for each speech segment.
        </p>
        <textarea
          value={transcriptText}
          onChange={(event) => setTranscriptText(event.target.value)}
          rows={4}
          placeholder={'[{"start":0,"end":6,"text":"The first spoken sentence."}]'}
          className="mt-2 w-full rounded-control border border-[var(--border)] bg-[var(--background)] p-2 font-mono text-xs text-[var(--text)]"
        />
        <button type="button" onClick={handlePasteTranscript} className="btn btn-secondary btn-sm mt-2">
          Rank transcript
        </button>
      </details>

      {error && <p role="alert" className="text-xs text-[var(--error)]">{error}</p>}
      {notice && <p role="status" className="text-xs text-[var(--muted)]">{notice}</p>}

      {suggestions.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-[var(--text)]">Suggested moments</h3>
            <span className="text-[11px] tabular text-[var(--muted)]">{suggestions.length} candidates</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {suggestions.map((suggestion, index) => (
              <article key={`${suggestion.start}-${suggestion.end}`} className="min-w-0 rounded-control border border-[var(--border)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)]">Clip {index + 1}</span>
                  <span className="text-[11px] tabular text-[var(--accent)]">{scoreLabel(suggestion.score)}</span>
                </div>
                <p className="mt-2 line-clamp-2 text-sm font-medium text-[var(--text)]">{suggestion.title}</p>
                <p className="mt-1 text-[11px] tabular text-[var(--muted)]">
                  {timeLabel(suggestion.start)} – {timeLabel(suggestion.end)} · {Math.round(suggestion.duration)} sec
                </p>
                <p className="mt-2 line-clamp-3 text-xs leading-5 text-[var(--text-secondary)]">
                  {suggestion.transcript}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => onPreview(suggestion.start)} className="btn btn-secondary btn-sm">
                    <Play size={12} /> Preview
                  </button>
                  <button type="button" onClick={() => onApply(suggestion.start, suggestion.end)} className="btn btn-primary btn-sm">
                    <Scissors size={12} /> Use this clip
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {segments.length > 0 && suggestions.length === 0 && (
        <p className="text-xs text-[var(--muted)]">
          A transcript was loaded, but no segments met the current 15–60 second clip criteria. Try a longer transcript.
        </p>
      )}
      {duration > 0 && (
        <p className="text-[10px] text-[var(--muted)]">
          Source duration: {timeLabel(duration)}. Suggestions are ranked candidates, not guaranteed viral clips.
        </p>
      )}
    </section>
  );
}
