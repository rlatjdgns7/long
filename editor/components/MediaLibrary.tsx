import React, { useState, useEffect, useRef } from "react";
import { fetchMediaList, uploadMedia, deleteMedia } from "../api";

export const MediaLibrary: React.FC = () => {
  const [files, setFiles] = useState<{ name: string; path: string; type: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadFiles = async () => {
    const list = await fetchMediaList();
    setFiles(list);
  };

  useEffect(() => {
    loadFiles();
  }, []);

  const handleUpload = async (fileList: FileList) => {
    setLoading(true);
    for (const file of Array.from(fileList)) {
      await uploadMedia(file);
    }
    await loadFiles();
    setLoading(false);
  };

  const handleDelete = async (name: string) => {
    if (!confirm(`"${name}" 파일을 삭제하시겠습니까?`)) return;
    await deleteMedia(name);
    await loadFiles();
  };

  return (
    <div style={styles.panel}>
      <div style={styles.header}>
        <h3 style={styles.heading}>미디어 라이브러리 ({files.length})</h3>
        <button
          style={styles.uploadBtn}
          onClick={() => fileInputRef.current?.click()}
          disabled={loading}
        >
          {loading ? "업로드 중..." : "+ 업로드"}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          style={{ display: "none" }}
          onChange={(e) => {
            if (e.target.files) handleUpload(e.target.files);
          }}
        />
      </div>

      <div style={styles.grid}>
        {files.map((file) => (
          <div key={file.path} style={styles.gridItem}>
            {file.type === "image" ? (
              <img src={`/${file.path}`} style={styles.thumb} alt={file.name} />
            ) : (
              <div style={styles.videoThumb}>
                <span>🎬</span>
              </div>
            )}
            <div style={styles.fileName}>{file.name}</div>
            <button
              style={styles.deleteBtn}
              onClick={() => handleDelete(file.name)}
            >
              삭제
            </button>
          </div>
        ))}
        {files.length === 0 && (
          <div style={{ color: "#666", fontSize: 13, padding: 12 }}>
            미디어 파일이 없습니다.
          </div>
        )}
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  panel: { display: "flex", flexDirection: "column", gap: 10 },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  heading: { fontSize: 14, fontWeight: 600, color: "#ccc", margin: 0 },
  uploadBtn: {
    background: "#2a2a2a",
    color: "#3b82f6",
    border: "1px solid #333",
    borderRadius: 4,
    padding: "4px 10px",
    fontSize: 12,
    cursor: "pointer",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))",
    gap: 8,
  },
  gridItem: {
    background: "#1a1a1a",
    border: "1px solid #2a2a2a",
    borderRadius: 6,
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
  },
  thumb: {
    width: "100%",
    height: 80,
    objectFit: "cover",
  },
  videoThumb: {
    width: "100%",
    height: 80,
    background: "#111",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 24,
  },
  fileName: {
    fontSize: 11,
    color: "#aaa",
    padding: "4px 6px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  deleteBtn: {
    background: "none",
    border: "none",
    color: "#ef4444",
    fontSize: 11,
    padding: "4px 6px",
    cursor: "pointer",
    textAlign: "left",
  },
};
