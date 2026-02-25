import React, { useCallback, useMemo, useRef, Component } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { LongformVideo } from "../../src/components/LongformVideo";
import { useStore } from "../store";

// Error Boundary — Player 내부 에러가 전체 에디터를 죽이지 않도록
interface ErrorBoundaryState {
  hasError: boolean;
  error: string;
}

class PlayerErrorBoundary extends Component<
  { children: React.ReactNode; onRetry: () => void },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, error: "" };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={styles.errorContainer}>
          <p style={{ fontSize: 15, fontWeight: 600 }}>미리보기 렌더링 오류</p>
          <p style={{ fontSize: 12, color: "#888", maxWidth: 400, textAlign: "center" }}>
            {this.state.error}
          </p>
          <button
            style={styles.retryBtn}
            onClick={() => {
              this.setState({ hasError: false, error: "" });
              this.props.onRetry();
            }}
          >
            다시 시도
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const VideoPreview: React.FC = () => {
  const { state } = useStore();
  const playerRef = useRef<PlayerRef>(null);
  const { composition } = state;
  const [key, setKey] = React.useState(0);

  const inputProps = useMemo(() => {
    if (!composition) return null;
    return {
      title: composition.title,
      audioFile: composition.audioFile,
      fps: composition.fps,
      totalDurationInFrames: composition.totalDurationInFrames,
      scenes: composition.scenes,
    };
  }, [composition]);

  const handleRetry = useCallback(() => {
    setKey((k) => k + 1);
  }, []);

  // editor:seek 이벤트로 외부에서 프레임 이동
  React.useEffect(() => {
    const handleSeek = (e: Event) => {
      const frame = (e as CustomEvent).detail?.frame;
      if (typeof frame === "number" && playerRef.current) {
        playerRef.current.seekTo(frame);
      }
    };
    window.addEventListener("editor:seek", handleSeek);
    return () => window.removeEventListener("editor:seek", handleSeek);
  }, []);

  if (!composition || !inputProps) {
    return (
      <div style={styles.empty}>
        <p>컴포지션 데이터가 없습니다.</p>
        <p style={{ fontSize: 13, color: "#666" }}>
          오디오를 업로드하고 음성인식을 실행하세요.
        </p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <PlayerErrorBoundary onRetry={handleRetry}>
        <Player
          key={key}
          ref={playerRef}
          component={LongformVideo}
          inputProps={inputProps}
          durationInFrames={Math.max(1, composition.totalDurationInFrames)}
          compositionWidth={1920}
          compositionHeight={1080}
          fps={composition.fps || 30}
          style={{ width: "100%", aspectRatio: "16/9" }}
          controls
          autoPlay={false}
          errorFallback={({ error }) => (
            <div style={styles.errorContainer}>
              <p style={{ fontSize: 15, fontWeight: 600 }}>미리보기 오류</p>
              <p style={{ fontSize: 12, color: "#888" }}>{error.message}</p>
            </div>
          )}
        />
      </PlayerErrorBoundary>
    </div>
  );
};

export function usePlayerSeek() {
  return useCallback((frame: number) => {
    window.dispatchEvent(new CustomEvent("editor:seek", { detail: { frame } }));
  }, []);
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    width: "100%",
    background: "#000",
    borderRadius: 8,
    overflow: "hidden",
  },
  empty: {
    width: "100%",
    aspectRatio: "16/9",
    background: "#1a1a1a",
    borderRadius: 8,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    color: "#888",
    fontSize: 15,
    gap: 8,
  },
  errorContainer: {
    width: "100%",
    aspectRatio: "16/9",
    background: "#1a1a1a",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    color: "#ef4444",
    gap: 8,
    padding: 20,
  },
  retryBtn: {
    marginTop: 8,
    background: "#3b82f6",
    color: "white",
    border: "none",
    borderRadius: 6,
    padding: "8px 20px",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
};
