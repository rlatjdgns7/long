import path from "path";
import fs from "fs";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
async function main() {
  const compositionPath = path.resolve("public/composition-data.json");
  if (!fs.existsSync(compositionPath)) {
    console.error("❌ composition-data.json을 찾을 수 없습니다.");
    console.error("   먼저 npx tsx scripts/build-composition.ts 를 실행하세요.");
    process.exit(1);
  }

  const inputProps = JSON.parse(
    fs.readFileSync(compositionPath, "utf-8"),
  ) as Record<string, unknown>;

  const outputDir = path.resolve("output");
  fs.mkdirSync(outputDir, { recursive: true });

  const title = (inputProps.title as string) || "output";
  const outputPath = path.join(
    outputDir,
    `${title.replace(/[^a-zA-Z0-9가-힣\s-]/g, "").trim().replace(/\s+/g, "-")}.mp4`,
  );

  console.log("📦 번들링 시작...");
  const bundleLocation = await bundle({
    entryPoint: path.resolve("src/index.ts"),
    webpackOverride: (config) => config,
  });
  console.log("✅ 번들링 완료");

  console.log("🎯 Composition 선택...");
  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: "longform-video",
    inputProps,
  });
  console.log(`   해상도: ${composition.width}x${composition.height}`);
  console.log(`   FPS: ${composition.fps}`);
  console.log(`   프레임 수: ${composition.durationInFrames}`);
  console.log(`   길이: ${(composition.durationInFrames / composition.fps).toFixed(1)}초`);

  console.log("🎬 렌더링 시작...");
  await renderMedia({
    composition,
    serveUrl: bundleLocation,
    codec: "h264",
    outputLocation: outputPath,
    inputProps,
    onProgress: ({ progress }) => {
      const percent = (progress * 100).toFixed(1);
      process.stdout.write(`\r   진행률: ${percent}%`);
    },
  });

  console.log(`\n✅ 렌더링 완료: ${outputPath}`);
}

main().catch((err) => {
  console.error("❌ 렌더링 실패:", err.message);
  process.exit(1);
});
