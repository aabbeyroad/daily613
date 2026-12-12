# daily613 (루틴 트래커)

React 19 + Vite 7 + TypeScript + Tailwind 4 + Zustand + Firebase(Firestore). 한국어 UI.

## 명령
- `npm run dev` — 로컬 개발 서버
- `npm run build` — `tsc -b && vite build` (배포 전 반드시 통과)
- `npm run lint`

## 배포
- Vercel 프로젝트: `daily613_routine` (abrds-projects), 프로덕션 https://daily613routine.vercel.app
- GitHub `aabbeyroad/daily613`와 연결됨: `main`에 push하면 프로덕션 자동 배포, 다른 브랜치는 프리뷰.
- 수동 배포: `vercel` (프리뷰), `vercel --prod` (프로덕션)
- `.vercel/`, `.env.local`은 로컬 전용(gitignore). 새 기기에서는 `vercel link --yes --project daily613_routine`.
- Vercel 환경변수는 없음. Firebase 설정은 `src/lib/`에 직접 들어 있음.

## 작업 규칙
- 수정 → `npm run build` 통과 확인 → 커밋 → push(=배포). 배포는 사용자가 요청할 때만.
- 브랜치 흐름은 README의 Claude/Codex 협업 규칙을 따른다.
