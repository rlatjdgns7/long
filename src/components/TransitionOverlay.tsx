import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import type { TransitionType } from "../types";

interface TransitionOverlayProps {
  startFrame: number;   // 씬 내 상대 프레임 (보통 0)
  endFrame: number;     // 씬 내 상대 프레임 (= sceneDuration)
  transitionDuration?: number;
  type?: TransitionType;
}

export const TransitionOverlay: React.FC<TransitionOverlayProps> = ({
  startFrame,
  endFrame,
  transitionDuration = 15,
  type = "fade",
}) => {
  // Sequence 안에서 호출되므로 frame은 0부터 시작
  const frame = useCurrentFrame();

  if (type === "none") return null;

  // 씬 시작: 오버레이가 보임(1) → 사라짐(0) — "장면이 드러남"
  const enterOpacity = interpolate(
    frame,
    [startFrame, startFrame + transitionDuration],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // 씬 끝: 오버레이가 안보임(0) → 보임(1) — "장면이 가려짐"
  const exitOpacity = interpolate(
    frame,
    [endFrame - transitionDuration, endFrame],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const isEntering = frame < startFrame + transitionDuration;
  const isExiting = frame > endFrame - transitionDuration;

  // 둘 다 아니면 렌더링 불필요
  if (!isEntering && !isExiting) return null;

  const opacity = isEntering ? enterOpacity : exitOpacity;

  // 효과별 진행도 (0→1: 효과가 걷히는 중 / 0→1: 효과가 덮이는 중)
  const enterProgress = interpolate(
    frame,
    [startFrame, startFrame + transitionDuration],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const exitProgress = interpolate(
    frame,
    [endFrame - transitionDuration, endFrame],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  switch (type) {
    case "fade":
      return (
        <AbsoluteFill
          style={{
            backgroundColor: "black",
            opacity,
            pointerEvents: "none",
          }}
        />
      );

    case "slide-left": {
      const tx = isEntering
        ? interpolate(enterProgress, [0, 1], [0, -100])
        : interpolate(exitProgress, [0, 1], [-100, 0]);
      return (
        <AbsoluteFill
          style={{
            backgroundColor: "black",
            transform: `translateX(${tx}%)`,
            pointerEvents: "none",
          }}
        />
      );
    }

    case "slide-right": {
      const tx = isEntering
        ? interpolate(enterProgress, [0, 1], [0, 100])
        : interpolate(exitProgress, [0, 1], [100, 0]);
      return (
        <AbsoluteFill
          style={{
            backgroundColor: "black",
            transform: `translateX(${tx}%)`,
            pointerEvents: "none",
          }}
        />
      );
    }

    case "zoom": {
      const s = isEntering
        ? interpolate(enterProgress, [0, 1], [1.5, 1])
        : interpolate(exitProgress, [0, 1], [1, 1.5]);
      return (
        <AbsoluteFill
          style={{
            backgroundColor: "black",
            opacity,
            transform: `scale(${s})`,
            pointerEvents: "none",
          }}
        />
      );
    }

    case "blur": {
      const blur = isEntering
        ? interpolate(enterProgress, [0, 1], [20, 0])
        : interpolate(exitProgress, [0, 1], [0, 20]);
      return (
        <AbsoluteFill
          style={{
            backdropFilter: `blur(${blur}px)`,
            WebkitBackdropFilter: `blur(${blur}px)`,
            backgroundColor: `rgba(0,0,0,${opacity * 0.3})`,
            pointerEvents: "none",
          }}
        />
      );
    }

    default:
      return null;
  }
};
