import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import type { TranscriptionResult } from "../src/types";

function transcribe(mp3Path: string): TranscriptionResult {
  const absolutePath = path.resolve(mp3Path);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`파일을 찾을 수 없습니다: ${absolutePath}`);
  }

  const tempDir = path.resolve("temp");
  fs.mkdirSync(tempDir, { recursive: true });

  console.log(`🎙️ Whisper 로컬 변환 시작: ${absolutePath}`);

  // whisper CLI로 word-level timestamps JSON 출력
  const cmd = [
    "python", "-m", "whisper",
    `"${absolutePath}"`,
    "--model", "medium",
    "--language", "ko",
    "--output_format", "json",
    "--word_timestamps", "True",
    "--output_dir", `"${tempDir}"`,
  ].join(" ");

  console.log(`   실행: ${cmd}`);
  execSync(cmd, { stdio: "inherit", timeout: 30 * 60 * 1000 });

  // whisper는 파일명.json 으로 출력
  const baseName = path.basename(absolutePath, path.extname(absolutePath));
  const whisperJsonPath = path.join(tempDir, `${baseName}.json`);

  if (!fs.existsSync(whisperJsonPath)) {
    throw new Error(`Whisper 출력 파일을 찾을 수 없습니다: ${whisperJsonPath}`);
  }

  const whisperOutput = JSON.parse(fs.readFileSync(whisperJsonPath, "utf-8"));

  // whisper JSON → 우리 형식으로 변환
  const segments = (whisperOutput.segments ?? []).map((seg: any, idx: number) => ({
    id: idx,
    text: (seg.text ?? "").trim(),
    start: seg.start ?? 0,
    end: seg.end ?? 0,
    words: (seg.words ?? []).map((w: any) => ({
      word: (w.word ?? "").trim(),
      start: w.start ?? 0,
      end: w.end ?? 0,
    })),
  }));

  const lastSeg = segments[segments.length - 1];
  const duration = lastSeg ? lastSeg.end : 0;

  return {
    segments,
    duration,
    language: whisperOutput.language ?? "ko",
    text: segments.map((s: any) => s.text).join(" "),
  };
}

function main() {
  const mp3Path = process.argv[2];
  if (!mp3Path) {
    console.error("사용법: npx tsx scripts/transcribe.ts <mp3파일경로>");
    process.exit(1);
  }

  const result = transcribe(mp3Path);

  const outputDir = path.resolve("temp");
  fs.mkdirSync(outputDir, { recursive: true });

  const outputPath = path.join(outputDir, "transcription.json");
  fs.writeFileSync(outputPath, JSON.stringify(result, null, 2), "utf-8");
  console.log(`✅ 변환 완료: ${outputPath}`);
  console.log(`   세그먼트 수: ${result.segments.length}`);
  console.log(`   총 길이: ${result.duration.toFixed(1)}초`);

  // MP3를 public/audio/에 복사 (Remotion staticFile용)
  const publicAudioDir = path.resolve("public/audio");
  fs.mkdirSync(publicAudioDir, { recursive: true });
  const destAudioPath = path.join(publicAudioDir, path.basename(mp3Path));
  if (!fs.existsSync(destAudioPath)) {
    fs.copyFileSync(path.resolve(mp3Path), destAudioPath);
    console.log(`   오디오 복사: public/audio/${path.basename(mp3Path)}`);
  }

  // 사람이 읽을 수 있는 텍스트도 저장
  const textPath = path.join(outputDir, "transcription.txt");
  const textContent = result.segments
    .map((seg) => `[${formatTime(seg.start)} → ${formatTime(seg.end)}] ${seg.text}`)
    .join("\n");
  fs.writeFileSync(textPath, textContent, "utf-8");
  console.log(`   텍스트 파일: ${textPath}`);
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

main();
