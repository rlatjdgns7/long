import React from "react";
import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  spring,
  useVideoConfig,
} from "remotion";

interface TitleCardProps {
  title: string;
  durationInFrames: number;
}

export const TitleCard: React.FC<TitleCardProps> = ({ title, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleScale = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 100 },
  });

  const opacity = interpolate(
    frame,
    [0, 15, durationInFrames - 15, durationInFrames],
    [0, 1, 1, 0],
    { extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0a0a0a",
        justifyContent: "center",
        alignItems: "center",
        opacity,
      }}
    >
      <div
        style={{
          transform: `scale(${titleScale})`,
          color: "white",
          fontSize: 64,
          fontWeight: 700,
          fontFamily: "'Noto Sans KR', sans-serif",
          textAlign: "center",
          maxWidth: "80%",
          lineHeight: 1.3,
          textShadow: "0 4px 20px rgba(0,0,0,0.5)",
        }}
      >
        {title}
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 120,
          width: 60,
          height: 3,
          backgroundColor: "#3b82f6",
          borderRadius: 2,
          opacity: titleScale,
        }}
      />
    </AbsoluteFill>
  );
};
