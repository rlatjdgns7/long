import React from "react";
import {
  interpolate,
  useCurrentFrame,
  spring,
  useVideoConfig,
} from "remotion";
import type { Caption } from "../types";

interface SubtitleProps {
  caption: Caption | null;
}

export const Subtitle: React.FC<SubtitleProps> = ({ caption }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!caption) return null;

  const relativeFrame = frame - caption.startFrame;

  const enterProgress = spring({
    frame: relativeFrame,
    fps,
    config: { damping: 15, stiffness: 120 },
  });

  const captionDuration = caption.endFrame - caption.startFrame;
  const exitStart = captionDuration - 8;
  const exitOpacity = interpolate(
    relativeFrame,
    [exitStart, captionDuration],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const opacity = Math.min(enterProgress, exitOpacity);
  const translateY = interpolate(enterProgress, [0, 1], [20, 0]);

  return (
    <div
      style={{
        position: "absolute",
        bottom: 80,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        opacity,
        transform: `translateY(${translateY}px)`,
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(0, 0, 0, 0.75)",
          borderRadius: 12,
          padding: "16px 32px",
          maxWidth: "80%",
        }}
      >
        <span
          style={{
            color: "white",
            fontSize: 42,
            fontWeight: 600,
            fontFamily: "'Noto Sans KR', sans-serif",
            lineHeight: 1.4,
            textAlign: "center",
            display: "inline",
          }}
        >
          {caption.words && caption.words.length > 0
            ? caption.words.map((word, i) => {
                const isActive =
                  frame >= word.startFrame && frame <= word.endFrame;
                const isPast = frame > word.endFrame;
                return (
                  <span
                    key={i}
                    style={{
                      color: isActive
                        ? "#60a5fa"
                        : isPast
                          ? "#e2e8f0"
                          : "#94a3b8",
                      transition: "color 0.1s",
                    }}
                  >
                    {word.word}
                  </span>
                );
              })
            : caption.text}
        </span>
      </div>
    </div>
  );
};
