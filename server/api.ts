import fs from "fs";
import path from "path";
import { execSync, spawn } from "child_process";
import type { IncomingMessage, ServerResponse } from "http";
import multer from "multer";

const PUBLIC_DIR = path.resolve("public");
const COMPOSITION_PATH = path.join(PUBLIC_DIR, "composition-data.json");
const AUDIO_DIR = path.join(PUBLIC_DIR, "audio");
const MEDIA_DIR = path.join(PUBLIC_DIR, "media");
const SFX_DIR = path.join(PUBLIC_DIR, "audio", "sfx");
const TEMP_DIR = path.resolve("temp");

// Ensure directories exist
[AUDIO_DIR, MEDIA_DIR, SFX_DIR, TEMP_DIR].forEach((d) => fs.mkdirSync(d, { recursive: true }));

// Multer setup for file uploads
const audioUpload = multer({ dest: TEMP_DIR });
const mediaUpload = multer({ dest: TEMP_DIR });
const sfxUpload = multer({ dest: TEMP_DIR });

type Handler = (req: IncomingMessage & { url?: string; body?: any }, res: ServerResponse) => void | Promise<void>;

function parseBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString()));
      } catch {
        resolve({});
      }
    });
    req.on("error", reject);
  });
}

function multerPromise(upload: any, field: string) {
  return (req: any, res: any): Promise<void> =>
    new Promise((resolve, reject) => {
      upload.single(field)(req, res, (err: any) => {
        if (err) reject(err);
        else resolve();
      });
    });
}

