// 產生整個網站：node build.mjs
// 只需要改 data/works.json 和放縮圖到 thumbs/，首頁、主題頁、sitemap 都由這支程式產生到 dist/。不需要安裝任何套件。
import {readFileSync,writeFileSync,existsSync,mkdirSync,rmSync,cpSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';

const root=dirname(fileURLToPath(import.meta.url)),at=(...p)=>join(root,...p);
const stop=list=>{console.error(`\n資料有 ${list.length} 個問題，網站沒有更新：\n`+list.map(x=>'- '+x).join('\n')+'\n');process.exit(1)};

// ---------- 讀資料 ----------
let data;
try{data=JSON.parse(readFileSync(at('data/works.json'),'utf8'))}catch(e){stop(['data/works.json 不是正確的 JSON，常見原因是少了逗號或引號：'+e.message])}
const {site={},models={},categories={},organizations=[],works=[]}=data;

// ---------- 檢查 ----------
const bad=[],note=[],seen={id:new Map,url:new Map,prompt:new Map};
const EXT=['webp','jpg','png'],thumb=id=>EXT.map(x=>`${id}.${x}`).find(f=>existsSync(at('thumbs',f)));
const text=v=>typeof v==='string'&&v.trim()!=='';
// 教學只放文字整理，不放縮圖。整個分類都是教學的寫 guide；其他分類也可以放教學，有填 teaches 的就是
const home=Object.keys(categories).find(c=>categories[c]?.guide),groups=categories[home]?.groups??[];
const guide=w=>!!categories[w.category]?.guide||w.teaches!==undefined;
const STAT={views:'瀏覽',likes:'讚',replies:'留言',saves:'收藏'};  // 順序就是頁面上的順序
// X 和 Threads 的貼文編號裡都有發布時間，所以不用另外填日期
const POST={X:/^https:\/\/x\.com\/\w+\/(?:status|article)\/(\d{15,20})$/,Threads:/^https:\/\/www\.threads\.com\/@[\w.]+\/post\/([\w-]{11})$/};
const siteOf=w=>Object.keys(POST).find(k=>POST[k].test(w.url??''));
const posted=w=>{const s=siteOf(w),k=w.url.match(POST[s])[1];
  if(s==='X')return new Date(Number((BigInt(k)>>22n)+1288834974657n));
  let v=0n;for(const c of k)v=v*64n+BigInt('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(c));
  return new Date(Number((v>>23n)+1314220021721n))};
if(!text(site.title))bad.push('site.title 沒有填網站標題');
if(!/^https:\/\/[a-z0-9.-]+\/([\w.-]+\/)*$/i.test(site.url??''))bad.push('site.url 要是 https 開頭、斜線結尾的網址');
if(!Array.isArray(works)||!works.length)bad.push('works 裡沒有任何作品');
else works.forEach((w,i)=>{
  const who=`第 ${i+1} 件「${w.title||w.id||'未命名'}」`,no=m=>bad.push(`${who}：${m}`);
  for(const [k,n] of Object.entries({id:'代號 id',title:'名稱 title',category:'分類 category',model:'模型 model',author:'作者 author',url:'貼文連結 url',prompt:'提示詞 prompt'}))if(!text(w[k]))no(`缺少 ${n}`);
  if(text(w.id)&&!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(w.id))no('id 只能用小寫英文、數字和連字號');
  if(text(w.author)&&!/^@[\w.]+$/.test(w.author))no('author 要寫成 @帳號');
  if(w.maker!==undefined&&!/^@[\w.]+$/.test(w.maker))no('maker 要寫成 @帳號');
  if(text(w.model)&&!models[w.model])no(`模型「${w.model}」不在 models 清單，請先加進去`);
  if(text(w.category)&&!categories[w.category])no(`分類「${w.category}」不在 categories 清單，請先加進去`);
  if(text(w.url)){
    if(!siteOf(w))no('url 要是 https://x.com/帳號/status/編號，或 https://www.threads.com/@帳號/post/代碼，後面不要有其他東西');
    else{const d=posted(w);if(d<new Date('2010-11-05')||d>new Date(Date.now()+864e5))no('從連結算出來的貼文日期不合理，請檢查編號')}
  }
  if(!['rewritten','derived'].includes(w.prompt_source))no('prompt_source 要填 rewritten（作者公開，改寫版）或 derived（推導）');
  if(w.prompt_source==='rewritten'&&!/^https:\/\/\S+$/.test(w.prompt_url??''))no('作者公開的提示詞要附原文連結 prompt_url');
  if(text(w.prompt)&&w.prompt.trim().length<60)no('提示詞太短，看起來不完整');
  if(guide(w)){
    for(const [k,n] of [['teaches','教什麼 teaches'],['process','關於貼文 process'],['note','來源註記 note']])if(!text(w[k]))no(`教學缺少 ${n}`);
    for(const [k,n] of [['steps','步驟 steps'],['tools','工具 tools']])if(!Array.isArray(w[k])||!w[k].length||!w[k].every(text))no(`教學的 ${n} 要寫成清單`);
    if(!groups.includes(w.group))no(`主題 group「${w.group??''}」不在「${home??''}」的 groups 清單`);
    if(thumb(w.id)||w.no_thumb||w.cover)no('教學不放縮圖，請拿掉縮圖、no_thumb 和 cover');
  }
  if(text(w.id)&&!guide(w)&&w.media!=='text'&&!thumb(w.id)&&!text(w.no_thumb))no(`找不到縮圖 thumbs/${w.id}.webp（也可以用 jpg、png）；真的不放圖就填 no_thumb 寫原因`);
  if(!['video','image','text',undefined].includes(w.media))no('media 只能填 video、image 或 text，不填就是 video');
  if(w.media==='text'&&!guide(w)&&!text(w.cover))no('純文字貼文沒有縮圖，請在 cover 寫一句顯示在縮圖位置的介紹');
  if(w.media==='text'&&w.no_thumb)no('純文字貼文不用填 no_thumb');
  // 貼文數據可以不填；貼文沒有顯示的數字就不要寫，不要填 0
  if(w.stats!==undefined){
    const {date,...v}=w.stats??{};
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date??''))no('stats.date 要寫讀取日期，例如 2026-12-26');
    for(const k in v)if(!STAT[k])no(`stats 沒有「${k}」這一欄，只有 ${Object.keys(STAT).join('、')}`);else if(!(Number.isInteger(v[k])&&v[k]>=0)&&!/^\d+(\.\d)?K$/.test(v[k]))no(`stats.${k} 要是整數；貼文只顯示概數時照寫，例如 "1.1K"`);
  }
  if(thumb(w.id)&&w.no_thumb)no('寫了 no_thumb 卻有縮圖，請留一個');
  for(const k of ['id','url','prompt'])if(text(w[k])){const v=w[k].trim().toLowerCase(),b=seen[k].get(v);if(b)no(`${{id:'id',url:'貼文連結',prompt:'提示詞'}[k]} 和「${b}」重複`);else seen[k].set(v,w.title||w.id)}
});
// 主題頁：模型或分類有寫 topic 才會有自己的一頁
const topics=[];
for(const [kind,field,all] of [['模型','model',models],['分類','category',categories]])for(const [key,v] of Object.entries(all)){
  const t=v?.topic,no=m=>bad.push(`${kind}「${key}」：${m}`),own=works.filter(w=>w[field]===key);
  if(kind==='模型'&&!text(v?.name))no('缺少正式名稱 name');
  if(!t){if(own.length)note.push(`${kind}「${key}」沒有寫 topic，所以只有篩選，沒有自己的主題頁`);continue}
  for(const [k,n] of Object.entries({slug:'網址 slug',h1:'標題 h1',lead:'開頭 lead',intro:'說明 intro'}))if(!text(t[k]))no(`topic 缺少 ${n}`);
  if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.slug??'')||t.slug==='thumbs')no('topic.slug 只能用小寫英文、數字和連字號，也不能叫 thumbs');
  if(topics.some(x=>x.slug===t.slug))no(`topic.slug「${t.slug}」和其他主題重複`);
  if(!Array.isArray(t.points)||t.points.length<3||!t.points.every(p=>p?.length===2&&p.every(text)))no('topic.points 至少要 3 點，每點寫成 ["重點","說明"]');
  if(!Array.isArray(t.start)||!t.start.length||!t.start.every(p=>p?.length===2&&p.every(text)))no('topic.start 要寫成 ["作品 id","為什麼先看"]');
  else for(const [id] of t.start)if(!own.some(w=>w.id===id))no(`topic.start 裡的「${id}」不是這個主題的作品`);
  for(const m of JSON.stringify([t.lead,t.intro,t.points,t.start]).matchAll(/\[\[([\w-]+)\]\]/g))if(!works.some(w=>w.id===m[1]))no(`說明裡的 [[${m[1]}]] 找不到這件作品`);
  if(own.length)topics.push({...t,kind,field,key,label:kind==='模型'?v.name:key});else note.push(`${kind}「${key}」還沒有作品，先不產生主題頁`);
}
if(bad.length)stop(bad);
for(const f of readdirSync(at('thumbs')))if(!works.some(w=>thumb(w.id)===f))note.push(`thumbs/${f} 沒有對應的作品，不會放上網站`);

