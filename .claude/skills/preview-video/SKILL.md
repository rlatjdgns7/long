---
name: preview-video
description: Remotion Studio에서 영상을 미리봅니다
user-invocable: true
---

# /preview-video 스킬

Remotion Studio를 실행하여 브라우저에서 영상을 실시간 미리봅니다.

## 실행 단계

1. `temp/composition-data.json`이 존재하는지 확인합니다.
2. 아래 명령어를 실행합니다:

```bash
npx remotion studio --props=temp/composition-data.json
```

3. 브라우저에서 열리는 URL을 사용자에게 안내합니다 (기본: http://localhost:3000).
4. Studio는 백그라운드에서 실행되며, 사용자가 중단할 때까지 유지됩니다.

## 참고

- composition-data.json이 없으면 먼저 `/make-video` 또는 `npx tsx scripts/build-composition.ts`를 실행하라고 안내합니다.
- Studio에서 실시간으로 컴포넌트를 수정하고 미리볼 수 있습니다.
