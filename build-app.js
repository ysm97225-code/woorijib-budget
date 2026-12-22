/**
 * 설치형 앱 빌더 — src/ 의 화면을 그대로 쓰되, 서버 자리에 '이 기기 저장소'를 끼웁니다.
 *
 *   node app/build-app.js   →   app/index.html
 *
 * src/ 파일은 **읽기만** 합니다. 구글 시트 버전은 전혀 건드리지 않습니다.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const APP = __dirname;

const readSrc = (f) => fs.readFileSync(path.join(SRC, f), 'utf8');
const readApp = (f) => fs.readFileSync(path.join(APP, f), 'utf8');

// 치환값은 반드시 함수로 넘깁니다. 문자열로 넘기면 내용 속의 $' $& $` 조합이
// '치환 특수 패턴'으로 해석돼 파일이 조용히 깨집니다 (통화 기호 '$' 에서 실제로 터졌습니다).
const page = readSrc('Index.html')
  .replace(/<\?!=\s*include\('Styles'\);?\s*\?>/, () => readSrc('Styles.html'))
  .replace(/<\?!=\s*include\('JavaScript'\);?\s*\?>/, () => readSrc('JavaScript.html'));

const store = readApp('store.js');
const extras = readApp('app-extras.js');
const extrasCss = readApp('app-extras.css');

const out = `<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f1f7ec">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="우리집가계부">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="icon" href="icon-192.png">
<title>우리집 자산관리</title>
<style>${extrasCss}</style>
<script>${store}<\/script>
</head><body>
${page}
<script>${extras}<\/script>
<script>
// 서비스워커 등록 — 설치와 오프라인을 맡습니다. 실패해도 앱은 그대로 돌아갑니다.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  });
}
<\/script>
</body></html>`;

fs.writeFileSync(path.join(APP, 'index.html'), out);
console.log('app/index.html 생성 완료 (' + (out.length / 1024).toFixed(0) + 'KB)');
