import { t } from './lang.js';
// 첫 화면의 앱 설치 안내와 전체화면 버튼. 설치해서 열었으면 아무것도 보이지 않는다
const $ = id => document.getElementById(id);
const ua = navigator.userAgent, KEY = 'kkulsong-install-seen';
const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const inApp = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|; wv\)/i.test(ua);
const framed = self !== top; // itch.io처럼 다른 사이트 안에 끼워진 화면에서는 설치할 수 없다
const phone = matchMedia('(pointer: coarse)').matches;
const installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches && !document.fullscreenElement || navigator.standalone === true;
let prompt = null;

function guide() {
  const go = $('install-go');
  go.hidden = !prompt && !inApp; go.textContent = t(prompt ? '설치하기' : 'Chrome에서 열기');
  if (inApp && ios) go.hidden = true;
  $('install-how').textContent = t(prompt ? '홈 화면에 아이콘이 생기고, 주소창 없이 꽉 찬 화면으로 달려요.'
    : inApp ? (ios ? '지금 앱 안의 브라우저예요. 메뉴에서 "Safari로 열기"를 누른 뒤 설치하세요.' : '지금 앱 안의 브라우저라 설치할 수 없어요. Chrome에서 열어 주세요.')
    : ios ? '아래쪽 공유 버튼을 누르고 "홈 화면에 추가"를 고르세요.'
    : '브라우저 오른쪽 위 ⋮ 메뉴에서 "앱 설치" 또는 "홈 화면에 추가"를 고르세요. 메뉴에 없으면 "Chrome에서 열기"를 먼저 누르세요.');
  $('install').hidden = false;
}
const close = () => { $('install').hidden = true; try { localStorage.setItem(KEY, '1'); } catch { /* 저장 불가 */ } };

if (!installed && !framed) {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; if (!$('install').hidden) guide(); });
  addEventListener('appinstalled', () => { close(); $('open-install').hidden = true; });
  $('open-install').hidden = !phone; $('open-install').onclick = guide; $('install-close').onclick = close;
  $('install-go').onclick = async () => {
    if (!prompt) { location.href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`; return; }
    const p = prompt; prompt = null; await p.prompt(); close();
  };
  // 휴대폰에서 처음 온 사람에게는 한 번 먼저 안내한다
  let seen = true; try { seen = !!localStorage.getItem(KEY); } catch { /* 저장 불가면 먼저 띄우지 않는다 */ }
  if (phone && !seen) new MutationObserver((_, o) => { if (document.body.classList.contains('ready')) { o.disconnect(); if (document.body.className.indexOf('playing') < 0) guide(); } }).observe(document.body, { attributeFilter: ['class'] });
}
$('title-full').hidden = installed || !phone || !document.fullscreenEnabled;
$('title-full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
