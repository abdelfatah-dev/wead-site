import assert from 'node:assert/strict';
import test from 'node:test';

// عنوان التطبيق ومنفذ Chrome قابلان للتغيير (WAED_TEST_APP / WAED_TEST_CDP)
const CDP = process.env.WAED_TEST_CDP || 'http://127.0.0.1:9223';
const APP = process.env.WAED_TEST_APP || 'http://127.0.0.1:4173';

async function openPage() {
  const target = await fetch(`${CDP}/json/new?${encodeURIComponent('about:blank')}`, { method: 'PUT' }).then((r) => r.json());
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let id = 0;
  const pending = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (!message.id || !pending.has(message.id)) return;
    const { resolve, reject } = pending.get(message.id); pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const requestId = ++id; pending.set(requestId, { resolve, reject });
    socket.send(JSON.stringify({ id: requestId, method, params }));
  });
  return { socket, send };
}

const bootstrap = String.raw`
  localStorage.setItem('waed_token', 'responsive-test-token');
  localStorage.setItem('waed_user', JSON.stringify({id:'admin-1',name:'مدير المنصة صاحب الاسم العربي الطويل للاختبار',role:'admin'}));
  const long = 'نص عربي طويل جدًا لاختبار التفاف الكلمات والروابط داخل أضيق مساحة متاحة دون خروج أو تداخل https://example.com/very/long/path/that/must/wrap/properly';
  const conversations = [{id:'c1',type:'custom',title:'مجموعة المتابعة العامة ذات الاسم الطويل جدًا لاختبار الهيدر',subtitle:'مجموعة مخصصة',memberCount:18,unread:125,lastMessageAt:new Date().toISOString(),lastMessage:{text:long,senderName:'عضو باسم طويل'}}];
  const base = {id:'c1',type:'custom',title:conversations[0].title,subtitle:'مجموعة مخصصة',memberCount:18,status:'active',canSend:true,canModerate:true,muted:false,members:[{id:'u1',name:'مستخدم باسم عربي طويل للغاية لاختبار الالتفاف',role:'teacher'}]};
  const messages = [
    {id:'m1',sender:{id:'u1',name:'عضو باسم عربي طويل',role:'teacher'},text:long,createdAt:new Date().toISOString()},
    {id:'m2',sender:{id:'admin-1',name:'مدير المنصة',role:'admin'},text:'رسالة صوتية',createdAt:new Date().toISOString(),attachment:{id:'a1',kind:'voice',name:'تسجيل صوتي طويل الاسم.webm',duration:185,size:9000,scanStatus:'clean'}},
    {id:'m3',sender:{id:'u1',name:'عضو',role:'teacher'},text:'',createdAt:new Date().toISOString(),attachment:{id:'a2',kind:'pdf',name:'تقرير طويل الاسم جدًا لاختبار مساحة بطاقة المرفق.pdf',size:123456,scanStatus:'clean',mime:'application/pdf'}},
    {id:'m4',sender:{id:'admin-1',name:'مدير',role:'admin'},text:'',createdAt:new Date().toISOString(),attachment:{id:'a3',kind:'video',name:'فيديو طويل.mp4',size:123456,duration:92,scanStatus:'clean'}}
  ];
  const json = (data) => new Response(JSON.stringify(data), {status:200,headers:{'Content-Type':'application/json'}});
  window.fetch = async (input) => {
    const url = String(input);
    if (url.includes('/chat/conversations/c1/messages')) return json({success:true,data:messages,hasMore:false});
    if (url.includes('/chat/conversations/c1/read')) return json({success:true,data:{}});
    if (url.includes('/chat/conversations/c1')) return json({success:true,data:base});
    if (url.includes('/chat/conversations')) return json({success:true,data:conversations});
    if (url.includes('/chat/unread') || url.includes('/notifications/badge-count')) return json({success:true,data:{unread:125}});
    if (url.includes('/chat/attachments/')) return new Response(new Blob(['mock media']), {status:200,headers:{'Content-Type':'audio/webm'}});
    return json({success:true,data:[]});
  };
`;

const sizes = [320, 360, 390, 430, 768, 820, 1024, 1280, 1440, 1920];