export function createApiRouter() {
  return async (req: any, res: any, next: any) => {
    const url = req.url || "";
    const method = req.method || "GET";

    // Strip /api prefix if present (Vite middleware mounts at /api)
    const apiPath = url.split("?")[0];

    try {
      // GET /api/composition — read composition-data.json
      if (method === "GET" && apiPath === "/composition") {
        if (!fs.existsSync(COMPOSITION_PATH)) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: "composition-data.json not found" }));
          return;
        }
        const data = fs.readFileSync(COMPOSITION_PATH, "utf-8");
        res.setHeader("Content-Type", "application/json");
        res.end(data);
        return;
      }

      // PUT /api/composition — write composition-data.json
      if (method === "PUT" && apiPath === "/composition") {
        const body = await parseBody(req);
        fs.writeFileSync(COMPOSITION_PATH, JSON.stringify(body, null, 2), "utf-8");
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      // POST /api/upload/audio — upload MP3 to public/audio/
      if (method === "POST" && apiPath === "/upload/audio") {
        await multerPromise(audioUpload, "file")(req, res);
        const file = (req as any).file;
        if (!file) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "No file uploaded" }));
          return;
        }
        const destName = file.originalname;
        const destPath = path.join(AUDIO_DIR, destName);
        fs.renameSync(file.path, destPath);
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true, path: `audio/${destName}` }));
        return;
      }

      // POST /api/upload/media — upload image/video to public/media/
      if (method === "POST" && apiPath === "/upload/media") {
        await multerPromise(mediaUpload, "file")(req, res);
        const file = (req as any).file;
        if (!file) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "No file uploaded" }));
          return;
        }
        const destName = file.originalname;
        const destPath = path.join(MEDIA_DIR, destName);
        fs.renameSync(file.path, destPath);
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true, path: `media/${destName}` }));
        return;
      }

      // GET /api/media — list media files
      if (method === "GET" && apiPath === "/media") {
        const MEDIA_EXTENSIONS = new Set([
          ".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp",
          ".mp4", ".webm", ".mov",
        ]);
        const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"]);

        const files = fs.existsSync(MEDIA_DIR)
          ? fs.readdirSync(MEDIA_DIR)
              .filter((f) => MEDIA_EXTENSIONS.has(path.extname(f).toLowerCase()))
              .map((f) => ({
                name: f,
                path: `media/${f}`,
                type: IMAGE_EXTENSIONS.has(path.extname(f).toLowerCase()) ? "image" : "video",
              }))
          : [];
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(files));
        return;
      }

      // DELETE /api/media/:filename
      if (method === "DELETE" && apiPath.startsWith("/media/")) {
        const filename = decodeURIComponent(apiPath.slice("/media/".length));
        const filePath = path.join(MEDIA_DIR, filename);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ ok: true }));
        } else {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: "File not found" }));
        }
        return;
      }

      // GET /api/audio — list audio files
      if (method === "GET" && apiPath === "/audio") {
        const files = fs.existsSync(AUDIO_DIR)
          ? fs.readdirSync(AUDIO_DIR)
              .filter((f) => f.endsWith(".mp3") || f.endsWith(".wav"))
              .map((f) => ({ name: f, path: `audio/${f}` }))
          : [];
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(files));
        return;
      }

      // GET /api/sfx — list SFX files
      if (method === "GET" && apiPath === "/sfx") {
        const AUDIO_EXTS = new Set([".mp3", ".wav", ".ogg", ".m4a"]);
        const files = fs.existsSync(SFX_DIR)
          ? fs.readdirSync(SFX_DIR)
              .filter((f) => AUDIO_EXTS.has(path.extname(f).toLowerCase()))
              .map((f) => ({ name: f, path: `audio/sfx/${f}` }))
          : [];
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(files));
        return;
      }

      // POST /api/upload/sfx — upload SFX file
      if (method === "POST" && apiPath === "/upload/sfx") {
        await multerPromise(sfxUpload, "file")(req, res);
        const file = (req as any).file;
        if (!file) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "No file uploaded" }));
          return;
        }
        const destName = file.originalname;
        const destPath = path.join(SFX_DIR, destName);
        fs.renameSync(file.path, destPath);
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true, path: `audio/sfx/${destName}` }));
        return;
      }

      // POST /api/transcribe — run Whisper with spawn + SSE progress
      if (method === "POST" && apiPath === "/transcribe") {
        const body = await parseBody(req);
        const audioFile = body.audioFile; // e.g. "audio/10.mp3"
        if (!audioFile) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "audioFile required" }));
          return;
        }

        const absoluteAudioPath = path.join(PUBLIC_DIR, audioFile);
        if (!fs.existsSync(absoluteAudioPath)) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: "Audio file not found" }));
          return;
        }

        // SSE response
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");

        const sendSSE = (event: string, data: any) => {
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        sendSSE("progress", { stage: "transcribing", percent: 0, log: "Whisper 시작 중..." });

        try {
          const baseName = path.basename(absoluteAudioPath, path.extname(absoluteAudioPath));

          // Use spawn instead of execSync for real-time progress
          const child = spawn("python", [
            "-m", "whisper",
            absoluteAudioPath,
            "--model", "medium",
            "--language", "ko",
            "--output_format", "json",
            "--word_timestamps", "True",
            "--output_dir", TEMP_DIR,
          ], {
            cwd: path.resolve("."),
            shell: true,
          });

          let output = "";
          let lastPercent = 0;

          child.stderr.on("data", (data: Buffer) => {
            const text = data.toString();
            output += text;

            // Whisper outputs progress to stderr: "XX%|..." patterns
            const percentMatch = text.match(/(\d+)%\|/);
            if (percentMatch) {
              const pct = parseInt(percentMatch[1]);
              if (pct > lastPercent) {
                lastPercent = pct;
                // Map whisper 0-100% to our 5-85% range
                const mapped = 5 + Math.round(pct * 0.8);
                sendSSE("progress", { stage: "transcribing", percent: mapped, log: text.trim() });
              }
            }

            // Segment processing lines like "[00:01.000 --> 00:05.000] text"
            const segMatch = text.match(/\[(\d{2}:\d{2}\.\d+)\s*-->\s*(\d{2}:\d{2}\.\d+)\]/);
            if (segMatch) {
              sendSSE("progress", {
                stage: "transcribing",
                percent: Math.max(lastPercent, 10),
                log: `세그먼트 처리: ${segMatch[1]} → ${segMatch[2]}`,
              });
            }
          });

          child.stdout.on("data", (data: Buffer) => {
            output += data.toString();
          });

          child.on("close", (code) => {
            if (code !== 0) {
              sendSSE("error", { message: `Whisper exited with code ${code}\n${output.slice(-500)}` });
              res.end();
              return;
            }

            try {
              sendSSE("progress", { stage: "transcribing", percent: 85, log: "Whisper 완료, 결과 파싱 중..." });

              // Read Whisper output
              const whisperJsonPath = path.join(TEMP_DIR, `${baseName}.json`);
              const whisperOutput = JSON.parse(fs.readFileSync(whisperJsonPath, "utf-8"));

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

              const transcription = {
                segments,
                duration,
                language: whisperOutput.language ?? "ko",
                text: segments.map((s: any) => s.text).join(" "),
              };

              // Save transcription
              const transcriptionPath = path.join(TEMP_DIR, "transcription.json");
              fs.writeFileSync(transcriptionPath, JSON.stringify(transcription, null, 2), "utf-8");

              sendSSE("progress", { stage: "transcription_done", percent: 100, log: "음성인식 완료" });
              sendSSE("done", { transcription });
              res.end();
            } catch (err: any) {
              sendSSE("error", { message: `결과 파싱 실패: ${err.message}` });
              res.end();
            }
          });

          // Handle client disconnect
          req.on("close", () => {
            child.kill();
          });
        } catch (err: any) {
          sendSSE("error", { message: err.message });
          res.end();
        }
        return;
      }

      // POST /api/build — run build-composition
      if (method === "POST" && apiPath === "/build") {
        const body = await parseBody(req);
        const title = body.title || "Untitled Video";
        const audioFile = body.audioFile || "";

        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");

        const sendSSE = (event: string, data: any) => {
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        sendSSE("progress", { stage: "building", percent: 0 });

        try {
          const args = [
            "scripts/build-composition.ts",
            "--title", title,
          ];
          if (audioFile) {
            args.push("--audio", audioFile);
          }

          execSync(`npx tsx ${args.map(a => `"${a}"`).join(" ")}`, {
            cwd: path.resolve("."),
            timeout: 60 * 1000,
          });

          sendSSE("progress", { stage: "build_done", percent: 100 });

          // Read and return the built composition
          if (fs.existsSync(COMPOSITION_PATH)) {
            const data = JSON.parse(fs.readFileSync(COMPOSITION_PATH, "utf-8"));
            sendSSE("done", { composition: data });
          } else {
            sendSSE("done", { composition: null });
          }
          res.end();
        } catch (err: any) {
          sendSSE("error", { message: err.message });
          res.end();
        }
        return;
      }

      // POST /api/render — render video + SSE progress with stage parsing
      if (method === "POST" && apiPath === "/render") {
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");

        const sendSSE = (event: string, data: any) => {
          res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        sendSSE("progress", { stage: "bundling", percent: 0, log: "번들링 시작..." });

        try {
          const child = spawn("npx", ["tsx", "scripts/render.ts"], {
            cwd: path.resolve("."),
            shell: true,
          });

          let output = "";
          let currentStage = "bundling";

          child.stdout.on("data", (data: Buffer) => {
            const text = data.toString();
            output += text;

            // Stage detection
            if (text.includes("번들링 시작") || text.includes("bundle") || text.includes("Bundling")) {
              currentStage = "bundling";
              sendSSE("progress", { stage: "bundling", percent: 0, log: text.trim() });
            }
            if (text.includes("번들링 완료") || text.includes("bundled") || text.includes("Bundled")) {
              sendSSE("progress", { stage: "bundling", percent: 100, log: text.trim() });
              currentStage = "rendering";
            }
            if (text.includes("Composition") || text.includes("composition") || text.includes("선택")) {
              currentStage = "selecting";
              sendSSE("progress", { stage: "selecting", percent: 0, log: text.trim() });
            }
            if (text.includes("렌더링 시작") || text.includes("Rendering") || text.includes("rendering")) {
              currentStage = "rendering";
              sendSSE("progress", { stage: "rendering", percent: 0, log: text.trim() });
            }

            // Parse progress percentage
            const match = text.match(/진행률:\s*([\d.]+)%/);
            if (match) {
              sendSSE("progress", { stage: "rendering", percent: parseFloat(match[1]), log: text.trim() });
            }

            // Remotion-style progress: "Rendered frame X/Y"
            const frameMatch = text.match(/(\d+)\s*\/\s*(\d+)/);
            if (frameMatch && currentStage === "rendering") {
              const current = parseInt(frameMatch[1]);
              const total = parseInt(frameMatch[2]);
              if (total > 0) {
                const pct = Math.round((current / total) * 100);
                sendSSE("progress", { stage: "rendering", percent: pct, log: `프레임 ${current}/${total}` });
              }
            }
          });

          child.stderr.on("data", (data: Buffer) => {
            const text = data.toString();
            output += text;

            // Remotion often logs to stderr
            const match = text.match(/진행률:\s*([\d.]+)%/);
            if (match) {
              sendSSE("progress", { stage: "rendering", percent: parseFloat(match[1]), log: text.trim() });
            }
            const frameMatch = text.match(/(\d+)\s*\/\s*(\d+)/);
            if (frameMatch && currentStage === "rendering") {
              const current = parseInt(frameMatch[1]);
              const total = parseInt(frameMatch[2]);
              if (total > 0) {
                const pct = Math.round((current / total) * 100);
                sendSSE("progress", { stage: "rendering", percent: pct, log: `프레임 ${current}/${total}` });
              }
            }
          });

          child.on("close", (code) => {
            if (code === 0) {
              // Find output file
              const outputDir = path.resolve("output");
              const files = fs.existsSync(outputDir)
                ? fs.readdirSync(outputDir).filter((f) => f.endsWith(".mp4"))
                : [];
              const latest = files.sort((a, b) => {
                const aTime = fs.statSync(path.join(outputDir, a)).mtimeMs;
                const bTime = fs.statSync(path.join(outputDir, b)).mtimeMs;
                return bTime - aTime;
              })[0];

              // Get file size
              let fileSize = "";
              if (latest) {
                const stat = fs.statSync(path.join(outputDir, latest));
                const mb = (stat.size / (1024 * 1024)).toFixed(1);
                fileSize = `${mb} MB`;
              }

              sendSSE("progress", { stage: "render_done", percent: 100, log: "렌더링 완료" });
              sendSSE("done", {
                outputFile: latest ? `output/${latest}` : null,
                fileSize,
                fileName: latest || null,
              });
            } else {
              sendSSE("error", { message: `Render failed with code ${code}\n${output.slice(-500)}` });
            }
            res.end();
          });

          // Handle client disconnect
          req.on("close", () => {
            child.kill();
          });
        } catch (err: any) {
          sendSSE("error", { message: err.message });
          res.end();
        }
        return;
      }

      // Not matched — pass to next middleware
      next();
    } catch (err: any) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: err.message }));
    }
  };
}
