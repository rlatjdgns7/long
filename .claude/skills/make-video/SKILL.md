---
name: make-video
description: MP3 파일로부터 롱폼 유튜브 영상을 자동 생성합니다
user-invocable: true
argument-hint: [mp3파일경로] [영상제목]
---

# /make-video 스킬

MP3 오디오 파일을 입력받아 Whisper 음성 변환 → Composition 빌드 → Remotion 렌더링까지 전체 파이프라인을 자동 실행합니다.

## 실행 단계

1. 인자에서 MP3 파일 경로(`$1`)와 영상 제목(`$2`)을 파싱합니다.
2. MP3 파일이 존재하는지 확인합니다.
3. `public/media/` 폴더에 배경 이미지/영상이 있는지 확인하고, 없으면 사용자에게 알립니다.
4. 아래 명령어들을 순서대로 실행합니다:

```bash
npx tsx scripts/transcribe.ts "$1"
```

```bash
npx tsx scripts/build-composition.ts --title "$2" --audio "$1"
```

```bash
npx tsx scripts/render.ts
```

5. 각 단계의 성공/실패를 확인하고 결과를 사용자에게 보고합니다.
6. 최종 영상 파일의 경로를 출력합니다 (`output/` 폴더).

## 참고

- `public/media/` 폴더에 이미지/영상이 없어도 그라데이션 배경으로 영상 생성이 가능합니다.
- 영상 제목이 생략되면 "Untitled Video"로 설정됩니다.
- 이전 단계의 결과물(`temp/transcription.json`, `temp/composition-data.json`)은 재사용 가능합니다.