// ---------- 小工具 ----------
const e=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#x27;');
const size=f=>{  // 從檔頭讀圖片寬高
  const b=readFileSync(f);
  if(b.toString('latin1',0,4)==='RIFF'){const t=b.toString('latin1',12,16);
    if(t==='VP8 ')return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff];
    if(t==='VP8L'){const n=b.readUInt32LE(21);return [(n&0x3fff)+1,(n>>14&0x3fff)+1]}
    if(t==='VP8X')return [b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1]}
  if(b.readUInt32BE(0)===0x89504e47)return [b.readUInt32BE(16),b.readUInt32BE(20)];
  if(b.readUInt16BE(0)===0xffd8)for(let i=2;i<b.length;){const m=b[i+1];if(m>=0xc0&&m<=0xcf&&![0xc4,0xc8,0xcc].includes(m))return [b.readUInt16BE(i+7),b.readUInt16BE(i+5)];i+=2+b.readUInt16BE(i+2)}
  stop([`${f} 不是可以讀的圖片`]);
};
const taipei=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
const slash=iso=>iso.split('-').map(Number).join('/');
const count=(k,v,from=works)=>from.filter(w=>w[k]===v).length;
// 最後更新日＝資料、版型、縮圖或程式最後一次 commit 的日期（台灣時間）；沒有 git 紀錄時用今天
const updated=process.env.UPDATED||(()=>{try{return execFileSync('git',['log','-1','--format=%cd','--date=format-local:%Y-%m-%d','--','data','src','thumbs','build.mjs'],{cwd:root,env:{...process.env,TZ:'Asia/Taipei'},stdio:['ignore','pipe','ignore']}).toString().trim()}catch{return ''}})()||taipei(new Date);

