import React from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  staticFile,
} from "remotion";
import type { CompositionData, Scene as SceneType } from "../types";
import { Scene } from "./Scene";
import { TitleCard } from "./TitleCard";

const TITLE_DURATION_FRAMES = 90; // 3 seconds at 30fps

export const LongformVideo: React.FC<Record<string, unknown>> = (props) => {
  const data = props as unknown as CompositionData;
  const title = data?.title || "";
  const audioFile = data?.audioFile || "";
  const scenes = data?.scenes || [];

  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      {/* 메인 오디오 트랙 */}
      {audioFile && (
        <Audio src={staticFile(audioFile)} />
      )}

      {/* 타이틀 카드 */}
      {title && (
        <Sequence durationInFrames={TITLE_DURATION_FRAMES}>
          <TitleCard title={title} durationInFrames={TITLE_DURATION_FRAMES} />
        </Sequence>
      )}

      {/* 씬 + 효과음 */}
      {scenes.map((scene: SceneType) => {
        const sceneDuration = scene.endFrame - scene.startFrame;
        if (sceneDuration <= 0) return null;

        return (
          <React.Fragment key={scene.id}>
            {/* 효과음: 씬 시작 5프레임 전부터 30프레임 동안 */}
            {scene.transitionSfx && (
              <Sequence
                from={Math.max(0, scene.startFrame - 5)}
                durationInFrames={30}
              >
                <Audio src={staticFile(scene.transitionSfx)} volume={0.6} />
              </Sequence>
            )}

            {/* 씬 본체 */}
            <Sequence
              from={scene.startFrame}
              durationInFrames={sceneDuration}
            >
              <Scene scene={scene} />
            </Sequence>
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};
