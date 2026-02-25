import React, { createContext, useContext, useReducer, useCallback } from "react";
import type { CompositionData, Scene, Caption, ImageAsset } from "../src/types";
import { fetchComposition, saveComposition } from "./api";

export interface EditorState {
  composition: CompositionData | null;
  selectedSceneId: string | null;
  dirty: boolean;
  loading: boolean;
}

type Action =
  | { type: "SET_COMPOSITION"; data: CompositionData }
  | { type: "SET_LOADING"; loading: boolean }
  | { type: "SELECT_SCENE"; sceneId: string | null }
  | { type: "UPDATE_SCENE"; sceneId: string; updates: Partial<Scene> }
  | { type: "ADD_SCENE"; scene: Scene }
  | { type: "REMOVE_SCENE"; sceneId: string }
  | { type: "MOVE_SCENE"; sceneId: string; direction: "up" | "down" }
  | { type: "UPDATE_TITLE"; title: string }
  | { type: "UPDATE_CAPTION"; sceneId: string; captionIndex: number; updates: Partial<Caption> }
  | { type: "ADD_IMAGE_ASSET"; sceneId: string; asset: ImageAsset }
  | { type: "UPDATE_IMAGE_ASSET"; sceneId: string; assetId: string; updates: Partial<ImageAsset> }
  | { type: "REMOVE_IMAGE_ASSET"; sceneId: string; assetId: string }
  | { type: "MARK_CLEAN" };

function reducer(state: EditorState, action: Action): EditorState {
  switch (action.type) {
    case "SET_COMPOSITION":
      return { ...state, composition: action.data, dirty: false, loading: false };
    case "SET_LOADING":
      return { ...state, loading: action.loading };
    case "SELECT_SCENE":
      return { ...state, selectedSceneId: action.sceneId };
    case "UPDATE_TITLE":
      if (!state.composition) return state;
      return {
        ...state,
        composition: { ...state.composition, title: action.title },
        dirty: true,
      };
    case "UPDATE_SCENE": {
      if (!state.composition) return state;
      const scenes = state.composition.scenes.map((s) =>
        s.id === action.sceneId ? { ...s, ...action.updates } : s,
      );
      return {
        ...state,
        composition: { ...state.composition, scenes },
        dirty: true,
      };
    }
    case "ADD_SCENE": {
      if (!state.composition) return state;
      const scenes = [...state.composition.scenes, action.scene];
      return {
        ...state,
        composition: { ...state.composition, scenes },
        dirty: true,
      };
    }
    case "REMOVE_SCENE": {
      if (!state.composition) return state;
      const scenes = state.composition.scenes.filter((s) => s.id !== action.sceneId);
      return {
        ...state,
        composition: { ...state.composition, scenes },
        selectedSceneId:
          state.selectedSceneId === action.sceneId ? null : state.selectedSceneId,
        dirty: true,
      };
    }
    case "MOVE_SCENE": {
      if (!state.composition) return state;
      const scenes = [...state.composition.scenes];
      const idx = scenes.findIndex((s) => s.id === action.sceneId);
      if (idx === -1) return state;
      const newIdx = action.direction === "up" ? idx - 1 : idx + 1;
      if (newIdx < 0 || newIdx >= scenes.length) return state;
      [scenes[idx], scenes[newIdx]] = [scenes[newIdx], scenes[idx]];
      return {
        ...state,
        composition: { ...state.composition, scenes },
        dirty: true,
      };
    }
    case "UPDATE_CAPTION": {
      if (!state.composition) return state;
      const scenes = state.composition.scenes.map((s) => {
        if (s.id !== action.sceneId) return s;
        const captions = s.captions.map((c, i) =>
          i === action.captionIndex ? { ...c, ...action.updates } : c,
        );
        return { ...s, captions };
      });
      return {
        ...state,
        composition: { ...state.composition, scenes },
        dirty: true,
      };
    }
    case "ADD_IMAGE_ASSET": {
      if (!state.composition) return state;
      const scenes = state.composition.scenes.map((s) => {
        if (s.id !== action.sceneId) return s;
        const imageAssets = [...(s.imageAssets || []), action.asset];
        return { ...s, imageAssets };
      });
      return {
        ...state,
        composition: { ...state.composition, scenes },
        dirty: true,
      };
    }
    case "UPDATE_IMAGE_ASSET": {
      if (!state.composition) return state;
      const scenes = state.composition.scenes.map((s) => {
        if (s.id !== action.sceneId) return s;
        const imageAssets = (s.imageAssets || []).map((a) =>
          a.id === action.assetId ? { ...a, ...action.updates } : a,
        );
        return { ...s, imageAssets };
      });
      return {
        ...state,
        composition: { ...state.composition, scenes },
        dirty: true,
      };
    }
    case "REMOVE_IMAGE_ASSET": {
      if (!state.composition) return state;
      const scenes = state.composition.scenes.map((s) => {
        if (s.id !== action.sceneId) return s;
        const imageAssets = (s.imageAssets || []).filter((a) => a.id !== action.assetId);
        return { ...s, imageAssets };
      });
      return {
        ...state,
        composition: { ...state.composition, scenes },
        dirty: true,
      };
    }
    case "MARK_CLEAN":
      return { ...state, dirty: false };
    default:
      return state;
  }
}

const initialState: EditorState = {
  composition: null,
  selectedSceneId: null,
  dirty: false,
  loading: true,
};

interface StoreContextType {
  state: EditorState;
  dispatch: React.Dispatch<Action>;
  load: () => Promise<void>;
  save: () => Promise<void>;
}

export const StoreContext = createContext<StoreContextType>(null!);

export function useStore() {
  return useContext(StoreContext);
}

export function useStoreProvider() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const load = useCallback(async () => {
    dispatch({ type: "SET_LOADING", loading: true });
    const data = await fetchComposition();
    if (data) {
      dispatch({ type: "SET_COMPOSITION", data });
    } else {
      dispatch({ type: "SET_LOADING", loading: false });
    }
  }, []);

  const save = useCallback(async () => {
    if (state.composition) {
      await saveComposition(state.composition);
      dispatch({ type: "MARK_CLEAN" });
    }
  }, [state.composition]);

  return { state, dispatch, load, save };
}