// 主題頁的更新日：往回看 data/works.json 的紀錄，找出這一頁的內容上次真的有變的那天
let past;
const history=()=>past??=(()=>{try{return execFileSync('git',['log','--format=%H %cd','--date=format-local:%Y-%m-%d','--','data/works.json'],{cwd:root,env:{...process.env,TZ:'Asia/Taipei'},stdio:['ignore','pipe','ignore']}).toString().trim().split('\n').filter(Boolean).map(l=>{const [hash,day]=l.split(' ');let d;return {day,get data(){return d??=JSON.parse(execFileSync('git',['show',`${hash}:./data/works.json`],{cwd:root,maxBuffer:1e9,stdio:['ignore','pipe','ignore']}))}}})}catch{return []}})();
const changed=t=>{
  if(process.env.UPDATED||!history().length)return updated;
  const pack=d=>JSON.stringify([(t.kind==='模型'?d.models:d.categories)?.[t.key],d.works?.filter(w=>w[t.field]===t.key)]),now=pack(data);
  let day=taipei(new Date);
  for(const h of history()){try{if(pack(h.data)!==now)break}catch{break}day=h.day}
  return day;
};

// ---------- 整理 ----------
const list=works.map(w=>({...w,date:posted(w),site:siteOf(w),still:['image','text'].includes(w.media),img:thumb(w.id)})).sort((a,b)=>b.date-a.date);
// 教學自成一區，排在作品後面，依主題分組，每組裡面照日期
const rank=w=>guide(w)?1+groups.indexOf(w.group):0;
list.sort((a,b)=>rank(a)-rank(b));
for(const w of list){w.iso=taipei(w.date);w.day=`<time datetime="${w.iso}">${slash(w.iso)}</time>`;w.label=w.model+(w.variant?' '+w.variant:'');w.process||='貼文沒有說明'}
const cats=Object.keys(categories).filter(c=>count('category',c)),used=Object.keys(models).filter(m=>count('model',m));
const BADGE={rewritten:'作者公開，改寫版',derived:'推導，非作者原文'};
const n=list.length,nr=count('prompt_source','rewritten'),nd=n-nr,off=works.filter(w=>w.no_thumb);
const and=a=>a.length<2?a.join(''):a.slice(0,-1).join('、')+' 和 '+a.at(-1);
const named=used.filter(m=>!models[m].generic);  // generic：沒寫版本或同時用好幾種工具，不算一種 AI
const modelNames=and(named.map(m=>models[m].name)),modelLine=used.map(m=>`${models[m].name}（${count('model',m)} 件）`).join('、'),catLine=cats.map(c=>`${c} ${count('category',c)} 件`).join('、');
const sites=and(Object.keys(POST).filter(s=>list.some(w=>w.site===s))),stills=list.some(w=>w.media==='image'&&!guide(w)),texts=list.filter(w=>w.media==='text'&&!guide(w)).length,guides=list.filter(guide),guideCats=cats.filter(c=>guides.some(w=>w.category===c));
const lead=named.filter(m=>count('model',m)>7).map(m=>models[m].name);
const desc=`${n} 件 AI 案例，分類有${and(cats).replace(/ 和 (?=[^A-Z])/,"和")}，用到 ${lead.join('、')} 等 ${named.length} 種 AI。每件附原貼文連結和可以複製的繁體中文提示詞。`;

