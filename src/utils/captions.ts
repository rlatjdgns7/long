import type { WhisperSegment, Caption, CaptionWord } from "../types";

export function secondsToFrames(seconds: number, fps: number): number {
  return Math.round(seconds * fps);
}

export function segmentToCaptions(
  segment: WhisperSegment,
  fps: number,
): Caption {
  const words: CaptionWord[] =
    segment.words?.map((w) => ({
      word: w.word,
      startFrame: secondsToFrames(w.start, fps),
      endFrame: secondsToFrames(w.end, fps),
    })) ?? [];

  return {
    text: segment.text,
    startFrame: secondsToFrames(segment.start, fps),
    endFrame: secondsToFrames(segment.end, fps),
    words,
  };
}

/**
 * 세그먼트를 씬으로 그룹핑.
 * mode = "per-line" → 자막 1줄 = 1씬 (기본)
 * mode = "timed"   → targetSceneDurationSec 단위로 묶기
 */
export function groupSegmentsIntoScenes(
  segments: WhisperSegment[],
  fps: number,
  targetSceneDurationSec: number = 10,
  mode: "per-line" | "timed" = "per-line",
): { startFrame: number; endFrame: number; captions: Caption[] }[] {
  if (mode === "per-line") {
    return segments.map((segment) => {
      const caption = segmentToCaptions(segment, fps);
      return {
        startFrame: caption.startFrame,
        endFrame: caption.endFrame,
        captions: [caption],
      };
    });
  }

  // timed 모드: 기존 로직 (여러 세그먼트를 시간 단위로 묶기)
  const scenes: { startFrame: number; endFrame: number; captions: Caption[] }[] = [];
  let currentCaptions: Caption[] = [];
  let sceneStartFrame = 0;
  let sceneStartTime = 0;

  for (const segment of segments) {
    const caption = segmentToCaptions(segment, fps);
    currentCaptions.push(caption);

    const elapsed = segment.end - sceneStartTime;

    if (elapsed >= targetSceneDurationSec) {
      scenes.push({
        startFrame: sceneStartFrame,
        endFrame: caption.endFrame,
        captions: currentCaptions,
      });
      sceneStartFrame = caption.endFrame;
      sceneStartTime = segment.end;
      currentCaptions = [];
    }
  }

  if (currentCaptions.length > 0) {
    const lastCaption = currentCaptions[currentCaptions.length - 1];
    scenes.push({
      startFrame: sceneStartFrame,
      endFrame: lastCaption.endFrame,
      captions: currentCaptions,
    });
  }

  return scenes;
}
