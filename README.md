# 수능 대비 AI 오답노트 (서버 연결형 PWA)

이 프로젝트는 **카메라 촬영 + 갤러리 불러오기**를 지원하고, 업로드한 이미지를 서버에서 OpenAI Responses API로 분석해 아래 항목을 자동 입력합니다.

- 과목
- 단원
- 시험/태그
- 문제 요약
- 풀이 요약
- 틀린 핵심
- 오답 유형
- 세부 패턴
- 복습 포인트

## 실행 방법

1. Node.js 18+ 설치
2. 이 프로젝트 폴더에서 아래 실행

```bash
npm install
cp .env.example .env
# .env 파일에 OPENAI_API_KEY 입력
npm start
```

3. 브라우저에서 http://localhost:3000 접속
4. 모바일에서 같은 네트워크라면 `http://내PC_IP:3000` 으로 접속
5. 브라우저 메뉴에서 홈 화면에 추가하면 PWA처럼 설치 가능

## 환경변수

`.env` 파일 예시

```env
OPENAI_API_KEY=your_api_key_here
OPENAI_MODEL=gpt-4o-mini
PORT=3000
```

## 주의

- OpenAI API 키는 **브라우저 코드에 넣지 말고 서버의 .env 에만 넣어야 합니다.**
- 이 프로젝트는 ChatGPT 로그인 계정을 직접 재사용하지 않습니다.
- 이미지 분석 결과는 모델 출력이므로 사용자가 검토 후 수정하는 흐름을 권장합니다.