// ---------- 卡片、列表、篩選 ----------
const PLAY='<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M5 3.2v9.6L12.6 8z" fill="currentColor"/></svg>';
const GO='<svg class="go" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5"/></svg>';
// 一萬以上寫成「4.7 萬」，貼文只顯示 1.1K 的寫「1.1 千」；完整數字放在 title
const comma=v=>v.toLocaleString('en-US'),short=v=>{if(typeof v==='string'){const n=Math.round(parseFloat(v)*1000);if(n<1e4)return v.slice(0,-1)+' 千';v=n}if(v<1e4)return comma(v);const [d,u]=v<99995e3?[1e4,'萬']:[1e8,'億'];return (v/d<100?+(v/d).toFixed(1):Math.round(v/d))+' '+u};
const stats=w=>{const own=Object.keys(STAT).filter(k=>w.stats?.[k]!==undefined);return own.length?`<p class="stats" data-read="${slash(w.stats.date)}">${own.map(k=>{const v=w.stats[k],full=typeof v==='string'?'約 '+comma(Math.round(parseFloat(v)*1000)):comma(v);
  return `<span${short(v)===full?'':` title="${full}"`}><svg aria-hidden="true"><use href="#i-${k}"/></svg><span class="sr">${STAT[k]} </span><b>${short(v)}</b></span>`}).join('')}</p>`:''};
