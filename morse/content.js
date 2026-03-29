console.log('%c[Morse Input] Content Script Loaded!', 'color: #4a90e2; font-weight: bold; font-size: 16px;');

// 입력 주입 함수
async function injectText(target, text) {
  try {
    target.focus();

    // 1. execCommand 시도 (대부분의 사이트에서 가장 잘 작동하며 Undo/Redo 지원)
    const success = document.execCommand('insertText', false, text);
    
    // 2. execCommand가 실패했을 경우 수동 주입 (fallback)
    if (!success) {
      if (target.isContentEditable || (target.tagName === 'DIV' && target.getAttribute('contenteditable') === 'true')) {
        target.innerText += text;
      } else {
        const start = target.selectionStart || 0;
        const end = target.selectionEnd || 0;
        const currentText = target.value;
        target.value = currentText.slice(0, start) + text + currentText.slice(end);
        
        const newPos = start + text.length;
        target.setSelectionRange(newPos, newPos);
      }
    }

    // 3. 사이트에 변경 알림 (이벤트 발생)
    target.dispatchEvent(new Event('input', { bubbles: true }));
    target.dispatchEvent(new Event('change', { bubbles: true }));
    
    console.log('%c[Morse Input] Successfully Injected!', 'color: green; font-weight: bold;');
    return true;
  } catch (err) {
    console.error('[Morse Input] Injection failed:', err);
    return false;
  }
}

// 팝업/사이드바로부터 메시지 수신
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "getSelection") {
    const selectedText = window.getSelection().toString();
    sendResponse({ text: selectedText });
    return true;
  }
  
  if (request.action === "tryImmediateInjection") {
    const activeEl = document.activeElement;
    const isInput = activeEl.closest('input, textarea, [contenteditable="true"]');
    
    if (isInput) {
      console.log('[Morse Input] Found focused element, injecting immediately.');
      injectText(isInput, request.text).then(success => {
        if (success) {
          chrome.storage.local.set({ isWaitingForInput: false, pendingMorseText: '' });
          chrome.runtime.sendMessage({ action: "injectionComplete" });
        }
      });
    }
  }
});

document.addEventListener('mousedown', async (e) => {
  // 클릭한 요소 또는 그 부모가 입력 가능한지 확인
  const target = e.target.closest('input, textarea, [contenteditable="true"]');
  if (!target) return;

  try {
    const data = await chrome.storage.local.get(['pendingMorseText', 'isWaitingForInput']);
    
    if (data.isWaitingForInput && data.pendingMorseText) {
      // 기본 클릭 동작 방지 (필요 시)
      // e.preventDefault(); 
      
      const success = await injectText(target, data.pendingMorseText);
      
      if (success) {
        // 상태 초기화
        await chrome.storage.local.set({ isWaitingForInput: false, pendingMorseText: '' });
        // 팝업/사이드바 UI 업데이트를 위한 메시지 전송
        chrome.runtime.sendMessage({ action: "injectionComplete" });
      }
    }
  } catch (err) {
    console.error('[Morse Input] Error during storage access:', err);
  }
}, true); // Capture 단계에서 실행하여 다른 이벤트보다 먼저 가로챔
