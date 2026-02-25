import fs from "fs";
import path from "path";
import type { TranscriptionResult, CompositionData, Scene } from "../src/types";
import { groupSegmentsIntoScenes } from "../src/utils/captions";

const FPS = 30;
const SCENE_DURATION_SEC = 10;
const MEDIA_EXTENSIONS = new Set([
  ".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp",
  ".mp4", ".webm", ".mov",
]);
const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"]);

function scanMediaFiles(mediaDir: string): { file: string; type: "image" | "video" }[] {
  if (!fs.existsSync(mediaDir)) {
    return [];
  }

  return fs
    .readdirSync(mediaDir)
    .filter((f) => MEDIA_EXTENSIONS.has(path.extname(f).toLowerCase()))
    .sort()
    .map((f) => ({
      file: `media/${f}`,
      type: IMAGE_EXTENSIONS.has(path.extname(f).toLowerCase())
        ? ("image" as const)
        : ("video" as const),
    }));
}

function parseArgs(): { title: string; transcriptionPath: string; audioPath: string } {
  const args = process.argv.slice(2);
  let title = "Untitled Video";
  let transcriptionPath = path.resolve("temp/transcription.json");
  let audioPath = "";

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--title" && args[i + 1]) {
      title = args[i + 1];
      i++;
    } else if (args[i] === "--transcription" && args[i + 1]) {
      transcriptionPath = path.resolve(args[i + 1]);
      i++;
    } else if (args[i] === "--audio" && args[i + 1]) {
      // staticFile()용 상대 경로로 변환 (audio/filename.mp3)
      const raw = args[i + 1];
      audioPath = `audio/${path.basename(raw)}`;
      i++;
    }
  }

  // audio 경로가 지정되지 않은 경우 public/audio 폴더의 첫 번째 mp3 사용
  if (!audioPath) {
    const audioDir = path.resolve("public/audio");
    if (fs.existsSync(audioDir)) {
      const mp3Files = fs.readdirSync(audioDir).filter((f) => f.endsWith(".mp3"));
      if (mp3Files.length > 0) {
        audioPath = `audio/${mp3Files[0]}`;
      }
    }
  }

  return { title, transcriptionPath, audioPath };
}

function main() {
  const { title, transcriptionPath, audioPath } = parseArgs();

  if (!fs.existsSync(transcriptionPath)) {
    console.error(`❌ 트랜스크립션 파일을 찾을 수 없습니다: ${transcriptionPath}`);
    console.error("   먼저 npx tsx scripts/transcribe.ts <mp3파일> 을 실행하세요.");
    process.exit(1);
  }

  if (!audioPath) {
    console.error("❌ 오디오 파일을 찾을 수 없습니다.");
    console.error("   public/audio/ 폴더에 MP3 파일을 넣거나 --audio 옵션을 사용하세요.");
    process.exit(1);
  }

  console.log(`🎬 Composition 빌드 시작`);
  console.log(`   제목: ${title}`);
  console.log(`   오디오: ${audioPath}`);

  const transcription: TranscriptionResult = JSON.parse(
    fs.readFileSync(transcriptionPath, "utf-8"),
  );

  const mediaFiles = scanMediaFiles(path.resolve("public/media"));
  console.log(`   미디어 파일: ${mediaFiles.length}개 발견`);

  // 세그먼트를 씬으로 그룹핑
  const sceneGroups = groupSegmentsIntoScenes(
    transcription.segments,
    FPS,
    SCENE_DURATION_SEC,
  );

  // 미디어 파일을 씬에 순환 매핑
  const scenes: Scene[] = sceneGroups.map((group, idx) => {
    const mediaIndex = mediaFiles.length > 0 ? idx % mediaFiles.length : -1;
    const media = mediaIndex >= 0 ? mediaFiles[mediaIndex] : null;

    return {
      id: `scene-${String(idx + 1).padStart(3, "0")}`,
      startFrame: group.startFrame,
      endFrame: group.endFrame,
      mediaFile: media?.file ?? "",
      mediaType: media?.type ?? "image",
      captions: group.captions,
      imageAssets: [],
    };
  });

  const totalDurationInFrames =
    scenes.length > 0 ? scenes[scenes.length - 1].endFrame : 0;

  const compositionData: CompositionData = {
    title,
    audioFile: audioPath,
    fps: FPS,
    totalDurationInFrames,
    scenes,
  };

  // public/에 저장 — Studio의 staticFile()과 렌더러 모두 이 파일을 사용
  const outputPath = path.resolve("public", "composition-data.json");
  fs.writeFileSync(outputPath, JSON.stringify(compositionData, null, 2), "utf-8");

  console.log(`✅ Composition 빌드 완료: ${outputPath}`);
  console.log(`   씬 수: ${scenes.length}`);
  console.log(`   총 프레임: ${totalDurationInFrames} (${(totalDurationInFrames / FPS).toFixed(1)}초)`);
}

main();
