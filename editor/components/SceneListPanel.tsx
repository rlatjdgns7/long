import React from "react";
import { useStore } from "../store";
import type { Scene } from "../../src/types";

export const SceneListPanel: React.FC = () => {
  const { state, dispatch } = useStore();
  const { composition, selectedSceneId } = state;

  if (!composition) return null;

  const handleSelect = (scene: Scene) => {
    dispatch({ type: "SELECT_SCENE", sceneId: scene.id });
    // Seek player to scene start frame
    window.dispatchEvent(
      new CustomEvent("editor:seek", { detail: { frame: scene.startFrame } }),
    );
  };

  const handleAdd = () => {
    const lastScene = composition.scenes[composition.scenes.length - 1];
    const startFrame = lastScene ? lastScene.endFrame : 0;
    const newScene: Scene = {
      id: `scene-${String(composition.scenes.length + 1).padStart(3, "0")}`,
      startFrame,
      endFrame: startFrame + 300, // 10 seconds at 30fps
      mediaFile: "",
      mediaType: "image",
      captions: [],
      imageAssets: [],
    };
    dispatch({ type: "ADD_SCENE", scene: newScene });
  };

  const handleRemove = (sceneId: string) => {
    if (confirm("이 씬을 삭제하시겠습니까?")) {
      dispatch({ type: "REMOVE_SCENE", sceneId });
    }
  };

  const handleMove = (sceneId: string, direction: "up" | "down") => {
    dispatch({ type: "MOVE_SCENE", sceneId, direction });
  };

  const fps = composition.fps || 30;

  return (
    <div style={styles.panel}>
      <div style={styles.header}>
        <h3 style={styles.heading}>씬 목록 ({composition.scenes.length})</h3>
        <button style={styles.addBtn} onClick={handleAdd}>+ 추가</button>
      </div>

      <div style={styles.list}>
        {composition.scenes.map((scene, idx) => {
          const isSelected = scene.id === selectedSceneId;
          const duration = ((scene.endFrame - scene.startFrame) / fps).toFixed(1);
          return (
            <div
              key={scene.id}
              style={{
                ...styles.item,
                background: isSelected ? "#1e3a5f" : "#1a1a1a",
                borderColor: isSelected ? "#3b82f6" : "#333",
              }}
              onClick={() => handleSelect(scene)}
            >
              <div style={styles.itemHeader}>
                <span style={styles.sceneLabel}>#{idx + 1} {scene.id}</span>
                <span style={styles.duration}>{duration}s</span>
              </div>
              <div style={styles.itemInfo}>
                <span style={{ fontSize: 11, color: "#888" }}>
                  {scene.captions.length} 캡션 | {scene.mediaFile || "미디어 없음"}
                </span>
              </div>
              <div style={styles.itemActions}>
                <button
                  style={styles.smallBtn}
                  onClick={(e) => { e.stopPropagation(); handleMove(scene.id, "up"); }}
                  disabled={idx === 0}
                >
                  ↑
                </button>
                <button
                  style={styles.smallBtn}
                  onClick={(e) => { e.stopPropagation(); handleMove(scene.id, "down"); }}
                  disabled={idx === composition.scenes.length - 1}
                >
                  ↓
                </button>
                <button
                  style={{ ...styles.smallBtn, color: "#ef4444" }}
                  onClick={(e) => { e.stopPropagation(); handleRemove(scene.id); }}
                >
                  ×
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  panel: { display: "flex", flexDirection: "column", gap: 8 },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  heading: { fontSize: 14, fontWeight: 600, color: "#ccc", margin: 0 },
  addBtn: {
    background: "#2a2a2a",
    color: "#3b82f6",
    border: "1px solid #333",
    borderRadius: 4,
    padding: "4px 10px",
    fontSize: 12,
    cursor: "pointer",
  },
  list: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    maxHeight: 400,
    overflowY: "auto",
  },
  item: {
    border: "1px solid #333",
    borderRadius: 6,
    padding: "8px 10px",
    cursor: "pointer",
    transition: "all 0.15s",
  },
  itemHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sceneLabel: { fontSize: 13, fontWeight: 500, color: "#ddd" },
  duration: { fontSize: 11, color: "#888" },
  itemInfo: { marginTop: 4 },
  itemActions: {
    display: "flex",
    gap: 4,
    marginTop: 6,
  },
  smallBtn: {
    background: "#2a2a2a",
    border: "1px solid #333",
    borderRadius: 4,
    color: "#aaa",
    padding: "2px 8px",
    fontSize: 12,
    cursor: "pointer",
  },
};