const card=base=>(w,i)=>{
  const k=w.id,t=e(w.title),a=e(w.author),u=e(w.url),who=a+(w.maker?`，${w.maker} 製作`:'');
  let pic=w.cover?`<span class="nopic say"><span>${w.cover.split(/(?<=[，、])/).map(x=>`<i>${e(x)}</i>`).join('')}</span></span>`:'<span class="nopic">這件不放縮圖</span>';
  if(w.img){const [x,y]=size(at('thumbs',w.img));pic=`<img src="${base}thumbs/${w.img}" width="${x}" height="${y}" alt="${t} 的${w.still?'貼文圖片':'影片畫面'}，作者 ${a}"${i<3?'':' loading=lazy'} decoding="async">`}
  return `<article class="case" id="${k}" style="--n:c-${k}" data-m="${e(w.model)}" data-c="${e(w.category)}" data-s="${w.prompt_source}" data-t="${w.date.getTime()}">
<div class="pic"><a class="thumb" href="${u}" target="_blank" rel="noopener">${pic}<span class="play">${w.still?GO:PLAY}<span class="see"><span class="in">在 ${w.site} </span>看${w.still?'貼文':'影片'}</span></span></a>${stats(w)}</div>
<div class="main">
<p class="meta"><span>${e(w.label)}</span><span>${e(w.category)}</span>${w.day}</p>
<h2><a class="open" href="#${k}" data-open="${k}" aria-haspopup="dialog">${t}</a></h2>
<pre id="p-${k}">${e(w.prompt)}</pre>
<div class="foot"><b class="badge ${w.prompt_source}">${BADGE[w.prompt_source]}</b><p class="by" title="${who}"><a href="${u}" target="_blank" rel="noopener">${a}</a>${who.slice(a.length)}</p><button class="btn copy" type="button" data-copy="${k}" aria-label="複製 ${t} 的提示詞"><span>複製</span></button></div>
</div>
</article>`;
};
// 教學卡片：前三行是教什麼和步驟，全部內容放在 more，打開時才顯示
const gist=w=>`<p class="gist"><b>${e(w.teaches)}</b>步驟：${w.steps.map((s,i)=>`${i+1}. ${e(s)}`).join('；')}。</p>`;
const lesson=w=>{
  const k=w.id,t=e(w.title),a=e(w.author),u=e(w.url);
  return `<article class="case guide" id="${k}" style="--n:c-${k}" data-m="${e(w.model)}" data-c="${e(w.category)}" data-s="${w.prompt_source}" data-t="${w.date.getTime()}">
<div class="main">
<p class="meta"><span>${e(w.label)}</span><span>${e(w.group)}</span>${w.day}</p>
<h4><a class="open" href="#${k}" data-open="${k}" aria-haspopup="dialog">${t}</a></h4>
${gist(w)}
<dl class="more"><dt>教什麼</dt><dd>${e(w.teaches)}</dd><dt>步驟</dt><dd><ol>${w.steps.map(s=>`<li>${e(s)}</li>`).join('')}</ol></dd><dt>工具</dt><dd>${e(w.tools.join('、'))}</dd><dt>來源註記</dt><dd>${e(w.note)}。</dd><dt>關於貼文</dt><dd>${e(w.process)}</dd></dl>
${stats(w)}
<pre id="p-${k}">${e(w.prompt)}</pre>
<div class="foot"><b class="badge ${w.prompt_source}">${BADGE[w.prompt_source]}</b><p class="by" title="${a}"><a href="${u}" target="_blank" rel="noopener">${a}</a></p><button class="btn copy" type="button" data-copy="${k}" aria-label="複製 ${t} 的提示詞"><span>複製提示詞</span></button></div>
</div>
</article>`;
};
const row=base=>w=>{
  const k=w.id,t=e(w.title);
  const orig=w.prompt_source==='rewritten'?` <a href="${e(w.prompt_url)}" target="_blank" rel="noopener">${w.prompt_url.includes('github.com')?'在 GitHub ':''}讀作者原文</a>`:'';
  const pic=w.img?`<img src="${base}thumbs/${w.img}" width="80" height="45" alt="" loading="lazy" decoding="async">`:guide(w)?'':'<span class="nopic" aria-hidden="true"></span>';
  return `<tr class="row" role="row" data-id="${k}" data-m="${e(w.model)}" data-c="${e(w.category)}" data-s="${w.prompt_source}">`+
    `<th role="rowheader" scope="row" class="c-title"><a href="#${k}" data-open="${k}" aria-haspopup="dialog">${pic}${t}</a></th>`+
    `<td role="cell" class="c-date">${w.day}</td><td role="cell" class="c-model">${e(w.label)}</td><td role="cell" class="c-cat">${e(w.category)}</td>`+
    `<td role="cell" class="c-how">${guide(w)?gist(w):e(w.process)}</td><td role="cell" class="c-src"><span>${BADGE[w.prompt_source]}</span>${orig}</td>`+
    `<td role="cell" class="c-by"><a title="${e(w.author)}" href="${e(w.url)}" target="_blank" rel="noopener">${e(w.author)}</a>${stats(w)}</td>`+
    `<td role="cell" class="do"><button type="button" data-copy="${k}" aria-label="複製 ${t} 的提示詞"><span>複製</span></button>`+
    `<button type="button" data-open="${k}" aria-label="看全文：${t} 的提示詞">看全文</button></td></tr>`;
};
// 這一頁的教學全在教學類就用它的名稱，有放在其他分類的就寫「教學」
const guideName=own=>own.filter(guide).every(w=>w.category===home)?home:'教學';
// 作品一格一格排在前面，教學依主題分組放在後面；網格和列表都照這個順序
const packs=own=>{const m=new Map;for(const w of own.filter(guide)){m.has(w.group)?m.get(w.group).push(w):m.set(w.group,[w])}return [...m.values()]};
const cards=(base,own,here)=>{
  const main=own.filter(w=>!guide(w)),g=packs(own),i=w=>groups.indexOf(w.group)+1;
  return (main.length?`<div class="grid" data-pack>\n${main.map(card(base)).join('\n')}\n</div>\n`:'')+(g.length?`<section class="guides" data-pack aria-labelledby="g-0">
<div class="g-top"><h2 id="g-0">${e(guideName(own))}</h2>${g.length>3?`<details class="jump"><summary><span class="j-name">主題</span><span class="j-now">選擇主題</span></summary><nav aria-label="教學主題">${g.map(ws=>`<a href="#g-${i(ws[0])}">${e(ws[0].group)}<i>${ws.length}</i></a>`).join('')}</nav></details>`:''}</div>
${g.map(ws=>`<section data-pack aria-labelledby="g-${i(ws[0])}">
<h3 id="g-${i(ws[0])}">${e(ws[0].group)}<i>${ws.length}</i></h3>
<div class="grid">
${ws.map(lesson).join('\n')}
</div>
</section>`).join('\n')}
</section>`:'');
};
const rows=(base,own)=>{const main=own.filter(w=>!guide(w));return (main.length?`<tbody role="rowgroup" data-pack>\n${main.map(row(base)).join('\n')}\n</tbody>`:'')+
  packs(own).map(ws=>`<tbody role="rowgroup" data-pack>\n<tr class="sec" role="row"><th role="rowheader" scope="rowgroup" colspan="8">${e(guideName(own))}：${e(ws[0].group)}</th></tr>\n${ws.map(row(base)).join('\n')}\n</tbody>`).join('')};
