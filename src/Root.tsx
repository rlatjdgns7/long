import React from "react";
import { Composition, staticFile } from "remotion";
import { z } from "zod";
import { LongformVideo } from "./components/LongformVideo";

const CaptionWordSchema = z.object({
  word: z.string(),
  startFrame: z.number(),
  endFrame: z.number(),
});

const CaptionSchema = z.object({
  text: z.string(),
  startFrame: z.number(),
  endFrame: z.number(),
  words: z.array(CaptionWordSchema).optional(),
});

const ImageAssetSchema = z.object({
  id: z.string(),
  file: z.string(),
  startFrame: z.number(),
  endFrame: z.number(),
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  animation: z.enum(["fade", "slide-up", "scale", "none"]),
});

const TransitionTypeSchema = z.enum(["fade", "slide-left", "slide-right", "zoom", "blur", "none"]);

const SceneSchema = z.object({
  id: z.string(),
  startFrame: z.number(),
  endFrame: z.number(),
  mediaFile: z.string(),
  mediaType: z.enum(["image", "video"]),
  captions: z.array(CaptionSchema),
  imageAssets: z.array(ImageAssetSchema).optional(),
  transition: TransitionTypeSchema.optional(),
  transitionSfx: z.string().optional(),
});

const CompositionDataSchema = z.object({
  title: z.string(),
  audioFile: z.string(),
  fps: z.number(),
  totalDurationInFrames: z.number(),
  scenes: z.array(SceneSchema),
});

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="longform-video"
      component={LongformVideo}
      schema={CompositionDataSchema}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={300}
      defaultProps={{
        title: "Sample Video",
        audioFile: "",
        fps: 30,
        totalDurationInFrames: 300,
        scenes: [],
      }}
      calculateMetadata={async ({ props, abortSignal }) => {
        // 렌더링 시 inputProps가 전달되면 그대로 사용
        if (props.scenes && props.scenes.length > 0) {
          return {
            durationInFrames: props.totalDurationInFrames || 300,
            fps: props.fps || 30,
          };
        }
        // Studio 미리보기: public/composition-data.json에서 로드
        try {
          const res = await fetch(staticFile("composition-data.json"), {
            signal: abortSignal,
          });
          if (!res.ok) throw new Error("not found");
          const data = await res.json();
          return {
            durationInFrames: data.totalDurationInFrames || 300,
            fps: data.fps || 30,
            props: data,
          };
        } catch {
          return { durationInFrames: 300, fps: 30 };
        }
      }}
    />
  );
};
