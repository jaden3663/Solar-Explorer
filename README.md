# 🌌 Solar Explorer

실제 태양계 데이터로 물리 법칙과 수학적 관계를 탐구하는 인터랙티브 웹 서비스.
서버 없이 HTML / CSS / JavaScript(+ Plotly CDN)만으로 동작합니다.

## 기능
- 🪐 행성 탐색: 실제 AU 축척의 태양계 모형, 현재 위치, 배속 재생, 행성별 확대, 소행성대·카이퍼 벨트·오르트 구름
- 📊 데이터 비교: X/Y축 변수를 골라 Plotly 산점도로 비교
- 🧮 물리량 계산: 표면중력 g = GM/R², 탈출속도 v = √(2GM/R)
- 🔬 케플러 법칙: T² ∝ a³ 검증, T²/a³ 비교표
- 🌐 3D 뷰: 마우스로 회전·확대, 행성 클릭 시 이동, 궤도선·이름표·거리 비율(압축/실제) 전환
- 🛠 가상 행성: 질량·반지름·거리를 입력해 물리량 계산, 태양계 모형에 추가

## 파일 구성
| 파일 | 역할 |
|---|---|
| `index.html` | 페이지 구조(탭, 패널) |
| `style.css` | 디자인 |
| `script.js` | 행성 데이터, 계산, 2D 태양계 모형, 그래프 로직 |
| `solar3d.js` | Three.js 3D 태양계 뷰 |
| `.nojekyll` | GitHub Pages가 파일을 그대로 서빙하도록 함 |

## 배포 (GitHub Pages)
1. GitHub에서 새 저장소 생성 (Public)
2. 이 폴더의 파일 전체를 저장소 루트에 업로드
3. Settings → Pages → Source: `Deploy from a branch`, Branch: `main` / `(root)` 저장
4. 잠시 후 `https://<사용자이름>.github.io/<저장소이름>/` 에서 확인

## 로컬 실행
`index.html`을 브라우저로 열면 됩니다. (Plotly를 CDN에서 불러오므로 인터넷 연결 필요)

## 행성 표면 질감
기본값은 코드로 생성한 질감입니다. 실제 지도 이미지를 쓰려면 `textures/` 폴더에 `earth.jpg`, `mars.jpg` 등 (2:1 비율)을 넣으면 자동으로 적용됩니다. 무료 맵: solarsystemscope.com/textures (CC BY 4.0 — 출처 표기 필요)