test('dashboard messaging has no horizontal overflow across target widths and zoom', async () => {
  const { socket, send } = await openPage();
  try {
    await send('Page.enable'); await send('Runtime.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: bootstrap });
    for (const zoom of [1, 1.25, 1.5]) {
      for (const width of sizes) {
        await send('Emulation.setDeviceMetricsOverride', { width: Math.round(width / zoom), height: width <= 430 ? 760 : 900, deviceScaleFactor: 1, mobile: width <= 430 });
        await send('Page.navigate', { url: `${APP}/dashboard/messages/c1` });
        await new Promise((resolve) => setTimeout(resolve, 1200));
        const { result } = await send('Runtime.evaluate', { returnByValue: true, expression: `(() => {
          const root = document.documentElement;
          const bad = [...document.querySelectorAll('body *')].filter((el) => {
            const s = getComputedStyle(el); if (s.position === 'fixed' || s.display === 'none' || el.closest('#app-splash,[aria-hidden="true"]')) return false;
            const r = el.getBoundingClientRect(); if (r.right <= 0 || r.left >= root.clientWidth) return false;
            return r.width > 0 && (r.right > root.clientWidth + 2 || r.left < -2);
          }).slice(0, 5).map((el) => ({tag:el.tagName, cls:String(el.className).slice(0,80), rect:el.getBoundingClientRect().toJSON()}));
          return {ready:!!document.querySelector('textarea'), href:location.href, user:localStorage.getItem('waed_user'), scripts:document.scripts.length, text:document.body.innerText.slice(0,160), page:root.scrollWidth, viewport:root.clientWidth, bad};
        })()` });
        assert.equal(result.value.ready, true, `chat did not render at ${width}px / ${zoom}x: ${JSON.stringify(result.value)}`);
        assert.ok(result.value.page <= result.value.viewport + 2, `page overflow at ${width}px / ${zoom}x: ${JSON.stringify(result.value)}`);
        if (width <= 430) {
          await send('Runtime.evaluate', { expression: `document.querySelector('[aria-label="فتح القائمة"]')?.click()` });
          const opened = await send('Runtime.evaluate', { returnByValue: true, expression: `({page:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth,sidebar:!!document.querySelector('[aria-label="إغلاق القائمة"]')})` });
          assert.equal(opened.result.value.sidebar, true, `mobile sidebar did not open at ${width}px`);
          assert.ok(opened.result.value.page <= opened.result.value.viewport + 2, `sidebar overflow at ${width}px`);
          await send('Runtime.evaluate', { expression: `document.querySelector('[aria-label="إغلاق القائمة"]')?.click()` });
        } else {
          await send('Runtime.evaluate', { expression: `document.querySelector('[aria-label="طي القائمة"],[aria-label="توسيع القائمة"]')?.click()` });
          const toggled = await send('Runtime.evaluate', { returnByValue: true, expression: `({page:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth})` });
          assert.ok(toggled.result.value.page <= toggled.result.value.viewport + 2, `collapsed sidebar overflow at ${width}px`);
        }
      }
    }

    for (const role of ['admin', 'teacher', 'supervisor', 'parent', 'student']) {
      for (const width of [390, 820, 1440]) {
        await send('Emulation.setDeviceMetricsOverride', { width, height: width === 390 ? 844 : 900, deviceScaleFactor: 1, mobile: width === 390 });
        await send('Runtime.evaluate', { expression: `localStorage.setItem('waed_user', JSON.stringify({id:'${role}-1',name:'اسم مستخدم عربي طويل للاختبار',role:'${role}'}))` });
        await send('Page.navigate', { url: `${APP}/dashboard/account` });
        await new Promise((resolve) => setTimeout(resolve, 300));
        const checked = await send('Runtime.evaluate', { returnByValue: true, expression: `({page:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth,body:document.body.innerText.length})` });
        assert.ok(checked.result.value.body > 0, `${role} page did not render`);
        assert.ok(checked.result.value.page <= checked.result.value.viewport + 2, `${role} overflow at ${width}px`);
      }
    }

    for (const [width, height] of [[844, 390], [1024, 600]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width === 844 });
      await send('Runtime.evaluate', { expression: `localStorage.setItem('waed_user', JSON.stringify({id:'admin-1',name:'مدير باسم طويل',role:'admin'}))` });
      await send('Page.navigate', { url: `${APP}/dashboard/messages/c1` });
      await new Promise((resolve) => setTimeout(resolve, 700));
      const landscape = await send('Runtime.evaluate', { returnByValue: true, expression: `({page:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth,composer:!!document.querySelector('textarea')})` });
      assert.equal(landscape.result.value.composer, true, `landscape chat did not render at ${width}x${height}`);
      assert.ok(landscape.result.value.page <= landscape.result.value.viewport + 2, `landscape overflow at ${width}x${height}`);
    }
  } finally {
    socket.close();
  }
});
