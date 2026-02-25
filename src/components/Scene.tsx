import React, { useState } from "react";
import {
  AbsoluteFill,
  Img,
  Video,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
  staticFile,
} from "remotion";
import type { Scene as SceneType, ImageAsset } from "../types";
import { Subtitle } from "./Subtitle";
import { TransitionOverlay } from "./TransitionOverlay";

const FADE_FRAMES = 8;

/**
 * 일반 <img> 기반 — Remotion Img의 delayRender 문제 회피.
 * 404여도 Player가 멈추지 않고 플레이스홀더를 보여줌.
 */
const SafeImg: React.FC<{
  src: string;
  style?: React.CSSProperties;
  alt?: string;
}> = ({ src, style, alt }) => {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        style={{
          ...style,
          background: "linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#555",
          fontSize: 14,
        }}
      >
        이미지 없음
      </div>
    );
  }
  return (
    <img
      src={src}
      style={style}
      alt={alt || ""}
      onError={() => setFailed(true)}
    />
  );
};

const ImageAssetOverlay: React.FC<{ asset: ImageAsset; sceneFrame: number }> = ({
  asset,
  sceneFrame,
}) => {
  const { fps } = useVideoConfig();
  const localFrame = sceneFrame - asset.startFrame;
  const duration = asset.endFrame - asset.startFrame;

  if (sceneFrame < asset.startFrame || sceneFrame > asset.endFrame) return null;

  const fadeIn = interpolate(localFrame, [0, FADE_FRAMES], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(
    localFrame,
    [duration - FADE_FRAMES, duration],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const opacity = Math.min(fadeIn, fadeOut);

  let transform = "";
  if (asset.animation === "slide-up") {
    const y = interpolate(localFrame, [0, FADE_FRAMES], [30, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    transform = `translateY(${y}px)`;
  } else if (asset.animation === "scale") {
    const s = spring({ frame: localFrame, fps, config: { damping: 12 } });
    transform = `scale(${s})`;
  }

  return (
    <div
      style={{
        position: "absolute",
        left: `${asset.x}%`,
        top: `${asset.y}%`,
        width: `${asset.width}%`,
        height: `${asset.height}%`,
        opacity,
        transform,
        borderRadius: 8,
        overflow: "hidden",
        boxShadow: "0 4px 24px rgba(0,0,0,0.5)",
      }}
    >
      <SafeImg
        src={staticFile(asset.file)}
        style={{ width: "100%", height: "100%", objectFit: "contain" }}
      />
    </div>
  );
};

interface SceneProps {
  scene: SceneType;
}

export const Scene: React.FC<SceneProps> = ({ scene }) => {
  const frame = useCurrentFrame();
  const sceneDuration = scene.endFrame - scene.startFrame;

  // Ken Burns 효과
  const scale = interpolate(frame, [0, sceneDuration], [1.0, 1.15], {
    extrapolateRight: "clamp",
  });
  const translateX = interpolate(frame, [0, sceneDuration], [0, -15], {
    extrapolateRight: "clamp",
  });
  const translateY = interpolate(frame, [0, sceneDuration], [0, -8], {
    extrapolateRight: "clamp",
  });

  // 현재 프레임에 해당하는 자막
  const absoluteFrame = frame + scene.startFrame;
  const activeCaption =
    scene.captions.find(
      (c) => absoluteFrame >= c.startFrame && absoluteFrame <= c.endFrame,
    ) ?? null;

  return (
    <AbsoluteFill>
      {/* 배경 미디어 */}
      <AbsoluteFill
        style={{
          transform: `scale(${scale}) translate(${translateX}px, ${translateY}px)`,
        }}
      >
        {scene.mediaFile ? (
          scene.mediaType === "video" ? (
            <Video
              src={staticFile(scene.mediaFile)}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <SafeImg
              src={staticFile(scene.mediaFile)}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          )
        ) : (
          <AbsoluteFill
            style={{
              background: "linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)",
            }}
          />
        )}
      </AbsoluteFill>

      {/* 어두운 오버레이 (자막 가독성) */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(to top, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.1) 40%, rgba(0,0,0,0.0) 60%)",
        }}
      />

      {/* 이미지 에셋 오버레이 */}
      {scene.imageAssets?.map((asset) => (
        <ImageAssetOverlay key={asset.id} asset={asset} sceneFrame={frame} />
      ))}

      {/* 자막 */}
      <Subtitle caption={activeCaption} />

      {/* 전환 효과 — scene.transition 타입 전달 */}
      <TransitionOverlay
        startFrame={0}
        endFrame={sceneDuration}
        type={scene.transition || "fade"}
      />
    </AbsoluteFill>
  );
};
