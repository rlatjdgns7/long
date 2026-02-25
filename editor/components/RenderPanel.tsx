import React, { useState, useRef, useCallback, useEffect } from "react";
import { renderVideo } from "../api";
import { useStore } from "../store";

type RenderStage = "idle" | "saving" | "bundling" | "selecting" | "rendering" | "render_done";

const RENDER_STEPS: { key: RenderStage; label: string }[] = [
  { key: "bundling", label: "번들링" },
  { key: "rendering", label: "렌더링" },
  { key: "render_done", label: "완료" },
];

export const RenderPanel: React.FC = () => {
  const { state, save } = useStore();
  const [stage, setStage] = useState<RenderStage>("idle");
  const [percent, setPercent] = useState(0);
  const [outputFile, setOutputFile] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [logsExpanded, setLogsExpanded] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  const isWorking = stage !== "idle" && stage !== "render_done";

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

  const handleRender = async () => {
    // Save composition first
    setStage("saving");
    setError(null);
    setOutputFile(null);
    setFileName(null);
    setFileSize(null);
    setPercent(0);
    setLogs([]);
    startTimer();
    addLog("컴포지션 저장 중...");

    if (state.dirty) {
      await save();
    }
    addLog("저장 완료, 렌더링 시작...");

    setStage("bundling");
    setPercent(0);

    const cancel = renderVideo((event, data) => {
      if (event === "progress") {
        const newStage = data.stage as RenderStage;
        if (newStage === "bundling" || newStage === "selecting" || newStage === "rendering" || newStage === "render_done") {
          setStage(newStage);
        }
        setPercent(data.percent ?? 0);
        if (data.log) addLog(data.log);
      } else if (event === "done") {
        setStage("render_done");
        setPercent(100);
        stopTimer();
        setOutputFile(data.outputFile);
        setFileName(data.fileName);
        setFileSize(data.fileSize);
        addLog(`렌더링 완료: ${data.fileName || "unknown"} (${data.fileSize || "?"})`);
      } else if (event === "error") {
        setStage("idle");
        setPercent(0);
        setError(data.message);
        stopTimer();
        addLog(`오류: ${data.message}`);
      }
    });
    cancelRef.current = cancel;
  };

  const handleCancel = () => {
    if (cancelRef.current) {
      cancelRef.current();
      cancelRef.current = null;
    }
    stopTimer();
    setStage("idle");
    setPercent(0);
    addLog("렌더링이 취소되었습니다.");
  };

  const getStepStatus = (stepKey: RenderStage) => {
    const stageOrder: RenderStage[] = ["bundling", "selecting", "rendering", "render_done"];
    const currentIdx = stageOrder.indexOf(stage);
    const stepIdx = stageOrder.indexOf(stepKey);
    if (stepIdx < currentIdx || stage === "render_done") return "completed";
    if (stepIdx === currentIdx) return "current";
    return "pending";
  };

  return (
    <div style={styles.panel}>
      <h3 style={styles.heading}>렌더링</h3>

      {/* Step Indicator */}
      {stage !== "idle" && (
        <div style={styles.stepContainer}>
          {RENDER_STEPS.map((step, idx) => {
            const status = getStepStatus(step.key);
            return (
              <React.Fragment key={step.key}>
                {idx > 0 && (
                  <div style={{
                    ...styles.stepLine,
                    backgroundColor: status === "completed" || (status === "current" && step.key === "render_done") ? "#22c55e" : status === "current" ? "#16a34a" : "#333",
                  }} />
                )}
                <div style={styles.stepItem}>
                  <div style={{
                    ...styles.stepCircle,
                    backgroundColor: status === "completed" ? "#22c55e" : status === "current" ? "#16a34a" : "#333",
                    color: status !== "pending" ? "white" : "#666",
                  }}>
                    {status === "completed" ? "\u2713" : (idx + 1)}
                  </div>
                  <span style={{
                    ...styles.stepLabel,
                    color: status !== "pending" ? "#ddd" : "#555",
                    fontWeight: status === "current" ? 600 : 400,
                  }}>
                    {step.label}
                  </span>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Timer */}
      {(isWorking || stage === "render_done") && (
        <div style={styles.timerRow}>
          <span style={styles.timerLabel}>경과시간</span>
          <span style={styles.timerValue}>{formatTime(elapsedTime)}</span>
        </div>
      )}

      {/* Progress bar with percentage overlay */}
      {isWorking && (
        <div style={styles.progressContainer}>
          <div style={{ ...styles.progressBar, width: `${percent}%` }} />
          <span style={styles.progressText}>
            {stage === "bundling" ? "번들링" :
             stage === "selecting" ? "Composition 선택" :
             stage === "rendering" ? "렌더링" :
             stage === "saving" ? "저장" : stage} {percent.toFixed(1)}%
          </span>
        </div>
      )}

      {/* Action Buttons */}
      <div style={styles.buttonRow}>
        <button
          style={{
            ...styles.button,
            opacity: !state.composition || isWorking ? 0.5 : 1,
            flex: 1,
          }}
          disabled={!state.composition || isWorking}
          onClick={handleRender}
        >
          {isWorking ? "렌더링 중..." : stage === "render_done" ? "다시 렌더링" : "렌더링 시작"}
        </button>
        {isWorking && (
          <button style={styles.cancelButton} onClick={handleCancel}>
            취소
          </button>
        )}
      </div>

      {/* Completion Info */}
      {stage === "render_done" && outputFile && (
        <div style={styles.successCard}>
          <div style={styles.successTitle}>렌더링 완료!</div>
          <div style={styles.fileInfo}>
            <div style={styles.fileRow}>
              <span style={styles.fileLabel}>파일명</span>
              <span style={styles.fileValue}>{fileName || outputFile}</span>
            </div>
            {fileSize && (
              <div style={styles.fileRow}>
                <span style={styles.fileLabel}>크기</span>
                <span style={styles.fileValue}>{fileSize}</span>
              </div>
            )}
            <div style={styles.fileRow}>
              <span style={styles.fileLabel}>소요시간</span>
              <span style={styles.fileValue}>{formatTime(elapsedTime)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Logs */}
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

      {error && (
        <div style={styles.error}>
          {error.slice(0, 300)}
        </div>
      )}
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
    minWidth: 60,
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
    fontSize: 11,
    textAlign: "center",
    whiteSpace: "nowrap",
  },
  stepLine: {
    flex: 1,
    height: 2,
    minWidth: 16,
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
  timerValue: { fontSize: 14, fontWeight: 600, color: "#16a34a", fontVariantNumeric: "tabular-nums" },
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
    background: "#16a34a",
    transition: "width 0.3s",
  },
  progressText: {
    position: "relative",
    zIndex: 1,
    fontSize: 12,
    lineHeight: "24px",
    paddingLeft: 8,
    color: "white",
    fontWeight: 500,
  },
  buttonRow: {
    display: "flex",
    gap: 8,
  },
  button: {
    background: "#16a34a",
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
  successCard: {
    background: "rgba(34,197,94,0.1)",
    border: "1px solid rgba(34,197,94,0.3)",
    borderRadius: 8,
    padding: 12,
  },
  successTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: "#22c55e",
    marginBottom: 8,
  },
  fileInfo: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  fileRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  fileLabel: { fontSize: 12, color: "#888" },
  fileValue: { fontSize: 12, color: "#ddd", fontWeight: 500 },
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
    padding: "8px 10px",
    background: "rgba(239,68,68,0.1)",
    borderRadius: 6,
    whiteSpace: "pre-wrap",
    wordBreak: "break-all",
  },
};
