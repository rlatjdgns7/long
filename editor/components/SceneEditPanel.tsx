import React, { useState, useEffect, useRef } from "react";
import { useStore } from "../store";
import { fetchMediaList, uploadMedia, fetchSfxList, uploadSfx } from "../api";
import type { Scene, TransitionType, ImageAsset } from "../../src/types";

const TRANSITION_OPTIONS: { value: TransitionType; label: string }[] = [
  { value: "fade", label: "페이드 (기본)" },
  { value: "slide-left", label: "슬라이드 왼쪽" },
  { value: "slide-right", label: "슬라이드 오른쪽" },
  { value: "zoom", label: "줌" },
  { value: "blur", label: "블러" },
  { value: "none", label: "없음" },
];

const ANIMATION_OPTIONS: { value: ImageAsset["animation"]; label: string }[] = [
  { value: "fade", label: "페이드" },
  { value: "slide-up", label: "슬라이드 업" },
  { value: "scale", label: "스케일" },
  { value: "none", label: "없음" },
];

export const SceneEditPanel: React.FC = () => {
  const { state, dispatch } = useStore();
  const { composition, selectedSceneId } = state;
  const [mediaFiles, setMediaFiles] = useState<{ name: string; path: string; type: string }[]>([]);
  const [sfxFiles, setSfxFiles] = useState<{ name: string; path: string }[]>([]);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [assetDragging, setAssetDragging] = useState(false);
  const sfxUploadRef = useRef<HTMLInputElement>(null);
  const assetUploadRef = useRef<HTMLInputElement>(null);
  const previewAudioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    fetchMediaList().then(setMediaFiles);
    fetchSfxList().then(setSfxFiles);
  }, []);

  if (!composition || !selectedSceneId) {
    return (
      <div style={styles.empty}>
        <span style={{ color: "#666", fontSize: 13 }}>
          씬을 선택하면 여기서 편집할 수 있습니다.
        </span>
      </div>
    );
  }

  const scene = composition.scenes.find((s) => s.id === selectedSceneId);
  if (!scene) return null;

  const fps = composition.fps || 30;
  const sceneDuration = scene.endFrame - scene.startFrame;

  const updateScene = (updates: Partial<Scene>) => {
    dispatch({ type: "UPDATE_SCENE", sceneId: selectedSceneId, updates });
  };

  const handleSfxUpload = async (file: File) => {
    const result = await uploadSfx(file);
    const files = await fetchSfxList();
    setSfxFiles(files);
    updateScene({ transitionSfx: result.path });
  };

  const handlePreviewSfx = (sfxPath: string) => {
    if (previewAudioRef.current) {
      previewAudioRef.current.src = `/${sfxPath}`;
      previewAudioRef.current.play();
    }
  };

  const addImageAsset = (mediaPath: string) => {
    const asset: ImageAsset = {
      id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      file: mediaPath,
      startFrame: 0,
      endFrame: sceneDuration,
      x: 50,
      y: 50,
      width: 30,
      height: 30,
      animation: "fade",
    };
    dispatch({ type: "ADD_IMAGE_ASSET", sceneId: selectedSceneId, asset });
    setShowMediaPicker(false);
  };

  const handleAssetUpload = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const result = await uploadMedia(file);
    const files = await fetchMediaList();
    setMediaFiles(files);
    addImageAsset(result.path);
  };

  const handleAssetDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setAssetDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleAssetUpload(file);
  };

  const updateImageAsset = (assetId: string, updates: Partial<ImageAsset>) => {
    dispatch({ type: "UPDATE_IMAGE_ASSET", sceneId: selectedSceneId, assetId, updates });
  };

  const removeImageAsset = (assetId: string) => {
    dispatch({ type: "REMOVE_IMAGE_ASSET", sceneId: selectedSceneId, assetId });
  };

  const imageMediaFiles = mediaFiles.filter((f) => f.type === "image");

  return (
    <div style={styles.panel}>
      <h3 style={styles.heading}>씬 편집: {scene.id}</h3>

      {/* Timing */}
      <div style={styles.row}>
        <label style={styles.label}>시작 프레임</label>
        <input
          style={styles.input}
          type="number"
          value={scene.startFrame}
          onChange={(e) => updateScene({ startFrame: parseInt(e.target.value) || 0 })}
        />
        <label style={styles.label}>끝 프레임</label>
        <input
          style={styles.input}
          type="number"
          value={scene.endFrame}
          onChange={(e) => updateScene({ endFrame: parseInt(e.target.value) || 0 })}
        />
        <span style={{ fontSize: 11, color: "#888" }}>
          ({(sceneDuration / fps).toFixed(1)}초)
        </span>
      </div>

      {/* Media */}
      <div style={styles.section}>
        <label style={styles.label}>미디어 파일</label>
        <select
          style={styles.select}
          value={scene.mediaFile}
          onChange={(e) => {
            const selected = mediaFiles.find((f) => f.path === e.target.value);
            updateScene({
              mediaFile: e.target.value,
              mediaType: (selected?.type as "image" | "video") || "image",
            });
          }}
        >
          <option value="">없음</option>
          {mediaFiles.map((f) => (
            <option key={f.path} value={f.path}>{f.name} ({f.type})</option>
          ))}
        </select>
        {scene.mediaFile && (
          <div style={styles.mediaPreview}>
            <img
              src={`/${scene.mediaFile}`}
              style={{ maxWidth: "100%", maxHeight: 120, borderRadius: 4 }}
              alt=""
            />
          </div>
        )}
      </div>

      {/* Transition Type */}
      <div style={styles.section}>
        <h4 style={styles.subHeading}>트랜지션</h4>
        <select
          style={styles.select}
          value={scene.transition || "fade"}
          onChange={(e) => updateScene({ transition: e.target.value as TransitionType })}
        >
          {TRANSITION_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* Transition SFX */}
      <div style={styles.section}>
        <h4 style={styles.subHeading}>효과음 (SFX)</h4>
        <audio ref={previewAudioRef} style={{ display: "none" }} />
        <div style={styles.sfxRow}>
          <select
            style={{ ...styles.select, flex: 1 }}
            value={scene.transitionSfx || ""}
            onChange={(e) => updateScene({ transitionSfx: e.target.value || undefined })}
          >
            <option value="">없음</option>
            {sfxFiles.map((f) => (
              <option key={f.path} value={f.path}>{f.name}</option>
            ))}
          </select>
          {scene.transitionSfx && (
            <button
              style={styles.smallButton}
              onClick={() => handlePreviewSfx(scene.transitionSfx!)}
              title="미리듣기"
            >
              &#9654;
            </button>
          )}
          <button
            style={styles.smallButton}
            onClick={() => sfxUploadRef.current?.click()}
            title="업로드"
          >
            +
          </button>
          <input
            ref={sfxUploadRef}
            type="file"
            accept=".mp3,.wav,.ogg,.m4a"
            style={{ display: "none" }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleSfxUpload(file);
            }}
          />
        </div>
      </div>

      {/* Captions */}
      <div style={styles.section}>
        <h4 style={styles.subHeading}>캡션 ({scene.captions.length})</h4>
        <div style={styles.captionList}>
          {scene.captions.map((caption, idx) => (
            <div key={idx} style={styles.captionItem}>
              <textarea
                style={styles.textarea}
                value={caption.text}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_CAPTION",
                    sceneId: selectedSceneId,
                    captionIndex: idx,
                    updates: { text: e.target.value },
                  })
                }
                rows={2}
              />
              <div style={styles.captionTiming}>
                <span style={{ fontSize: 11, color: "#888" }}>
                  프레임 {caption.startFrame}–{caption.endFrame}
                  ({((caption.endFrame - caption.startFrame) / fps).toFixed(1)}초)
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Image Assets */}
      <div style={styles.section}>
        <div style={styles.sectionHeader}>
          <h4 style={styles.subHeading}>이미지 에셋 ({scene.imageAssets?.length || 0})</h4>
          <button
            style={styles.addButton}
            onClick={() => setShowMediaPicker(!showMediaPicker)}
          >
            {showMediaPicker ? "닫기" : "+ 미디어 추가"}
          </button>
        </div>

        {/* Media Picker: drop zone + existing media grid */}
        {showMediaPicker && (
          <div style={styles.mediaPicker}>
            {/* Upload drop zone */}
            <div
              style={{
                ...styles.assetDropZone,
                borderColor: assetDragging ? "#3b82f6" : "#444",
                background: assetDragging ? "rgba(59,130,246,0.1)" : "#111",
              }}
              onDragOver={(e) => { e.preventDefault(); setAssetDragging(true); }}
              onDragLeave={() => setAssetDragging(false)}
              onDrop={handleAssetDrop}
              onClick={() => assetUploadRef.current?.click()}
            >
              <span style={{ fontSize: 20, lineHeight: 1 }}>+</span>
              <span>이미지 업로드</span>
              <span style={{ fontSize: 11, color: "#555" }}>드래그 또는 클릭</span>
              <input
                ref={assetUploadRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleAssetUpload(file);
                }}
              />
            </div>

            {/* Existing media grid */}
            {imageMediaFiles.length > 0 && (
              <div style={styles.mediaGrid}>
                {imageMediaFiles.map((f) => (
                  <div
                    key={f.path}
                    style={styles.mediaGridItem}
                    onClick={() => addImageAsset(f.path)}
                    title={f.name}
                  >
                    <img
                      src={`/${f.path}`}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      alt={f.name}
                    />
                    <div style={styles.mediaGridLabel}>{f.name}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Asset List */}
        {scene.imageAssets?.map((asset) => (
          <div key={asset.id} style={styles.assetCard}>
            {/* Thumbnail + File info */}
            <div style={styles.assetHeader}>
              <div style={styles.assetThumb}>
                <img
                  src={`/${asset.file}`}
                  style={{ width: 48, height: 48, objectFit: "cover", borderRadius: 4 }}
                  alt=""
                />
              </div>
              <span style={{ fontSize: 12, color: "#aaa", flex: 1 }}>{asset.file}</span>
              <button
                style={styles.deleteButton}
                onClick={() => removeImageAsset(asset.id)}
                title="삭제"
              >
                X
              </button>
            </div>

            {/* Position */}
            <div style={styles.assetRow}>
              <label style={styles.assetLabel}>X</label>
              <input
                type="range"
                min={0} max={100} value={asset.x}
                onChange={(e) => updateImageAsset(asset.id, { x: parseInt(e.target.value) })}
                style={styles.slider}
              />
              <span style={styles.assetValue}>{asset.x}%</span>
              <label style={styles.assetLabel}>Y</label>
              <input
                type="range"
                min={0} max={100} value={asset.y}
                onChange={(e) => updateImageAsset(asset.id, { y: parseInt(e.target.value) })}
                style={styles.slider}
              />
              <span style={styles.assetValue}>{asset.y}%</span>
            </div>

            {/* Size */}
            <div style={styles.assetRow}>
              <label style={styles.assetLabel}>W</label>
              <input
                type="range"
                min={1} max={100} value={asset.width}
                onChange={(e) => updateImageAsset(asset.id, { width: parseInt(e.target.value) })}
                style={styles.slider}
              />
              <span style={styles.assetValue}>{asset.width}%</span>
              <label style={styles.assetLabel}>H</label>
              <input
                type="range"
                min={1} max={100} value={asset.height}
                onChange={(e) => updateImageAsset(asset.id, { height: parseInt(e.target.value) })}
                style={styles.slider}
              />
              <span style={styles.assetValue}>{asset.height}%</span>
            </div>

            {/* Timing */}
            <div style={styles.assetRow}>
              <label style={styles.assetLabel}>시작</label>
              <input
                type="number"
                style={styles.numInput}
                value={asset.startFrame}
                onChange={(e) => updateImageAsset(asset.id, { startFrame: parseInt(e.target.value) || 0 })}
              />
              <label style={styles.assetLabel}>끝</label>
              <input
                type="number"
                style={styles.numInput}
                value={asset.endFrame}
                onChange={(e) => updateImageAsset(asset.id, { endFrame: parseInt(e.target.value) || 0 })}
              />
            </div>

            {/* Animation */}
            <div style={styles.assetRow}>
              <label style={styles.assetLabel}>애니메이션</label>
              <select
                style={{ ...styles.select, flex: 1 }}
                value={asset.animation}
                onChange={(e) => updateImageAsset(asset.id, { animation: e.target.value as ImageAsset["animation"] })}
              >
                {ANIMATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          </div>
        ))}

        {(!scene.imageAssets || scene.imageAssets.length === 0) && (
          <span style={{ fontSize: 12, color: "#555" }}>이미지 에셋 없음</span>
        )}
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  panel: { display: "flex", flexDirection: "column", gap: 12 },
  empty: {
    padding: 20,
    textAlign: "center",
  },
  heading: { fontSize: 14, fontWeight: 600, color: "#ccc", margin: 0 },
  subHeading: { fontSize: 13, fontWeight: 500, color: "#aaa", margin: 0 },
  row: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  section: { display: "flex", flexDirection: "column", gap: 6 },
  label: { fontSize: 12, color: "#888" },
  input: {
    background: "#1a1a1a",
    border: "1px solid #333",
    borderRadius: 4,
    padding: "4px 8px",
    color: "#ddd",
    fontSize: 13,
    width: 80,
  },
  select: {
    background: "#1a1a1a",
    border: "1px solid #333",
    borderRadius: 6,
    padding: "6px 8px",
    color: "#ddd",
    fontSize: 13,
  },
  mediaPreview: {
    marginTop: 4,
    padding: 4,
    background: "#111",
    borderRadius: 4,
    display: "inline-block",
  },
  sfxRow: {
    display: "flex",
    gap: 4,
    alignItems: "center",
  },
  smallButton: {
    background: "#333",
    color: "#ddd",
    border: "1px solid #444",
    borderRadius: 4,
    width: 28,
    height: 28,
    fontSize: 13,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  captionList: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    maxHeight: 300,
    overflowY: "auto",
  },
  captionItem: {
    background: "#1a1a1a",
    border: "1px solid #2a2a2a",
    borderRadius: 6,
    padding: 8,
  },
  textarea: {
    width: "100%",
    background: "#111",
    border: "1px solid #333",
    borderRadius: 4,
    color: "#ddd",
    fontSize: 13,
    padding: "6px 8px",
    resize: "vertical",
    fontFamily: "inherit",
  },
  captionTiming: { marginTop: 4 },
  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  addButton: {
    background: "#3b82f6",
    color: "white",
    border: "none",
    borderRadius: 4,
    padding: "4px 10px",
    fontSize: 12,
    fontWeight: 500,
    cursor: "pointer",
  },
  mediaPicker: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    padding: 8,
    background: "#111",
    border: "1px solid #2a2a2a",
    borderRadius: 6,
  },
  assetDropZone: {
    border: "2px dashed #444",
    borderRadius: 6,
    padding: "16px 12px",
    textAlign: "center",
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 4,
    fontSize: 12,
    color: "#888",
    transition: "all 0.2s",
  },
  mediaGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(64px, 1fr))",
    gap: 6,
    maxHeight: 180,
    overflowY: "auto",
  },
  mediaGridItem: {
    position: "relative",
    width: "100%",
    aspectRatio: "1",
    borderRadius: 4,
    overflow: "hidden",
    cursor: "pointer",
    border: "2px solid transparent",
    transition: "border-color 0.15s",
    background: "#222",
  },
  mediaGridLabel: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    fontSize: 9,
    color: "white",
    background: "rgba(0,0,0,0.7)",
    padding: "2px 4px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  assetCard: {
    background: "#1a1a1a",
    border: "1px solid #2a2a2a",
    borderRadius: 6,
    padding: 8,
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  assetHeader: {
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  assetThumb: {
    width: 48,
    height: 48,
    borderRadius: 4,
    overflow: "hidden",
    flexShrink: 0,
    background: "#111",
  },
  assetRow: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    flexWrap: "wrap",
  },
  assetLabel: {
    fontSize: 11,
    color: "#888",
    width: 20,
    textAlign: "right",
  },
  assetValue: {
    fontSize: 11,
    color: "#aaa",
    width: 32,
    textAlign: "right",
  },
  slider: {
    flex: 1,
    minWidth: 40,
    accentColor: "#3b82f6",
  },
  numInput: {
    background: "#111",
    border: "1px solid #333",
    borderRadius: 4,
    padding: "2px 6px",
    color: "#ddd",
    fontSize: 12,
    width: 60,
  },
  deleteButton: {
    background: "#ef4444",
    color: "white",
    border: "none",
    borderRadius: 4,
    width: 24,
    height: 24,
    fontSize: 11,
    fontWeight: 600,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
};
