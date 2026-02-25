import React, { useEffect, useState } from "react";
import { StoreContext, useStoreProvider } from "./store";
import { VideoPreview } from "./components/VideoPreview";
import { AudioPanel } from "./components/AudioPanel";
import { SceneListPanel } from "./components/SceneListPanel";
import { SceneEditPanel } from "./components/SceneEditPanel";
import { MediaLibrary } from "./components/MediaLibrary";
import { RenderPanel } from "./components/RenderPanel";

type Tab = "audio" | "scenes" | "media" | "render";

export const App: React.FC = () => {
  const store = useStoreProvider();
  const [activeTab, setActiveTab] = useState<Tab>("scenes");

  useEffect(() => {
    store.load();
  }, []);

  const handleSave = async () => {
    await store.save();
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: "audio", label: "오디오" },
    { id: "scenes", label: "씬" },
    { id: "media", label: "미디어" },
    { id: "render", label: "렌더링" },
  ];

  return (
    <StoreContext.Provider value={store}>
      <div style={styles.root}>
        {/* Header */}
        <header style={styles.header}>
          <h1 style={styles.title}>Longform Video Editor</h1>
          <div style={styles.headerActions}>
            {store.state.dirty && (
              <span style={styles.dirtyBadge}>변경사항 있음</span>
            )}
            <button
              style={{
                ...styles.saveBtn,
                opacity: store.state.dirty ? 1 : 0.5,
              }}
              onClick={handleSave}
              disabled={!store.state.dirty}
            >
              저장
            </button>
            {store.state.composition && (
              <input
                style={styles.titleInput}
                value={store.state.composition.title}
                onChange={(e) =>
                  store.dispatch({ type: "UPDATE_TITLE", title: e.target.value })
                }
              />
            )}
          </div>
        </header>

        <div style={styles.body}>
          {/* Left sidebar */}
          <aside style={styles.sidebar}>
            {/* Tabs */}
            <nav style={styles.tabs}>
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  style={{
                    ...styles.tab,
                    background: activeTab === tab.id ? "#2a2a2a" : "transparent",
                    color: activeTab === tab.id ? "#3b82f6" : "#888",
                  }}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </nav>

            {/* Tab content */}
            <div style={styles.tabContent}>
              {activeTab === "audio" && <AudioPanel />}
              {activeTab === "scenes" && <SceneListPanel />}
              {activeTab === "media" && <MediaLibrary />}
              {activeTab === "render" && <RenderPanel />}
            </div>
          </aside>

          {/* Main content */}
          <main style={styles.main}>
            {/* Video preview */}
            <VideoPreview />

            {/* Scene editor (below preview) */}
            <div style={styles.editArea}>
              <SceneEditPanel />
            </div>
          </main>
        </div>
      </div>
    </StoreContext.Provider>
  );
};

const styles: Record<string, React.CSSProperties> = {
  root: {
    height: "100vh",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "8px 16px",
    borderBottom: "1px solid #222",
    background: "#111",
    flexShrink: 0,
  },
  title: {
    fontSize: 16,
    fontWeight: 700,
    color: "#ddd",
    margin: 0,
  },
  headerActions: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },
  dirtyBadge: {
    fontSize: 11,
    color: "#f59e0b",
    background: "rgba(245,158,11,0.15)",
    padding: "2px 8px",
    borderRadius: 4,
  },
  saveBtn: {
    background: "#3b82f6",
    color: "white",
    border: "none",
    borderRadius: 4,
    padding: "6px 14px",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  },
  titleInput: {
    background: "#1a1a1a",
    border: "1px solid #333",
    borderRadius: 4,
    padding: "4px 8px",
    color: "#ddd",
    fontSize: 13,
    width: 200,
  },
  body: {
    flex: 1,
    display: "flex",
    overflow: "hidden",
  },
  sidebar: {
    width: 300,
    flexShrink: 0,
    borderRight: "1px solid #222",
    display: "flex",
    flexDirection: "column",
    background: "#111",
  },
  tabs: {
    display: "flex",
    borderBottom: "1px solid #222",
    flexShrink: 0,
  },
  tab: {
    flex: 1,
    padding: "10px 0",
    border: "none",
    fontSize: 12,
    fontWeight: 500,
    cursor: "pointer",
    transition: "all 0.15s",
  },
  tabContent: {
    flex: 1,
    padding: 12,
    overflowY: "auto",
  },
  main: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    padding: 12,
    gap: 12,
  },
  editArea: {
    flex: 1,
    overflow: "auto",
    background: "#111",
    borderRadius: 8,
    padding: 12,
    border: "1px solid #222",
  },
};