const FIELD={m:'model',c:'category',s:'prompt_source'};
const filters=(own,skip)=>[['分類','c',cats.map(c=>[c,c])],['AI 工具','m',used.map(m=>[m,m])],['提示詞','s',[['rewritten','作者公開'],['derived','推導']]]].filter(([,k])=>FIELD[k]!==skip).map(([label,key,opts])=>
  {
  const all=[['','全部'],...opts.filter(([v])=>count(FIELD[key],v,own))].map(([v,t])=>[e(v),e(t),v?count(FIELD[key],v,own):own.length]);
  // 按鈕給電腦用，下拉選單給手機用，兩個共用同一份篩選
  return `<div class="group" role="group" aria-label="${label}"><span>${label}</span><div>`+all.map(([v,t,c])=>
    `<button type="button" data-k="${key}" data-v="${v}" aria-pressed="${!v}">${t}<i>${c}</i></button>`).join('')+'</div>'+
    `<label class="drop"><span class="d-name">${label}</span><b class="d-now" aria-hidden="true">全部</b><select data-k="${key}" autocomplete="off">${all.map(([v,t,c])=>`<option value="${v}">${t}（${c}）</option>`).join('')}</select></label></div>`;
}).join('');

// ---------- 常見問題：頁面和結構化資料用同一份 ----------
const faq=[
  ['這一頁收了什麼？',`收了 ${n} 件在 ${sites} 上分享的 AI 案例，用到的 AI 有 ${modelLine}。分類有${catLine}。每件都有原貼文連結和一份可以複製的提示詞。`],
  ['這些提示詞是作者的原文嗎？',`不是。有 ${nr} 件的作者公開了提示詞，這裡放的是照原結構改寫的版本，並附上原文連結，用上方的「作者公開」可以只看這些。其餘 ${nd} 件是從影片和貼文推導的。每張卡片都有標示。`],
  ['直接貼上就能得到一樣的結果嗎？','不保證。這裡的提示詞都還沒有實際跑過，適合當成起點，再依自己的需求修改。'],
  ['哪個 AI 做得比較好？','這一頁沒有評比。每件作品的題目、提示詞和製作時間都不同，不能直接拿來比較。'],
  ['作品日期是什麼日期？','是作者發布那則貼文的日期，換算成台灣時間，不是開始製作或使用的日期。'],
  ...(guides.length?[['教學和作品有什麼不同？',`教學收的是教做法的貼文，共 ${guides.length} 件，依主題分組，整理出教什麼、步驟、工具和提示詞。只有文字，不放縮圖。${guideCats.map(c=>`「${c}」有 ${guides.filter(w=>w.category===c).length} 件`).join('，')}。其他的是作品和應用案例。`]]:[]),
  ['影片在哪裡看？',`點縮圖或作者名稱，會開啟作者在 ${sites} 的原貼文，影片在那裡播放。縮圖是貼文影片裡的一個畫面${stills?'，沒有影片的則用貼文裡的圖片':''}${texts?`。有 ${texts} 件是純文字貼文，縮圖的位置改放一句介紹`:''}`+(off.length?`。另外有 ${off.length} 件的畫面含有作者本人、他人的圖片或商標、看不清楚，或是沒有合適的畫面，所以不放縮圖。`:'。')],
];
const noThumb=off.length?and(off.map(w=>`「${w.title}」`)).replace(' 和 ','和')+'的畫面含有作者本人、他人的圖片或商標、看不清楚，或是沒有合適的畫面，所以不放縮圖。':'';

// 貼文數據的說明
const longDate=d=>{const [y,m,x]=d.split('-').map(Number);return `${y} 年 ${m} 月 ${x} 日`};
const statNote=own=>{  // 只寫這一頁的案例：哪幾天讀的、哪個平台少了什麼
  const read=[...new Set(own.filter(w=>w.stats).map(w=>w.stats.date))].sort();if(!read.length)return '';
  const from=Object.keys(POST).map(s=>[s,own.filter(w=>w.site===s&&w.stats)]).filter(x=>x[1].length);
  const a=read[0],b=read.at(-1),end=a.slice(0,4)===b.slice(0,4)?longDate(b).slice(7):longDate(b),days=longDate(a)+(read.length>2?`到 ${end}之間`:read.length>1?`和 ${end}`:'');
  const hides=from.flatMap(([s,l])=>{const k=Object.keys(STAT).filter(k=>!l.some(w=>w.stats[k]!==undefined)).map(k=>STAT[k]);return k.length?[`${s} 的頁面沒有顯示${and(k).replace(' 和 ','和')}`]:[]});
  const rough=from.filter(([,l])=>l.some(w=>Object.values(w.stats).some(v=>/K$/.test(v)))).map(x=>x[0]);
  return `眼睛是瀏覽，也就是貼文被看到的次數，不是影片播放次數；愛心是讚，對話框是留言，書籤是收藏。數字是 ${days}從公開的貼文頁面讀到的，${read.length>1?'每件的讀取日期寫在全文裡，':''}之後不會自動更新。${rough.length?`${and(rough)} 上千的數字只有概數。`:''}${hides.length?hides.join('，')+'；':''}沒有顯示的數字就不列。`};

