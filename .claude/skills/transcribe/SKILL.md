---
name: transcribe
description: MP3를 Whisper로 텍스트 변환만 수행합니다
user-invocable: true
argument-hint: [mp3파일경로]
---

# /transcribe 스킬

MP3 파일을 OpenAI Whisper API로 음성→텍스트 변환만 독립적으로 수행합니다.

## 실행 단계

1. 인자에서 MP3 파일 경로(`$1`)를 파싱합니다.
2. 파일 존재 여부를 확인합니다.
3. 아래 명령어를 실행합니다:

```bash
npx tsx scripts/transcribe.ts "$1"
```

4. 결과를 사용자에게 보고합니다:
   - `temp/transcription.json` (구조화된 JSON)
   - `temp/transcription.txt` (사람이 읽을 수 있는 텍스트)
5. 주요 통계를 출력합니다 (세그먼트 수, 총 길이, 감지된 언어).
