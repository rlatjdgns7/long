export interface WhisperWord {
  word: string;
  start: number;
  end: number;
}

export interface WhisperSegment {
  id: number;
  text: string;
  start: number;
  end: number;
  words?: WhisperWord[];
}

export interface TranscriptionResult {
  segments: WhisperSegment[];
  duration: number;
  language: string;
  text: string;
}

export interface Caption {
  text: string;
  startFrame: number;
  endFrame: number;
  words?: CaptionWord[];
}

export interface CaptionWord {
  word: string;
  startFrame: number;
  endFrame: number;
}

export type TransitionType = "fade" | "slide-left" | "slide-right" | "zoom" | "blur" | "none";

export interface ImageAsset {
  id: string;
  file: string;              // public/ 기준 상대 경로 (e.g. "media/diagram.png")
  startFrame: number;        // 씬 내 상대 프레임 (0 = 씬 시작)
  endFrame: number;          // 씬 내 상대 프레임
  x: number;                 // % 단위 위치 (0~100)
  y: number;
  width: number;             // % 단위 크기 (0~100)
  height: number;
  animation: "fade" | "slide-up" | "scale" | "none";
}

export interface Scene {
  id: string;
  startFrame: number;
  endFrame: number;
  mediaFile: string;
  mediaType: "image" | "video";
  captions: Caption[];
  imageAssets?: ImageAsset[];
  transition?: TransitionType;      // 이 씬 시작 시 적용되는 전환 (기본: "fade")
  transitionSfx?: string;           // 효과음 파일 경로 (e.g. "audio/sfx/whoosh.mp3")
}

export interface CompositionData {
  title: string;
  audioFile: string;
  fps: number;
  totalDurationInFrames: number;
  scenes: Scene[];
}