// ---------- 結構化資料 ----------
// 發布時間要有時分秒和時區，作者要有個人頁網址，少了 Search Console 會提醒
const stamp=d=>new Date(d.getTime()+8*36e5).toISOString().slice(0,19)+'+08:00';  // 台灣時間，日期和頁面上的一樣
const poster=w=>({'@type':organizations.includes(w.author)?'Organization':'Person',name:w.author,url:w.site==='X'?'https://x.com/'+w.author.slice(1):'https://www.threads.com/'+w.author});
const itemList=own=>({'@type':'ItemList',numberOfItems:own.length,itemListElement:own.map((w,i)=>({'@type':'ListItem',position:i+1,item:{'@type':'CreativeWork',name:w.title,genre:w.category,url:w.url,...(guide(w)?{abstract:w.teaches}:{}),
  subjectOf:{'@type':'SocialMediaPosting',url:w.url,datePublished:stamp(w.date),author:poster(w)},
  creator:w.maker?{'@type':'Person',name:w.maker}:poster(w)}}))});
const ldjson=graph=>JSON.stringify({'@context':'https://schema.org','@graph':graph},null,1).replace(/</g,'\\u003c');

// ---------- 頁面 ----------
const fillIn=(s,put)=>s.replace(/\{\{([A-Z0-9_]+)\}\}/g,(all,k)=>k in put?put[k]:stop([`版型裡的 ${all} 沒有對應的內容`]));
const tpl=f=>readFileSync(at('src',f),'utf8'),shell=tpl('template.html'),homeAbout=tpl('home.html'),topicAbout=tpl('topic.html');
const nav=(base,here)=>topics.length?'<nav class="topics" aria-label="主題"><h2>依主題看</h2>'+['模型','分類'].map(k=>topics.some(t=>t.kind===k)?`<div><span>${k==='模型'?'AI 工具':k}</span>${topics.filter(t=>t.kind===k).map(t=>`<a href="${base}${t.slug}/"${t===here?' aria-current="page"':''}>${e(t.label)}</a>`).join('')}</div>`:'').join('')+'</nav>':'';
const render=({base='',url,own,skip,here,date,graph,...rest})=>fillIn(shell,{TITLE:e(site.title),HOME:site.url,URL:url,LD:ldjson(graph),FILTERS:filters(own,skip),CARDS:cards(base,own,here),ROWS:rows(base,own),
  N:own.length,TOPICS:nav(base,here),UPDATED:date,UPDATED_TW:longDate(date),CRUMB:'',LEAD:'',INK:'',...rest});
const pages=[];

// 首頁
pages.push({path:'',date:updated,html:render({INK:tpl('ink.html'),url:site.url,own:list,date:updated,H1:e(site.title),PAGETITLE:e(site.search_title||site.title),DESC:e(desc),
  ABOUT:fillIn(homeAbout,{STATS:list.some(w=>w.stats)?`<li><b>貼文數據：</b>${e(statNote(list))}</li>`:'',N:n,NR:nr,ND:nd,NOTHUMB:e(noThumb),MODELNAMES:e(modelNames),GUIDES:guides.length?`<li>教學的步驟是重點整理，不是全文。有些長文只讀了一部分，會寫在來源註記。</li>`:'',SITES:sites,TEXTS:texts?`有 ${texts} 件是純文字貼文，縮圖的位置改放一句介紹。`:'',MODELLINE:e(modelLine),CATLINE:e(catLine),FAQ:faq.map(([q,a])=>`<h3>${e(q)}</h3><p>${e(a)}</p>`).join('')}),
  graph:[{'@type':'CollectionPage',url:site.url,name:site.title,description:desc,inLanguage:'zh-Hant-TW',dateModified:updated,about:named.map(m=>({'@type':'Thing',name:models[m].name})),mainEntity:itemList(list)},
    {'@type':'FAQPage',inLanguage:'zh-Hant-TW',mainEntity:faq.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}]})});

