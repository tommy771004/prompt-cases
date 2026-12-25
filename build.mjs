// 產生整個網站：node build.mjs
// 只需要改 data/works.json 和放縮圖到 thumbs/，其他內容都由這支程式產生到 dist/。不需要安裝任何套件。
import {readFileSync,writeFileSync,existsSync,mkdirSync,rmSync,cpSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';

const root=dirname(fileURLToPath(import.meta.url)),at=(...p)=>join(root,...p);
const stop=list=>{console.error(`\n資料有 ${list.length} 個問題，網站沒有更新：\n`+list.map(x=>'- '+x).join('\n')+'\n');process.exit(1)};

// ---------- 讀資料 ----------
let data;
try{data=JSON.parse(readFileSync(at('data/works.json'),'utf8'))}catch(e){stop(['data/works.json 不是正確的 JSON，常見原因是少了逗號或引號：'+e.message])}
const {site={},models={},organizations=[],works=[]}=data;

// ---------- 檢查 ----------
const bad=[],note=[],seen={id:new Map,url:new Map,prompt:new Map};
const EXT=['webp','jpg','png'],thumb=id=>EXT.map(x=>`${id}.${x}`).find(f=>existsSync(at('thumbs',f)));
const text=v=>typeof v==='string'&&v.trim()!=='';
const posted=w=>new Date(Number((BigInt(w.url.split('/').pop())>>22n)+1288834974657n));  // X 貼文編號裡就有發布時間
if(!text(site.title))bad.push('site.title 沒有填網站標題');
if(!/^https:\/\/[a-z0-9.-]+\/([\w.-]+\/)*$/i.test(site.url??''))bad.push('site.url 要是 https 開頭、斜線結尾的網址');
if(!Array.isArray(works)||!works.length)bad.push('works 裡沒有任何作品');
else works.forEach((w,i)=>{
  const who=`第 ${i+1} 件「${w.title||w.id||'未命名'}」`,no=m=>bad.push(`${who}：${m}`);
  for(const [k,n] of Object.entries({id:'代號 id',title:'名稱 title',category:'分類 category',model:'模型 model',author:'作者 author',url:'X 連結 url',process:'製作過程 process',prompt:'提示詞 prompt'}))if(!text(w[k]))no(`缺少 ${n}`);
  if(text(w.id)&&!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(w.id))no('id 只能用小寫英文、數字和連字號');
  if(text(w.author)&&!/^@\w+$/.test(w.author))no('author 要寫成 @帳號');
  if(w.maker!==undefined&&!/^@\w+$/.test(w.maker))no('maker 要寫成 @帳號');
  if(text(w.model)&&!models[w.model])no(`模型「${w.model}」不在 models 清單，請先加進去`);
  if(text(w.url)){
    if(!/^https:\/\/x\.com\/\w+\/status\/\d{15,20}$/.test(w.url))no('url 要是 https://x.com/帳號/status/編號，後面不要有其他東西');
    else{const d=posted(w);if(d<new Date('2010-11-05')||d>new Date(Date.now()+864e5))no('從連結算出來的貼文日期不合理，請檢查編號')}
  }
  if(!['rewritten','derived'].includes(w.prompt_source))no('prompt_source 要填 rewritten（作者公開，改寫版）或 derived（推導）');
  if(w.prompt_source==='rewritten'&&!/^https:\/\/\S+$/.test(w.prompt_url??''))no('作者公開的提示詞要附原文連結 prompt_url');
  if(text(w.prompt)&&w.prompt.trim().length<60)no('提示詞太短，看起來不完整');
  if(text(w.id)&&!thumb(w.id)&&!text(w.no_thumb))no(`找不到縮圖 thumbs/${w.id}.webp（也可以用 jpg、png）；真的不放圖就填 no_thumb 寫原因`);
  if(thumb(w.id)&&w.no_thumb)no('寫了 no_thumb 卻有縮圖，請留一個');
  for(const k of ['id','url','prompt'])if(text(w[k])){const v=w[k].trim().toLowerCase(),b=seen[k].get(v);if(b)no(`${{id:'id',url:'X 連結',prompt:'提示詞'}[k]} 和「${b}」重複`);else seen[k].set(v,w.title||w.id)}
});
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
const count=(k,v)=>works.filter(w=>w[k]===v).length;
// 最後更新日＝資料、版型、縮圖或程式最後一次 commit 的日期（台灣時間）；沒有 git 紀錄時用今天
const updated=process.env.UPDATED||(()=>{try{return execFileSync('git',['log','-1','--format=%cd','--date=format-local:%Y-%m-%d','--','data','src','thumbs','build.mjs'],{cwd:root,env:{...process.env,TZ:'Asia/Taipei'},stdio:['ignore','pipe','ignore']}).toString().trim()}catch{return ''}})()||taipei(new Date);

// ---------- 整理 ----------
const list=works.map(w=>({...w,date:posted(w),img:thumb(w.id)})).sort((a,b)=>b.date-a.date);
for(const w of list){w.iso=taipei(w.date);w.day=`<time datetime="${w.iso}">${slash(w.iso)}</time>`;w.label=w.model+(w.variant?' '+w.variant:'')}
const cats=[...new Set(works.map(w=>w.category))],used=Object.keys(models).filter(m=>count('model',m));
const BADGE={rewritten:'作者公開，改寫版',derived:'推導，非作者原文'};
const n=list.length,nr=count('prompt_source','rewritten'),nd=n-nr,off=works.filter(w=>w.no_thumb);
const and=a=>a.length<2?a.join(''):a.slice(0,-1).join('、')+' 和 '+a.at(-1);
const modelNames=and(used.map(m=>models[m].name)),modelLine=used.map(m=>`${models[m].name}（${count('model',m)} 件）`).join('、'),catLine=cats.map(c=>`${c} ${count('category',c)} 件`).join('、');
const desc=`${n} 件用 ${modelNames} 做的作品，每件附 X 原貼文連結和可以複製的繁體中文提示詞。`;

// ---------- 卡片、列表、篩選 ----------
const PLAY='<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M5 3.2v9.6L12.6 8z" fill="currentColor"/></svg>';
const card=(w,i)=>{
  const k=w.id,t=e(w.title),a=e(w.author),u=e(w.url),who=a+(w.maker?`，${w.maker} 製作`:'');
  let pic='<span class="nopic">這件不放縮圖</span>';
  if(w.img){const [x,y]=size(at('thumbs',w.img));pic=`<img src="thumbs/${w.img}" width="${x}" height="${y}" alt="${t} 的影片畫面，作者 ${a}"${i<3?'':' loading=lazy'} decoding="async">`}
  return `<article class="case" id="${k}" style="--n:c-${k}" data-m="${e(w.model)}" data-c="${e(w.category)}" data-s="${w.prompt_source}" data-t="${w.date.getTime()}">
<a class="thumb" href="${u}" target="_blank" rel="noopener">${pic}<span class="play">${PLAY}在 X 看影片</span></a>
<div class="main">
<p class="meta"><span>${e(w.label)}</span><span>${e(w.category)}</span>${w.day}</p>
<h2><a class="open" href="#${k}" data-open="${k}" aria-haspopup="dialog">${t}</a></h2>
<b class="badge ${w.prompt_source}">${BADGE[w.prompt_source]}</b>
<pre id="p-${k}">${e(w.prompt)}</pre>
<div class="foot"><p class="by" title="${who}"><a href="${u}" target="_blank" rel="noopener">${a}</a>${who.slice(a.length)}</p><button class="btn copy" type="button" data-copy="${k}" aria-label="複製 ${t} 的提示詞"><span>複製</span></button></div>
</div>
</article>`;
};
const row=w=>{
  const k=w.id,t=e(w.title);
  const orig=w.prompt_source==='rewritten'?` <a href="${e(w.prompt_url)}" target="_blank" rel="noopener">${w.prompt_url.includes('github.com')?'在 GitHub ':''}讀作者原文</a>`:'';
  const pic=w.img?`<img src="thumbs/${w.img}" width="80" height="45" alt="" loading="lazy" decoding="async">`:'<span class="nopic" aria-hidden="true"></span>';
  return `<tr class="row" role="row" data-id="${k}" data-m="${e(w.model)}" data-c="${e(w.category)}" data-s="${w.prompt_source}">`+
    `<th role="rowheader" scope="row" class="c-title"><a href="#${k}" data-open="${k}" aria-haspopup="dialog">${pic}${t}</a></th>`+
    `<td role="cell" class="c-date">${w.day}</td><td role="cell" class="c-model">${e(w.label)}</td><td role="cell" class="c-cat">${e(w.category)}</td>`+
    `<td role="cell" class="c-by"><a title="${e(w.author)}" href="${e(w.url)}" target="_blank" rel="noopener">${e(w.author)}</a></td><td role="cell" class="c-how">${e(w.process)}</td>`+
    `<td role="cell" class="c-src">${BADGE[w.prompt_source]}${orig}</td>`+
    `<td role="cell" class="do"><button type="button" data-copy="${k}" aria-label="複製 ${t} 的提示詞"><span>複製</span></button>`+
    `<button type="button" data-open="${k}" aria-label="看全文：${t} 的提示詞">看全文</button></td></tr>`;
};
const FIELD={m:'model',c:'category',s:'prompt_source'};
const group=(label,key,opts)=>`<div class="group" role="group" aria-label="${label}"><span>${label}</span><div>`+[['','全部'],...opts].map(([v,t])=>
  `<button type="button" data-k="${key}" data-v="${e(v)}" aria-pressed="${!v}">${e(t)}<i>${v?count(FIELD[key],v):n}</i></button>`).join('')+'</div></div>';
const filters=group('分類','c',cats.map(c=>[c,c]))+group('模型','m',used.map(m=>[m,m]))+group('提示詞','s',[['rewritten','作者公開'],['derived','推導']].filter(([v])=>count('prompt_source',v)));

// ---------- 常見問題：頁面和結構化資料用同一份 ----------
const faq=[
  ['這一頁收了什麼？',`收了 ${n} 件在 X 上附影片的 AI 作品，使用的模型有 ${modelLine}。分類有${catLine}。每件都有原貼文連結和一份可以複製的提示詞。`],
  ['這些提示詞是作者的原文嗎？',`不是。有 ${nr} 件的作者公開了提示詞，這裡放的是照原結構改寫的版本，並附上原文連結，用上方的「作者公開」可以只看這些。其餘 ${nd} 件是從影片和貼文推導的。每張卡片都有標示。`],
  ['直接貼上就能做出一樣的作品嗎？','不保證。這裡的提示詞都還沒有實際跑過，適合當成起點，再依自己的需求修改。'],
  ['哪個模型做得比較好？','這一頁沒有評比。每件作品的題目、提示詞和製作時間都不同，不能直接拿來比較模型。'],
  ['作品日期是什麼日期？','是作者在 X 發布那則貼文的日期，換算成台灣時間，不是作品開始製作的日期。'],
  ['影片在哪裡看？','點縮圖或作者名稱旁的連結，會開啟作者在 X 的原貼文，影片在那裡播放。縮圖是貼文影片裡的一個畫面'+(off.length?`，有 ${off.length} 件的畫面含有他人的圖片或掃描資料，所以不放縮圖。`:'。')],
];
const noThumb=off.length?and(off.map(w=>`「${w.title}」`)).replace(' 和 ','和')+'的畫面含有他人的圖片或掃描資料，所以不放縮圖。':'';

// ---------- 結構化資料 ----------
const person=a=>({'@type':organizations.includes(a)?'Organization':'Person',name:a});
const ld={'@context':'https://schema.org','@graph':[
  {'@type':'CollectionPage',url:site.url,name:site.title,description:desc,inLanguage:'zh-Hant-TW',dateModified:updated,about:used.map(m=>({'@type':'Thing',name:models[m].name})),
   mainEntity:{'@type':'ItemList',numberOfItems:n,itemListElement:list.map((w,i)=>({'@type':'ListItem',position:i+1,item:{'@type':'CreativeWork',name:w.title,genre:w.category,url:w.url,
     subjectOf:{'@type':'SocialMediaPosting',url:w.url,datePublished:w.iso,author:person(w.author)},
     creator:w.maker?{'@type':'Person',name:w.maker}:{...person(w.author),url:'https://x.com/'+w.author.slice(1)}}}))}},
  {'@type':'FAQPage',inLanguage:'zh-Hant-TW',mainEntity:faq.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}]};

// ---------- 寫出 ----------
const put={TITLE:e(site.title),URL:site.url,DESC:e(desc),LD:JSON.stringify(ld,null,1).replace(/</g,'\\u003c'),FILTERS:filters,CARDS:list.map(card).join('\n'),ROWS:list.map(row).join('\n'),
  N:n,NR:nr,ND:nd,NOTHUMB:e(noThumb),MODELNAMES:e(modelNames),MODELLINE:e(modelLine),CATLINE:e(catLine),FAQ:faq.map(([q,a])=>`<h3>${e(q)}</h3><p>${e(a)}</p>`).join(''),
  UPDATED:updated,UPDATED_TW:updated.split('-').map(Number).join('|').replace('|',' 年 ').replace('|',' 月 ')+' 日'};
const page=readFileSync(at('src/template.html'),'utf8').replace(/\{\{([A-Z_]+)\}\}/g,(all,k)=>k in put?put[k]:stop([`版型裡的 ${all} 沒有對應的內容`]));
const out=at('dist');rmSync(out,{recursive:true,force:true});mkdirSync(join(out,'thumbs'),{recursive:true});
writeFileSync(join(out,'index.html'),page);
writeFileSync(join(out,'.nojekyll'),'');
writeFileSync(join(out,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site.url}</loc><lastmod>${updated}</lastmod></url></urlset>\n`);
writeFileSync(join(out,'llms.txt'),`# ${site.title}\n\n> ${desc}\n\n提示詞分成兩種：作者公開後改寫的 ${nr} 件，從影片和貼文推導的 ${nd} 件。都還沒有實際跑過。最後更新：${updated}。\n\n`+
  cats.map(c=>`## ${c}\n\n`+list.filter(w=>w.category===c).map(w=>`- [${w.title}](${site.url}#${w.id}): ${w.label}，${w.author}，${w.iso}，${BADGE[w.prompt_source]}。${w.process}`).join('\n')).join('\n\n')+'\n');
for(const w of list)if(w.img)cpSync(at('thumbs',w.img),join(out,'thumbs',w.img));
for(const x of note)console.warn('提醒：'+x);
console.log(`完成：${n} 件作品（${modelLine}），最後更新 ${updated}，輸出在 dist/`);
