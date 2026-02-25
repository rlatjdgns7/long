import React, { useState, useRef, useEffect, useCallback } from "react";
import { uploadAudio, fetchAudioList, transcribeAudio, buildComposition } from "../api";
import { useStore } from "../store";

type WorkflowStep = "upload" | "transcribing" | "building" | "done";

const STEPS: { key: WorkflowStep; label: string; icon: string }[] = [
  { key: "upload", label: "업로드", icon: "1" },
  { key: "transcribing", label: "음성인식", icon: "2" },
  { key: "building", label: "컴포지션 빌드", icon: "3" },
  { key: "done", label: "완료", icon: "4" },
];

export const AudioPanel: React.FC = () => {
  const { state, dispatch, load } = useStore();
  const [audioFiles, setAudioFiles] = useState<{ name: string; path: string }[]>([]);
  const [selectedAudio, setSelectedAudio] = useState("");
  const [title, setTitle] = useState(state.composition?.title || "Untitled Video");
  const [progress, setProgress] = useState<{ stage: string; percent: number; log?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState<WorkflowStep>("upload");
  const [logs, setLogs] = useState<string[]>([]);
  const [logsExpanded, setLogsExpanded] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const cancelRef = useRef<(() => void) | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchAudioList().then((files) => {
      setAudioFiles(files);
      if (files.length > 0 && !selectedAudio) {
        setSelectedAudio(files[0].path);
      }
    });
  }, []);

  useEffect(() => {
    if (state.composition?.title) {
      setTitle(state.composition.title);
    }
  }, [state.composition?.title]);

  // Auto-scroll logs
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const startTimer = useCallback(() => {
    setElapsedTime(0);
    timerRef.current = setInterval(() => {
      setElapsedTime((prev) => prev + 1);
    }, 1000);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const addLog = useCallback((msg: string) => {
    setLogs((prev) => [...prev.slice(-100), `[${new Date().toLocaleTimeString()}] ${msg}`]);
  }, []);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const handleUpload = async (file: File) => {
    if (!file.name.match(/\.(mp3|wav)$/i)) {
      setError("MP3 또는 WAV 파일만 업로드 가능합니다.");
      return;
    }
    setError(null);
    const result = await uploadAudio(file);
    const files = await fetchAudioList();
    setAudioFiles(files);
    setSelectedAudio(result.path);
    addLog(`파일 업로드 완료: ${file.name}`);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleUpload(file);
  };

  const handleCancel = () => {
    if (cancelRef.current) {
      cancelRef.current();
      cancelRef.current = null;
    }
    stopTimer();
    setProgress(null);
    setCurrentStep("upload");
    addLog("작업이 취소되었습니다.");
  };

  const handleTranscribe = () => {
    if (!selectedAudio) return;
    setError(null);
    setLogs([]);
    setCurrentStep("transcribing");
    setProgress({ stage: "transcribing", percent: 0 });
    startTimer();
    addLog(`음성인식 시작: ${selectedAudio}`);

    const cancel = transcribeAudio(selectedAudio, (event, data) => {
      if (event === "progress") {
        setProgress(data);
        if (data.log) addLog(data.log);
        if (data.stage === "transcription_done") {
          setCurrentStep("building");
          addLog("음성인식 완료, 컴포지션 빌드 시작...");
        }
      } else if (event === "done") {
        addLog("음성인식 결과 수신 완료");
        setProgress({ stage: "building", percent: 0 });
        setCurrentStep("building");

        // Auto-build composition after transcription
        const cancelBuild = buildComposition(title, selectedAudio, (buildEvent, buildData) => {
          if (buildEvent === "progress") {
            setProgress(buildData);
            if (buildData.log) addLog(buildData.log);
            if (buildData.stage === "build_done") {
              setCurrentStep("done");
              addLog("컴포지션 빌드 완료!");
            }
          } else if (buildEvent === "done") {
            setProgress(null);
            setCurrentStep("done");
            stopTimer();
            addLog("모든 작업 완료!");
            load();
          } else if (buildEvent === "error") {
            setError(buildData.message);
            setProgress(null);
            setCurrentStep("upload");
            stopTimer();
            addLog(`빌드 오류: ${buildData.message}`);
          }
        });
        cancelRef.current = cancelBuild;
      } else if (event === "error") {
        setError(data.message);
        setProgress(null);
        setCurrentStep("upload");
        stopTimer();
        addLog(`오류: ${data.message}`);
      }
    });
    cancelRef.current = cancel;
  };

  const isWorking = !!progress;

  return (
    <div style={styles.panel}>
      <h3 style={styles.heading}>오디오 & 음성인식</h3>

      {/* Step Indicator */}
      <div style={styles.stepContainer}>
        {STEPS.map((step, idx) => {
          const stepIdx = STEPS.findIndex((s) => s.key === currentStep);
          const isCompleted = idx < stepIdx || currentStep === "done";
          const isCurrent = idx === stepIdx && currentStep !== "done";
          const isActive = isCompleted || isCurrent;

          return (
            <React.Fragment key={step.key}>
              {idx > 0 && (
                <div style={{
                  ...styles.stepLine,
                  backgroundColor: isCompleted ? "#3b82f6" : "#333",
                }} />
              )}
              <div style={styles.stepItem}>
                <div style={{
                  ...styles.stepCircle,
                  backgroundColor: isCompleted ? "#22c55e" : isCurrent ? "#3b82f6" : "#333",
                  color: isActive ? "white" : "#666",
                }}>
                  {isCompleted ? "\u2713" : step.icon}
                </div>
                <span style={{
                  ...styles.stepLabel,
                  color: isActive ? "#ddd" : "#555",
                  fontWeight: isCurrent ? 600 : 400,
                }}>
                  {step.label}
                </span>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* Elapsed Time */}
      {isWorking && (
        <div style={styles.timerRow}>
          <span style={styles.timerLabel}>경과시간</span>
          <span style={styles.timerValue}>{formatTime(elapsedTime)}</span>
        </div>
      )}

      {/* Drop zone */}
      <div
        style={{
          ...styles.dropZone,
          borderColor: dragging ? "#3b82f6" : "#333",
          background: dragging ? "rgba(59,130,246,0.1)" : "#1a1a1a",
        }}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <span>MP3/WAV 파일을 드래그하거나 클릭하여 업로드</span>
        <input
          ref={fileInputRef}
          type="file"
          accept=".mp3,.wav"
          style={{ display: "none" }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleUpload(file);
          }}
        />
      </div>

      {/* Audio file selection */}
      {audioFiles.length > 0 && (
        <select
          style={styles.select}
          value={selectedAudio}
          onChange={(e) => setSelectedAudio(e.target.value)}
        >
          {audioFiles.map((f) => (
            <option key={f.path} value={f.path}>{f.name}</option>
          ))}
        </select>
      )}

      {/* Title input */}
      <input
        style={styles.input}
        placeholder="영상 제목"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />

      {/* Action buttons */}
      <div style={styles.buttonRow}>
        <button
          style={{
            ...styles.button,
            opacity: !selectedAudio || isWorking ? 0.5 : 1,
            flex: 1,
          }}
          disabled={!selectedAudio || isWorking}
          onClick={handleTranscribe}
        >
          {isWorking ? "작업 중..." : "음성인식 시작"}
        </button>
        {isWorking && (
          <button style={styles.cancelButton} onClick={handleCancel}>
            취소
          </button>
        )}
      </div>

      {/* Progress bar */}
      {progress && (
        <div style={styles.progressContainer}>
          <div style={{ ...styles.progressBar, width: `${progress.percent}%` }} />
          <span style={styles.progressText}>
            {progress.stage === "transcribing" ? "음성인식 중" :
             progress.stage === "transcription_done" ? "음성인식 완료" :
             progress.stage === "building" ? "컴포지션 빌드 중" :
             progress.stage === "build_done" ? "완료" :
             progress.stage} {progress.percent}%
          </span>
        </div>
      )}

      {/* Real-time Logs */}
      {logs.length > 0 && (
        <div style={styles.logSection}>
          <button
            style={styles.logToggle}
            onClick={() => setLogsExpanded(!logsExpanded)}
          >
            {logsExpanded ? "\u25BC" : "\u25B6"} 로그 ({logs.length})
          </button>
          {logsExpanded && (
            <div style={styles.logContainer}>
              {logs.map((log, i) => (
                <div key={i} style={styles.logLine}>{log}</div>
              ))}
              <div ref={logEndRef} />
            </div>
          )}
        </div>
      )}

      {error && <div style={styles.error}>{error}</div>}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  panel: { display: "flex", flexDirection: "column", gap: 10 },
  heading: { fontSize: 14, fontWeight: 600, color: "#ccc", margin: 0 },
  stepContainer: {
    display: "flex",
    alignItems: "center",
    gap: 0,
    padding: "8px 0",
  },
  stepItem: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 4,
    minWidth: 50,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 12,
    fontWeight: 600,
    transition: "all 0.3s",
  },
  stepLabel: {
    fontSize: 10,
    textAlign: "center",
    whiteSpace: "nowrap",
  },
  stepLine: {
    flex: 1,
    height: 2,
    minWidth: 12,
    transition: "background-color 0.3s",
    marginBottom: 18,
  },
  timerRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "4px 8px",
    background: "#1a1a1a",
    borderRadius: 6,
  },
  timerLabel: { fontSize: 12, color: "#888" },
  timerValue: { fontSize: 14, fontWeight: 600, color: "#3b82f6", fontVariantNumeric: "tabular-nums" },
  dropZone: {
    border: "2px dashed #333",
    borderRadius: 8,
    padding: "20px 12px",
    textAlign: "center",
    cursor: "pointer",
    fontSize: 13,
    color: "#888",
    transition: "all 0.2s",
  },
  select: {
    background: "#1a1a1a",
    border: "1px solid #333",
    borderRadius: 6,
    padding: "8px 10px",
    color: "#ddd",
    fontSize: 13,
  },
  input: {
    background: "#1a1a1a",
    border: "1px solid #333",
    borderRadius: 6,
    padding: "8px 10px",
    color: "#ddd",
    fontSize: 13,
  },
  buttonRow: {
    display: "flex",
    gap: 8,
  },
  button: {
    background: "#3b82f6",
    color: "white",
    border: "none",
    borderRadius: 6,
    padding: "10px 16px",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
  cancelButton: {
    background: "#ef4444",
    color: "white",
    border: "none",
    borderRadius: 6,
    padding: "10px 16px",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
  progressContainer: {
    position: "relative",
    height: 24,
    background: "#1a1a1a",
    borderRadius: 6,
    overflow: "hidden",
  },
  progressBar: {
    position: "absolute",
    top: 0,
    left: 0,
    height: "100%",
    background: "#3b82f6",
    transition: "width 0.3s",
  },
  progressText: {
    position: "relative",
    zIndex: 1,
    fontSize: 12,
    lineHeight: "24px",
    paddingLeft: 8,
    color: "white",
  },
  logSection: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  logToggle: {
    background: "none",
    border: "none",
    color: "#888",
    fontSize: 12,
    cursor: "pointer",
    textAlign: "left",
    padding: "2px 0",
  },
  logContainer: {
    background: "#111",
    border: "1px solid #2a2a2a",
    borderRadius: 6,
    padding: 8,
    maxHeight: 150,
    overflowY: "auto",
    fontFamily: "monospace",
  },
  logLine: {
    fontSize: 11,
    color: "#888",
    lineHeight: 1.6,
    whiteSpace: "pre-wrap",
    wordBreak: "break-all",
  },
  error: {
    fontSize: 12,
    color: "#ef4444",
    padding: "6px 8px",
    background: "rgba(239,68,68,0.1)",
    borderRadius: 6,
  },
};