// 主題頁
for(const t of topics){
  const own=list.filter(w=>w[t.field]===t.key),url=`${site.url}${t.slug}/`,date=changed(t),m=own.length,r=count('prompt_source','rewritten',own);
  const plain=s=>s.replaceAll('{n}',m),name=id=>works.find(w=>w.id===id).title;
  const link=id=>`<a href="${own.some(w=>w.id===id)?'':'../'}#${id}">${e(name(id))}</a>`,rich=s=>e(plain(s)).replace(/\[\[([\w-]+)\]\]/g,(x,id)=>link(id));
  const spread=t.kind==='模型'?'分類有'+cats.filter(c=>count('category',c,own)).map(c=>`${c} ${count('category',c,own)} 件`).join('、'):'用到的 AI 有 '+used.filter(k=>count('model',k,own)).map(k=>`${models[k].name}（${count('model',k,own)} 件）`).join('、');
  const about=t.start.map(([id])=>name(id)),say=`${plain(t.lead)}例如${about.map(x=>`「${x}」`).join('')}，都附原貼文連結。`;
  pages.push({path:t.slug+'/',date,html:render({base:'../',url,own,skip:t.field,here:t,date,H1:e(t.h1),PAGETITLE:e(`${t.h1}：${m} 件案例和做法`),DESC:e(say),
    CRUMB:`<nav class="crumb" aria-label="目前位置"><a href="../">${e(site.title)}</a><i aria-hidden="true">/</i><span aria-current="page">${e(t.label)}</span></nav>`,LEAD:`<p class="lead">${e(plain(t.lead))}</p>`,
    ABOUT:fillIn(topicAbout,{BASE:'../',STATS:own.some(w=>w.stats)?`<p>貼文數據：${e(statNote(own))}</p>`:'',N:m,INTRO:rich(t.intro),SPREAD:e(spread),SOURCES:r?`其中 ${r} 件的提示詞由作者公開後改寫${m>r?`，${m-r} 件是推導的`:''}。`:'提示詞都是推導的。',
      POINTS:t.points.map(([a,b])=>`<li><b>${e(a)}：</b>${rich(b)}</li>`).join('\n'),START:t.start.map(([id,why])=>`<li>${link(id)}：${rich(why)}</li>`).join('\n')}),
    graph:[{'@type':'CollectionPage',url,name:t.h1,description:say,inLanguage:'zh-Hant-TW',dateModified:date,isPartOf:{'@type':'CollectionPage',url:site.url,name:site.title},about:{'@type':'Thing',name:t.label},mainEntity:itemList(own)},
      {'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:site.title,item:site.url},{'@type':'ListItem',position:2,name:t.label,item:url}]}]})});
}

// ---------- 寫出 ----------
const out=at('dist');rmSync(out,{recursive:true,force:true});mkdirSync(join(out,'thumbs'),{recursive:true});
for(const p of pages){mkdirSync(join(out,p.path),{recursive:true});writeFileSync(join(out,p.path,'index.html'),p.html)}
writeFileSync(join(out,'.nojekyll'),'');
cpSync(at('src/og.png'),join(out,'og.png'));
cpSync(at('src/ink'),join(out,'ink'),{recursive:true});  // 首頁的水墨背景
writeFileSync(join(out,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p=>`<url><loc>${site.url}${p.path}</loc><lastmod>${p.date}</lastmod></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(out,'llms.txt'),`# ${site.title}\n\n> ${desc}\n\n提示詞分成兩種：作者公開後改寫的 ${nr} 件，從影片和貼文推導的 ${nd} 件。都還沒有實際跑過。最後更新：${updated}。\n\n`+
  (topics.length?'## 主題頁\n\n'+topics.map(t=>`- [${t.h1}](${site.url}${t.slug}/): ${t.lead.replaceAll('{n}',count(t.field,t.key))}`).join('\n')+'\n\n':'')+
  cats.map(c=>`## ${c}\n\n`+list.filter(w=>w.category===c).map(w=>`- [${w.title}](${site.url}#${w.id}): ${w.label}，${w.author}，${w.iso}，${BADGE[w.prompt_source]}。${guide(w)?`${w.group}。${w.teaches}`:w.process}`).join('\n')).join('\n\n')+'\n');
for(const w of list)if(w.img)cpSync(at('thumbs',w.img),join(out,'thumbs',w.img));
for(const x of note)console.warn('提醒：'+x);
console.log(`完成：${n} 件作品（${modelLine}），${topics.length} 個主題頁，最後更新 ${updated}，輸出在 dist/`);
