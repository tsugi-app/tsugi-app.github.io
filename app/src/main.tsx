import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, LoadFailed } from './App';
import { applyColorMode, registerOffline, setupChannel } from './lib/channel';
import { loadContent } from './lib/content';
import { adoptPathEntry } from './lib/router';
import { getThemePref } from './lib/storage';
import './styles/global.css';

setupChannel();
adoptPathEntry();
applyColorMode(getThemePref());
registerOffline();

// 콘텐츠를 받은 뒤에 그린다. 정적 장소 페이지는 그때까지 미리 그려 둔 내용이 보인다.
const el = document.getElementById('root')!;
loadContent().then(
  (content) =>
    createRoot(el).render(
      <StrictMode>
        <App initial={content} />
      </StrictMode>,
    ),
  () => {
    // 미리 그려 둔 내용이 있으면(정적 장소 페이지) 그대로 둔다. 읽을 수 있는 화면을 오류로 덮지 않는다.
    if (el.firstElementChild) return;
    createRoot(el).render(
      <StrictMode>
        <LoadFailed />
      </StrictMode>,
    );
  },
);
