// Fixed frame-by-frame operations. Measures work rather than changing playback speed.
export async function interactions(b) {
  await b.evaluate("[...document.querySelectorAll('.rail-item')].find(x=>x.textContent.includes('운영 현황')).click()")
  await b.waitFor('!!document.querySelector(".home-map-vessel")')
  await b.evaluate('document.fonts.ready')
  const metrics = async () => Object.fromEntries((await b.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
  const initial = await metrics()
  const replay = await b.evaluate(`(async()=>{
    const slider=document.querySelector('input[aria-label="시각"]');
    const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    const durations=[];const start=performance.now();let n=0;
    const observer=new MutationObserver(records=>{n+=records.length});observer.observe(document.querySelector('.home-map'),{subtree:true,attributes:true,childList:true});
    for(let i=1;i<=60;i++) {const t0=performance.now();set.call(slider,i*5);slider.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));durations.push(performance.now()-t0)}
    observer.disconnect();return {elapsed:performance.now()-start,frames:60,durations,mutations:n,slider:Number(slider.value),clock:document.querySelector('.home-clock').innerText}
  })()`)
  const last = await metrics()
  const work = Object.fromEntries(['ScriptDuration','TaskDuration','LayoutDuration','RecalcStyleDuration'].map(k=>[k,(last[k]-initial[k])*1000]))
  const toggles = await b.evaluate(`(async()=>{const durations=[];for(let i=0;i<12;i++){const t0=performance.now();const label=i%2?'그래프':'표';[...document.querySelectorAll('.home-gantt-switch button')].find(b=>b.textContent===label).click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));durations.push(performance.now()-t0)}return durations})()`)
  const candidates = await b.evaluate(`(async()=>{
    [...document.querySelectorAll('.rail-item')].find(b=>b.textContent.includes('후보 비교·확정')).click();
    await new Promise(resolve=>{function poll(){if(document.querySelectorAll('.cmp-report .cmp-money').length===3)resolve();else requestAnimationFrame(poll)}poll()});
    const durations=[];for(let i=0;i<12;i++){const t0=performance.now();document.querySelectorAll('.cmp-report thead .cmp-col')[i%3].click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));durations.push(performance.now()-t0)}return {durations,totals:[...document.querySelectorAll('.cmp-report .cmp-money')].map(e=>e.textContent)}
  })()`)
  return {replay,work,toggles,candidates}
}
