(function(){
'use strict';
const KEY='quickquote:v1', cats=['Grafica','Fotografia','Video','Web','Social Media','Altro'];
const $=s=>document.querySelector(s), id=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const emptyQuote=()=>({id:id(),number:'',date:today(),client:'',email:'',project:'',notes:'',validity:'',vat:0,discount:0,lines:[]});
const blank=()=>({schema:1,services:[],quotes:[],draft:emptyQuote(),settings:{name:'',details:'',defaultVat:0},nextNumber:1});
let state=blank(), tab='quote', historySearch='', toastTimer, storageError=false;
const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=c=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(c/100);
const inputEuro=c=>(c/100).toFixed(2).replace('.',',');
const dateLabel=d=>d?d.split('-').reverse().join('/'):'—';
const clone=x=>JSON.parse(JSON.stringify(x));
const int=(x,max=10000000000)=>Number.isInteger(x)&&x>=0&&x<=max;
const valPrice=x=>{let s=String(x).trim().replace(/\s/g,'');if(!/^\d+(?:[.,]\d{1,2})?$/.test(s))return null;const n=Math.round(Number(s.replace(',','.'))*100);return int(n)?n:null};
const numPct=x=>{const s=String(x).trim().replace(',','.'); if(s==='')return 0; const n=Number(s);return Number.isFinite(n)&&n>=0&&n<=100?Math.round(n*100)/100:null};
const optionQty=o=>o.qty??1;
const optionSummary=o=>optionQty(o)>1?`${optionQty(o)} × ${o.name}`:o.name;
const lineValue=l=>(l.price+l.options.reduce((s,o)=>s+o.price*optionQty(o),0))*l.qty;
function totals(q){let sub=q.lines.reduce((s,l)=>s+lineValue(l),0);let discount=Math.round(sub*q.discount/100);let net=sub-discount;let tax=Math.round(net*q.vat/100);return {sub,discount,net,tax,total:net+tax}}
const textOk=(s,n=10000)=>typeof s==='string'&&s.length<=n;
function validate(input){
 if(!input||input.schema!==1||!Array.isArray(input.services)||!Array.isArray(input.quotes)||!input.draft||!input.settings||!int(input.nextNumber,999999)||input.nextNumber<1)throw Error('Formato del backup non compatibile.');
 if(input.services.length>5000||input.quotes.length>10000)throw Error('Backup troppo grande.');
 const option=o=>o&&textOk(o.id,100)&&textOk(o.name,300)&&o.name.trim()&&int(o.price)&&(o.repeatable===undefined||typeof o.repeatable==='boolean')&&(o.qty===undefined||(int(o.qty,9999)&&o.qty>0));
 const line=l=>l&&textOk(l.id,100)&&textOk(l.serviceId,100)&&textOk(l.name,300)&&l.name.trim()&&textOk(l.category,100)&&textOk(l.description)&&int(l.price)&&int(l.qty,9999)&&l.qty>0&&Array.isArray(l.options)&&l.options.every(option)&&(!l.options.some(o=>o.qty!==undefined)||Number.isSafeInteger(lineValue(l)));
 const quote=(q,isDraft=false)=>q&&['id','number','date','client','email','project','notes','validity'].every(k=>textOk(q[k]))&&(isDraft&&q.date===''||/^\d{4}-\d\d-\d\d$/.test(q.date))&&numPct(q.discount)!==null&&typeof q.discount==='number'&&numPct(q.vat)!==null&&typeof q.vat==='number'&&Array.isArray(q.lines)&&q.lines.every(line)&&(!q.provider||(textOk(q.provider.name,300)&&textOk(q.provider.details)));
 if(!input.services.every(s=>s&&textOk(s.id,100)&&textOk(s.name,300)&&s.name.trim()&&cats.includes(s.category)&&textOk(s.description)&&int(s.price)&&Array.isArray(s.options)&&s.options.every(option)&&(s.archived===undefined||typeof s.archived==='boolean')&&(s.catalogArchivalOptOut===undefined||typeof s.catalogArchivalOptOut==='boolean'))||!input.quotes.every(q=>quote(q))||!quote(input.draft,true)||!textOk(input.settings.name,300)||!textOk(input.settings.details)||numPct(input.settings.defaultVat)===null||typeof input.settings.defaultVat!=='number')throw Error('Dati del backup non validi.');
 if(new Set(input.services.map(s=>s.id)).size!==input.services.length||new Set(input.quotes.map(q=>q.id)).size!==input.quotes.length)throw Error('Identificativi duplicati nel backup.');
 return clone(input);
}
try{const raw=localStorage.getItem(KEY);if(raw)state=validate(JSON.parse(raw));}
catch(e){storageError=true;console.warn('Marini Alberto: dati non letti',e)}
function persist(){if(storageError){notify('Archivio locale non disponibile. Esporta un backup prima di continuare.');return false}try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch(e){notify('Memoria locale non disponibile. Esporta il backup.');return false}}
function notify(t){const el=$('#toast');el.textContent=t;el.style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.style.display='none',3600)}
const btn=(a,t,kind='secondary',extra='')=>`<button type="button" class="btn ${kind}" data-action="${a}" ${extra}>${t}</button>`;
const field=(label,key,value='',type='text',extra='')=>`<label class="field">${label}<input type="${type}" name="${key}" value="${h(value)}" ${extra}></label>`;
const area=(label,key,value='',extra='')=>`<label class="field">${label}<textarea name="${key}" ${extra}>${h(value)}</textarea></label>`;
const header=(ey,title,sub,action='')=>`<div class="heading"><div><div class="eyebrow">${ey}</div><h1>${title}</h1><p class="subtitle">${sub}</p></div>${action}</div>`;
const empty=(glyph,title,description,action='')=>`<div class="empty"><div class="glyph">${glyph}</div><h2>${title}</h2><p>${description}</p>${action}</div>`;
function newDraft(){state.draft=emptyQuote();state.draft.vat=state.settings.defaultVat;persist()}
function hasDraft(){const q=state.draft;return q.client||q.email||q.project||q.notes||q.lines.length}
function render(){
 document.querySelectorAll('[data-tab]').forEach(x=>{if(x.dataset.tab===tab)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current')});
 const main=$('#main');const dock=$('#quoteDock');dock.hidden=tab!=='quote';document.body.classList.toggle('has-dock',tab==='quote');dock.innerHTML=tab==='quote'?'<div><div class="dock-label">Totale preventivo</div><strong id="dockTotal">'+money(totals(state.draft).total)+'</strong></div>'+btn('save-quote','Salva','secondary')+btn('pdf','PDF','primary'):'';main.innerHTML=(storageError?'<div class="notice error">Non sono riuscito a leggere l’archivio. I dati precedenti non verranno sovrascritti. Esporta o ripristina un backup dalle impostazioni.</div>':'')+(tab==='quote'?renderQuote():tab==='history'?renderHistory():renderCatalog());
}
function renderQuote(){
 const q=state.draft,t=totals(q);
 return header('CREA / CONDIVIDI',q.number?`Preventivo ${h(q.number)}`:'Nuovo preventivo','Dal listino al cliente, in pochi tocchi.',btn('reset','＋ Nuovo','outline'))+
 `<div class="hero"><div class="eyebrow">Importo totale</div><strong id="heroTotal">${money(t.total)}</strong><div class="subrow"><span id="heroLineCount">${q.lines.length} ${q.lines.length===1?'voce':'voci'} nel preventivo</span><span class="accent">${q.number?'BOZZA MODIFICABILE':'NUOVA BOZZA'}</span></div></div>
 <div class="grid"><div>
 <section class="card"><div class="cardhead"><h2><span class="num">01</span> Cliente</h2><span class="pill">Bozza</span></div><div class="split">${field('Nome o azienda','client',q.client,'text','data-draft autocomplete="organization" placeholder="Es. Studio Rossi" maxlength="300"')}${field('Data','date',q.date,'date','data-draft required')}</div>${field('Email (facoltativa)','email',q.email,'email','data-draft placeholder="cliente@email.it"')}${field('Titolo lavoro','project',q.project,'text','data-draft placeholder="Es. Identità visiva" maxlength="300"')}</section>
 <section class="card"><div class="cardhead"><h2><span class="num">02</span> Servizi</h2>${btn('pick','＋ Aggiungi','secondary')}</div>
 ${q.lines.length?q.lines.map((l,i)=>`<div class="line"><div class="row"><button class="service-row" data-action="edit-line" data-id="${h(l.id)}">${categoryIcon(l.category)}<div class="body"><h3>${h(l.name)}</h3><div class="line-sub">${l.qty} × ${money(l.price)}${l.options.length?' · '+l.options.map(o=>h(optionSummary(o))).join(', '):''}</div></div><div class="money">${money(lineValue(l))}</div></button><button type="button" class="subtle" aria-label="Rimuovi ${h(l.name)}" data-action="remove-line" data-id="${h(l.id)}">✕</button></div></div>`).join(''):empty('▤','Nessun servizio aggiunto','Seleziona un servizio dal listino oppure inserisci una voce libera.',btn('pick','Scegli servizio','primary'))}
 <div class="actions quote-service-actions">${btn('custom','＋ Voce libera','outline')}${btn('import-brief','Importa richiesta','secondary')}</div></section>
 <section class="card"><div class="cardhead"><h2><span class="num">03</span> Condizioni</h2></div><div class="split">${field('Sconto %','discount',q.discount,'number','data-draft inputmode="decimal" min="0" max="100" step="0.01"')}${field('IVA %','vat',q.vat,'number','data-draft inputmode="decimal" min="0" max="100" step="0.01"')}</div>${field('Validità (facoltativa)','validity',q.validity,'text','data-draft placeholder="Es. 30 giorni"')}${area('Note e condizioni','notes',q.notes,'data-draft placeholder="Tempi, consegna, pagamento..."')}<p class="footnote">Sconto e IVA sono configurabili. Verifica le aliquote e le condizioni applicabili prima di inviare.</p></section>
 </div><aside><section class="card"><div class="cardhead"><h2>Riepilogo</h2><span class="pill green">€ EUR</span></div><div id="totalBox" class="total-table">${renderTotals(t)}</div><div class="sticky-actions">${btn('save-quote','Salva','secondary')}${btn('pdf','PDF / Condividi','primary')}</div><p class="footnote">Il preventivo e il listino restano su questo dispositivo. Fai periodicamente un backup.</p></section></aside></div>`;
}
function renderTotals(t){return `<div class="row"><span>Subtotale</span><strong>${money(t.sub)}</strong></div><div class="row"><span>Sconto</span><strong>− ${money(t.discount)}</strong></div><div class="row"><span>Netto</span><strong>${money(t.net)}</strong></div><div class="row"><span>IVA</span><strong>${money(t.tax)}</strong></div><div class="row grand"><span>Totale</span><strong>${money(t.total)}</strong></div>`}
function updateTotals(){const t=totals(state.draft);if($('#heroTotal'))$('#heroTotal').textContent=money(t.total);if($('#dockTotal'))$('#dockTotal').textContent=money(t.total);if($('#totalBox'))$('#totalBox').innerHTML=renderTotals(t)}
const categoryStyles={'Grafica':'design','Fotografia':'photo','Video':'video','Web':'web','Social Media':'social','Altro':'other'};
const iconPaths={
 'Grafica':'<path d="m14 4 6 6-9 9-7 1 1-7 9-9Z"/><path d="m12 6 6 6M5 13l6 6"/>',
 'Fotografia':'<path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13.5" r="3.5"/>',
 'Video':'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
 'Web':'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
 'Social Media':'<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 9 9 0 0 1-3-.5L5 20l1.5-4A7.5 7.5 0 1 1 20 11.5Z"/><path d="M9 11.5h7M9 14.5h4"/>',
 'Altro':'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 12h18M10 12v2h4v-2"/>'
};
function categoryClass(c){return categoryStyles[c]||'other'}
function categoryIcon(c){return `<span class="service-icon cat-${categoryClass(c)}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" focusable="false">${iconPaths[c]||iconPaths.Altro}</svg></span>`}
const supplementLabel=n=>n===1?'1 supplemento':`${n} supplementi`;
const serviceLabel=n=>n===1?'1 servizio':`${n} servizi`;
const foldText=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('it').trim();
const browse={catalog:{category:'Tutti',query:'',sort:'group'},picker:{category:'Tutti',query:'',sort:'group'}};
const sortOptions=[['group','Per categoria'],['name','Nome A–Z'],['name-down','Nome Z–A'],['price-up','Prezzo crescente'],['price-down','Prezzo decrescente']];
function visibleServices(view,source=state.services){
 const query=foldText(view.query);const found=source.filter(s=>!s.archived&&(view.category==='Tutti'||s.category===view.category)&&(!query||foldText(`${s.name} ${s.category}`).includes(query)));
 const byName=(a,b)=>a.name.localeCompare(b.name,'it',{sensitivity:'base'})||a.id.localeCompare(b.id);
 if(view.sort==='price-up')found.sort((a,b)=>a.price-b.price||byName(a,b));else if(view.sort==='price-down')found.sort((a,b)=>b.price-a.price||byName(a,b));else if(view.sort==='name-down')found.sort((a,b)=>-byName(a,b));else if(view.sort==='group')found.sort((a,b)=>cats.indexOf(a.category)-cats.indexOf(b.category)||byName(a,b));else found.sort(byName);
 return found;
}
function serviceRow(s,kind){const meta=`${h(s.category)} · ${supplementLabel(s.options.length)}`;const action=kind==='picker'?'select-service':'edit-service';return `<button type="button" class="service-row browser-service cat-${categoryClass(s.category)}" data-action="${action}" data-id="${h(s.id)}" aria-label="${h(s.name+' · '+money(s.price))}">${categoryIcon(s.category)}<div class="body"><h3>${h(s.name)}</h3><p>${meta}</p></div><strong class="money">${money(s.price)}</strong></button>`;}
function serviceResult(s,kind){return kind==='picker'?serviceRow(s,kind):`<article class="card browser-card">${serviceRow(s,kind)}${s.description?`<p class="line-sub service-description">${h(s.description)}</p>`:''}</article>`}
function browserResults(kind,list,view){
 if(!list.length)return `<section class="card browser-empty">${empty('▦',state.services.some(s=>!s.archived)?'Nessun servizio trovato':'Listino vuoto',state.services.some(s=>!s.archived)?'Prova un’altra ricerca o categoria.':'Crea un servizio per riutilizzarlo nei preventivi.',state.services.some(s=>!s.archived)?'':btn('new-service','Crea servizio','primary'))}</section>`;
 if(view.sort!=='group')return `<div class="browser-list ${kind==='catalog'?'catalog-grid':''}">${list.map(s=>serviceResult(s,kind)).join('')}</div>`;
 return cats.filter(c=>list.some(s=>s.category===c)).map(c=>{const group=list.filter(s=>s.category===c);return `<section class="service-group cat-${categoryClass(c)}"><div class="group-head"><span class="group-label">${categoryIcon(c)}<h3>${h(c)}</h3></span><span class="group-count">${serviceLabel(group.length)}</span></div><div class="browser-list ${kind==='catalog'?'catalog-grid':''}">${group.map(s=>serviceResult(s,kind)).join('')}</div></section>`}).join('');
}
function browserTools(kind,view,found){return `<div class="browser-tools ${kind==='picker'?'picker-tools':''}"><div class="browse-search-row"><label class="sr-only" for="${kind}Search">Cerca servizio o categoria</label><div class="browse-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/></svg><input type="search" id="${kind}Search" placeholder="Cerca servizio o categoria…" value="${h(view.query)}" autocomplete="off" /></div></div><div class="browse-categories" aria-label="Tipologie di servizio">${['Tutti',...cats].map(c=>`<button type="button" class="browse-chip cat-${c==='Tutti'?'all':categoryClass(c)}" data-action="browse-category" data-browser="${kind}" data-id="${h(c)}" aria-pressed="${view.category===c}"><span class="category-dot" aria-hidden="true"></span><span>${c==='Tutti'?'Tutti':h(c)}</span></button>`).join('')}</div><div class="browse-sort"><div class="browse-count" id="${kind}Count" aria-live="polite">${serviceLabel(found.length)}</div><label class="sort-field" for="${kind}Sort"><span>Ordina</span><select id="${kind}Sort" aria-label="Ordina servizi">${sortOptions.map(([v,label])=>`<option value="${v}" ${view.sort===v?'selected':''}>${label}</option>`).join('')}</select></label></div></div>`;}
function renderBrowser(kind){const view=browse[kind],found=visibleServices(view);return browserTools(kind,view,found)+`<div id="${kind}Results" class="browser-results">${browserResults(kind,found,view)}</div>`;}
function updateBrowser(kind){const view=browse[kind],found=visibleServices(view);const result=$('#'+kind+'Results'),count=$('#'+kind+'Count');if(result)result.innerHTML=browserResults(kind,found,view);if(count)count.textContent=serviceLabel(found.length);document.querySelectorAll(`[data-action="browse-category"][data-browser="${kind}"]`).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===view.category)));}
function renderCatalog(){
 const active=state.services.filter(s=>!s.archived), archived=state.services.filter(s=>s.archived), extraCount=active.reduce((a,x)=>a+x.options.length,0);
 return header('CONFIGURATORE','Listino','Organizza i tuoi servizi, prezzi e supplementi.',btn('new-service','＋ Servizio','primary'))+
 `<div class="hero"><div class="eyebrow">IL TUO CATALOGO</div><strong>${active.length} <span style="font-size:1.2rem;letter-spacing:0">${active.length===1?'servizio':'servizi'}</span></strong><div class="subrow"><span>${supplementLabel(extraCount)} configurat${extraCount===1?'o':'i'}</span><span class="accent">PREZZI NETTI</span></div></div>`+renderBrowser('catalog')+(archived.length?`<details class="card archived-catalog"><summary>Servizi accorpati / archiviati (${archived.length})</summary><p class="footnote">Sono conservati nell’archivio. I preventivi precedenti mantengono le loro voci.</p>${archived.map(s=>`<div class="archived-row"><div><strong>${h(s.name)}</strong><div class="line-sub">${money(s.price)}</div></div>${btn('restore-service','Ripristina','outline',`data-id="${h(s.id)}"`)}</div>`).join('')}</details>`:'');
}
function renderHistory(){
 const found=state.quotes.filter(q=>`${q.client} ${q.project} ${q.number}`.toLowerCase().includes(historySearch.toLowerCase())).slice().sort((a,b)=>b.date.localeCompare(a.date)||b.number.localeCompare(a.number));
 return header('ARCHIVIO LOCALE','Storico','Ritrova, duplica e condividi i preventivi salvati.',btn('reset','＋ Nuovo','primary'))+
 `<div class="hero"><div class="eyebrow">PREVENTIVI SALVATI</div><strong>${state.quotes.length}</strong><div class="subrow"><span>Totale preventivato, non fatturato</span><span class="accent">${money(state.quotes.reduce((s,q)=>s+totals(q).total,0))}</span></div></div>
 <input class="search" aria-label="Cerca preventivi" id="historySearch" placeholder="Cerca cliente o numero..." value="${h(historySearch)}">
 <div class="cards-grid">${found.length?found.map(q=>`<article class="card quote-card"><div class="meta"><span class="pill">${h(q.number)}</span><span class="small">${h(dateLabel(q.date))}</span></div><div class="row"><div><h2>${h(q.client||'Cliente non specificato')}</h2><p class="line-sub">${h(q.project||'Preventivo')}</p></div><div class="money">${money(totals(q).total)}</div></div><div class="actions">${btn('open-quote','Apri','secondary',`data-id="${h(q.id)}"`)}${btn('copy-quote','Duplica','outline',`data-id="${h(q.id)}"`)}</div></article>`).join(''):`<section class="card">${empty('◷',state.quotes.length?'Nessun risultato':'Nessun preventivo salvato','I preventivi salvati compariranno in questo archivio.',btn('reset','Crea preventivo','primary'))}</section>`}</div>`;
}
const modal=$('#modal'), modalContent=$('#modalContent');
function show(title,inner){modalContent.innerHTML=`<div class="dialog-head"><h2>${h(title)}</h2><button type="button" class="close" data-action="close" aria-label="Chiudi">×</button></div>${inner}`;if(!modal.open)modal.showModal();}
function close(){briefEpoch++;briefItems=[];briefSource='';if(modal.open)modal.close();modalContent.innerHTML=''}
// Brief import: local, deterministic parsing and catalog suggestions; nothing is added without review.
let briefSource='',briefItems=[],briefEpoch=0,briefOCRLoad;
function parseBrief(text){
 const lines=String(text||'').replace(/\r\n?/g,'\n').split('\n').map(s=>s.trim()).filter(Boolean);
 const marker=/^\s*(\d{1,3})(?:[.)\-:]\s*|\s+)(\S.*)$/;
 const numbered=lines.some(line=>marker.test(line));const items=[];
 // A screenshot cursor can be read as a lone final I/l/vertical bar. Only
 // drop it after multiple explicitly numbered entries; the source stays editable.
 if(numbered&&lines.filter(line=>marker.test(line)).length>=2&&/^[Il|¦]$/.test(lines[lines.length-1]))lines.pop();
 if(numbered){for(const line of lines){const match=line.match(marker);if(match){items.push({number:Number(match[1]),text:match[2].trim()});}else if(items.length){items[items.length-1].text+=' '+line.replace(/^\s*[•◦]\s*/,'');}}}
 else for(const line of lines)items.push({number:items.length+1,text:line.replace(/^\s*[-–•◦]\s+/,'')});
 return items.filter(x=>x.text.trim());
}
function briefSuggestion(text,services=state.services){
 const t=foldText(text),active=services.filter(s=>!s.archived);const voice=/voice[\s-]*over|voce fuori campo|speakeraggio/i.test(t),date=/\b\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?\b/.test(text);
 const find=(cat,rx)=>active.find(s=>s.category===cat&&rx.test(foldText(s.name)));
 const direct=active.find(s=>{const n=foldText(s.name).replace(/\s*\([^)]*\)\s*/g,' ').replace(/\s+/g,' ').trim();return n.length>=8&&t.includes(n)});
 let service=direct,reason=direct?'Corrispondenza con il nome nel listino.':'Nessuna corrispondenza certa: scegli il servizio.';
 if(!service&&/\brecap\b/.test(t)){service=find('Video',/recap/);if(service)reason='“Recap” corrisponde a un servizio video; conferma durata, presenza e formato.';}
 if(!service&&/\bcarosell[oi]\b/.test(t)){service=find('Social Media',/carosell/);if(service)reason='Corrispondenza per “carosello”; conferma il numero di slide.';}
 if(!service&&/\breel\b|\bshort\b/.test(t)){service=find('Video',/reel.*riprese|reel prodotto/);if(service)reason='Corrispondenza per “reel”; verifica se servono riprese o solo montaggio.';}
 if(!service&&/\bintervista\b/.test(t)){service=find('Video',/intervista singola/);if(service)reason='Corrispondenza per intervista video; conferma durata e riprese.';}
 if(!service&&/\b(?:volantino|flyer)\b/.test(t)){service=find('Grafica',/volantino|flyer/);if(service)reason='Corrispondenza con volantino/flyer.';}
 if(!service&&/\b(?:locandina|manifesto)\b/.test(t)){service=find('Grafica',/locandina|manifesto/);if(service)reason='Corrispondenza con locandina/manifesto.';}
 if(!service&&/\blogo\b/.test(t)){service=find('Grafica',/restyling/.test(t)?/restyling logo/:/logo professionale|logo design/);if(service)reason='Corrispondenza con richiesta logo; conferma il tipo di lavorazione.';}
 if(!service&&/\b(?:wordpress|landing page)\b/.test(t)){service=find('Web',/landing/.test(t)?/landing page wordpress/:/sito vetrina wordpress/);if(service)reason='Corrispondenza con servizio WordPress; verifica pagine e funzionalità.';}
 if(!service&&/\bnewsletter\b/.test(t)){service=find('Web',/newsletter singolo invio|template newsletter/);if(service)reason='Corrispondenza newsletter; verifica template o invio.';}
 if(!service&&voice)reason='Probabile produzione video, ma formato, durata e riprese non sono specificati.';
 else if(!service&&/\braggruppamento\b|\btorneo\b|\ballenamento\b/.test(t))reason='Evento sportivo: occorre chiarire se foto, ripresa integrale o recap.';
 else if(!service&&/\bmaglia\b/.test(t))reason='Potrebbe essere grafica della maglia o contenuto video/foto: scegli il servizio.';
 // Infer only the browsing category, not a price/service, from clear keywords.
 let category=service?.category||'';
 if(!category){
  if(voice||/\b(?:recap|video|reel|short|intervista|montaggio|riprese|sottotitol[oi])\b/.test(t))category='Video';
  else if(/\b(?:logo|volantino|flyer|locandina|manifesto|packaging|brochure|infografica)\b/.test(t))category='Grafica';
  else if(/\b(?:shooting|fotografia|fotografico|fotografica|ritratto|foto)\b/.test(t))category='Fotografia';
  else if(/\b(?:wordpress|landing page|sito web|newsletter|wireframe)\b/.test(t))category='Web';
  else if(/\b(?:carosell[oi]|social|calendario editoriale|instagram|stories)\b/.test(t))category='Social Media';
 }
 return {id:service?.id||'',reason,voice,date,category};
}
function newBriefItem(parsed){
 const suggestion=briefSuggestion(parsed.text);const item={number:parsed.number,original:parsed.text,title:parsed.text.slice(0,300),description:'',serviceId:'',price:'',qty:'1',options:{},reviewed:false,expanded:false,suggestion,browseCategory:suggestion.category||''};
 if(suggestion.id)selectBriefService(item,suggestion.id);return item;
}
function selectBriefService(item,id){
 if(id===item.serviceId)return;
 const s=id&&id!=='__custom'&&get(id);if(id!=='__custom'&&(!s||s.archived))return;
 item.serviceId=id;item.reviewed=false;item.options={};if(s)item.browseCategory=s.category;item.price=s?inputEuro(s.price):'';item.description=s?.description||'';
}
function buildBriefLine(item){
 const title=item.title.trim(),price=valPrice(item.price),qty=Number(item.qty);
 if(!item.serviceId||!title||title.length>300||price===null||!int(qty,9999)||qty<1||item.description.length>10000)return null;
 const custom=item.serviceId==='__custom',s=custom?null:get(item.serviceId);if(!custom&&(!s||s.archived))return null;
 const options=[];for(const opt of s?.options||[]){const raw=item.options[opt.id]??'0',n=String(raw).trim()===''?NaN:Number(raw);if(!int(n,9999)||(!opt.repeatable&&n>1))return null;if(n)options.push({id:opt.id,name:opt.name,price:opt.price,qty:n,...(opt.repeatable?{repeatable:true}:{})});}
 const description=item.title.trim()!==item.original.trim()?`Richiesta originale: ${item.original}\n${item.description}`:item.description;
 if(description.length>10000)return null;
 const line={id:item.lineId||'',serviceId:s?.id||'',name:title,category:s?.category||'Altro',description,price,qty,options};return Number.isSafeInteger(lineValue(line))?line:null;
}
function briefBadge(item){return item.reviewed?'Confermata':item.serviceId?'Da verificare':'Da scegliere';}
function briefPrice(item){const l=buildBriefLine(item);return l?money(lineValue(l)):'—';}
function briefCategory(item){return cats.includes(item.browseCategory)?item.browseCategory:'';}
function briefServiceChoices(item){const category=briefCategory(item),list=state.services.filter(s=>!s.archived&&s.category===category).sort((a,b)=>a.name.localeCompare(b.name,'it',{sensitivity:'base'}));return `<option value="">${category?'Scegli servizio…':'Scegli prima una categoria'}</option>${list.map(s=>`<option value="${h(s.id)}" ${item.serviceId===s.id?'selected':''}>${h(s.name)}</option>`).join('')}`;}
function briefServicePicker(item,i){const category=briefCategory(item),current=item.serviceId&&item.serviceId!=='__custom'&&get(item.serviceId),list=state.services.filter(s=>!s.archived&&s.category===category),manual=item.serviceId==='__custom';return `<div class="brief-service-picker"><p class="brief-picker-caption"><span class="brief-picker-eyebrow">01 / Categoria</span><span class="brief-picker-eyebrow">02 / Servizio</span></p><label class="field brief-picker-field">Categoria<select data-brief-row="${i}" data-brief-field="browseCategory"><option value="">Scegli categoria…</option>${cats.map(c=>`<option value="${h(c)}" ${category===c?'selected':''}>${h(c)}</option>`).join('')}</select></label><label class="field brief-picker-field">Servizio da listino <span class="brief-picker-count">${category?serviceLabel(list.length):''}</span><select data-brief-row="${i}" data-brief-field="serviceId" ${!category||!list.length?'disabled':''}>${briefServiceChoices(item)}</select></label>${current&&current.category!==category?`<p class="brief-picker-hint">Servizio attuale: <strong>${h(current.name)}</strong>. Prezzo e supplementi restano invariati finché non scegli un altro servizio.</p>`:''}${category&&!list.length?'<p class="brief-picker-hint">Nessun servizio in questa categoria.</p>':''}<button type="button" class="btn ${manual?'secondary':'outline'} brief-custom-choice" data-action="brief-custom" data-index="${i}" aria-pressed="${manual}">${manual?'✓ Voce libera selezionata':'＋ Voce libera / prezzo manuale'}</button></div>`;}

function briefOptions(item,i){const s=item.serviceId&&item.serviceId!=='__custom'&&get(item.serviceId);if(!s?.options?.length)return '';return `<h3 class="brief-mini-title">Supplementi per unità</h3>${s.options.map(o=>{const value=item.options[o.id]??'0',attrs=`data-brief-row="${i}" data-brief-option="${h(o.id)}"`;return o.repeatable?`<div class="qty-option" data-brief-step><div class="qty-info"><span>${h(o.name)}</span><strong>+ ${money(o.price)} <small>/ unità</small></strong></div><div class="quantity-stepper"><button type="button" data-action="brief-step" data-delta="-1" data-index="${i}" aria-label="Riduci ${h(o.name)}">−</button><input type="number" min="0" max="9999" step="1" inputmode="numeric" value="${h(value)}" ${attrs} aria-label="Quantità ${h(o.name)}"><button type="button" data-action="brief-step" data-delta="1" data-index="${i}" aria-label="Aumenta ${h(o.name)}">+</button></div></div>`:`<label class="check"><input type="checkbox" ${attrs} ${Number(value)>0?'checked':''}><span>${h(o.name)}</span><strong class="money">+ ${money(o.price)}</strong></label>`}).join('')}`;}
function briefRow(item,i){const svc=item.serviceId&&item.serviceId!=='__custom'&&get(item.serviceId),selected=svc?.name||(item.serviceId==='__custom'?'Voce libera':'');return `<details class="brief-row ${item.reviewed?'reviewed':''}" data-brief-detail="${i}" ${item.expanded?'open':''}><summary><span class="brief-number">${h(item.number)}</span><span class="brief-summary"><strong id="briefTitle${i}">${h(item.title)}</strong><small id="briefService${i}">${h(selected||'Seleziona un servizio')}</small><span class="brief-status" id="briefBadge${i}">${briefBadge(item)}</span></span><strong class="brief-price" id="briefPrice${i}">${briefPrice(item)}</strong><span class="brief-chevron" aria-hidden="true">⌄</span></summary><div class="brief-fields"><p class="brief-original"><strong>Richiesta originale</strong><br>${h(item.original)}</p><p class="brief-suggestion">${h(item.suggestion.reason)}</p>${item.suggestion.voice?'<p class="brief-warning">Voice-over richiesto: verifica voce, registrazione, diritti e supplemento; non viene aggiunto un prezzo automatico.</p>':''}${item.suggestion.date?'<p class="brief-note">Data indicata nella richiesta: verifica disponibilità e tempi.</p>':''}<label class="field">Titolo nel preventivo<input data-brief-row="${i}" data-brief-field="title" maxlength="300" value="${h(item.title)}" /></label>${briefServicePicker(item,i)}<div class="split"><label class="field">Prezzo base netto (€)<input data-brief-row="${i}" data-brief-field="price" inputmode="decimal" value="${h(item.price)}" placeholder="Da definire" /></label><label class="field">Quantità servizio<input type="number" data-brief-row="${i}" data-brief-field="qty" min="1" max="9999" step="1" inputmode="numeric" value="${h(item.qty)}" /></label></div><label class="field">Dettaglio / perimetro<textarea data-brief-row="${i}" data-brief-field="description" maxlength="10000" placeholder="Cosa comprende il prezzo…">${h(item.description)}</textarea></label>${briefOptions(item,i)}<p class="notice error" id="briefError${i}" hidden></p><button type="button" class="btn ${item.reviewed?'outline':'primary'} full" data-action="brief-confirm" data-index="${i}" id="briefConfirm${i}">${item.reviewed?'Confermata ✓':'Conferma voce'}</button></div></details>`;}
function updateBriefFooter(){const confirmed=briefItems.filter(x=>x.reviewed&&buildBriefLine(x));const count=$('#briefCount'),total=$('#briefTotal'),button=$('#briefCommit');if(count)count.textContent=`${confirmed.length} di ${briefItems.length} confermate`;if(total)total.textContent=money(confirmed.reduce((n,x)=>n+lineValue(buildBriefLine(x)),0));if(button){button.disabled=!confirmed.length;button.textContent=confirmed.length?`Aggiungi ${confirmed.length} ${confirmed.length===1?'voce':'voci'}`:'Conferma almeno una voce';}}
function refreshBriefRow(i){const item=briefItems[i];if(!item)return;for(const [id,value] of [[`briefTitle${i}`,item.title],[`briefBadge${i}`,briefBadge(item)],[`briefPrice${i}`,briefPrice(item)],[`briefConfirm${i}`,item.reviewed?'Confermata ✓':'Conferma voce']]){const e=$('#'+id);if(e)e.textContent=value;}updateBriefFooter();}
function renderBriefRows(){const rows=$('#briefRows');if(rows)rows.innerHTML=briefItems.map(briefRow).join('');updateBriefFooter();}
function openBrief(){briefSource='';briefItems=[];briefEpoch++;showBriefInput();}
function showBriefInput(){show('Importa richiesta cliente',`<div class="brief-intro"><span class="pill">NUOVO</span><p>Incolla un elenco o leggi una foto. Potrai verificare ogni richiesta, scegliere un servizio e confermare solo le voci pronte.</p></div><label class="brief-upload"><span class="brief-upload-icon" aria-hidden="true">⌁</span><span><strong>Leggi foto o screenshot</strong><small>OCR in italiano sul dispositivo · prima apertura richiede il download del motore</small></span><input type="file" id="briefImage" accept="image/*" aria-label="Leggi foto o screenshot"></label><p class="small brief-ocr-note" id="briefOCRStatus" role="status" aria-live="polite">La foto e il testo non vengono inviati a server. Puoi sempre incollare o correggere il testo manualmente.</p><label class="field">Testo della richiesta<textarea id="briefText" class="brief-text" maxlength="25000" placeholder="1. Primo servizio…\n2. Secondo servizio…">${h(briefSource)}</textarea></label><p id="briefInputError" class="notice error" hidden></p><button type="button" class="btn primary full" data-action="brief-analyze">Analizza elenco</button>`);}
function analyzeBrief(){const input=$('#briefText');if(!input)return;briefSource=input.value;const parsed=parseBrief(briefSource),error=$('#briefInputError');if(!parsed.length||briefSource.length>25000||parsed.length>100){error.hidden=false;error.textContent='Incolla una richiesta valida (massimo 100 voci).';return;}briefItems=parsed.map(newBriefItem);briefItems[0].expanded=true;show('Rivedi le richieste',`<div class="brief-intro"><p><strong>${briefItems.length} richieste rilevate.</strong> I suggerimenti derivano soltanto dalle parole del testo e dal tuo listino. Verifica prezzi, perimetro e quantità: nulla viene aggiunto automaticamente.</p><button class="btn outline brief-back" type="button" data-action="brief-back">← Modifica testo originale</button></div><div id="briefRows"></div><div class="brief-review-dock"><div><div id="briefCount" class="small" aria-live="polite"></div><strong id="briefTotal"></strong><div class="small">Totale netto provvisorio</div></div><button class="btn primary" id="briefCommit" type="button" data-action="brief-commit" disabled>Aggiungi voci</button></div>`);renderBriefRows();}
function confirmBriefItem(i){const item=briefItems[i];if(!item)return;const l=buildBriefLine(item);if(!l){const error=$('#briefError'+i);error.hidden=false;error.textContent='Scegli un servizio o una voce libera, inserisci prezzo e quantità validi e controlla i supplementi.';return;}item.reviewed=true;item.expanded=false;renderBriefRows();}
function commitBrief(){const approved=briefItems.filter(x=>x.reviewed&&buildBriefLine(x));if(!approved.length)return;const missed=briefItems.length-approved.length;if(missed&&!confirm(`Aggiungere solo ${approved.length} ${approved.length===1?'voce confermata':'voci confermate'}? ${missed} non ancora confermate non saranno aggiunte.`))return;const amount=approved.reduce((n,x)=>n+lineValue(buildBriefLine(x)),0)+totals(state.draft).sub;if(!Number.isSafeInteger(amount)){notify('Importo troppo elevato: verifica quantità e prezzi.');return;}const old=clone(state);for(const item of approved){const line=buildBriefLine(item);line.id=id();state.draft.lines.push(line);}if(!persist()){state=old;return;}close();navigate('quote');notify(`${approved.length} ${approved.length===1?'voce aggiunta':'voci aggiunte'} al preventivo. La bozza precedente è rimasta intatta.`);}
function briefOCRRuntime(){if(window.Tesseract)return Promise.resolve(window.Tesseract);if(briefOCRLoad)return briefOCRLoad;briefOCRLoad=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=new URL('./ocr-tesseract-6.0.1.min.js',document.baseURI).href;script.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(Error('OCR non disponibile'));script.onerror=()=>reject(Error('Motore OCR non disponibile'));document.head.appendChild(script);}).catch(e=>{briefOCRLoad=null;throw e;});return briefOCRLoad;}
function briefOCRImage(file){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{try{const scale=Math.min(1,3200/Math.max(img.naturalWidth,img.naturalHeight),Math.sqrt(6000000/(img.naturalWidth*img.naturalHeight)));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas);}catch(e){reject(e);}finally{URL.revokeObjectURL(url);}};img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Formato immagine non leggibile'));};img.src=url;});}
async function readBriefImage(file){const token=++briefEpoch, statusText=(text)=>{if(token===briefEpoch){const e=$('#briefOCRStatus');if(e)e.textContent=text;}};let worker;const input=$('#briefImage');if(!file)return;
 if(!file.type.startsWith('image/')||file.size>20e6){statusText('Scegli un’immagine fino a 20 MB oppure incolla il testo.');return;}try{if(input)input.disabled=true;statusText('Preparazione OCR locale…');const T=await briefOCRRuntime(),image=await briefOCRImage(file);if(token!==briefEpoch)return;worker=await T.createWorker('ita',1,{workerPath:new URL('./ocr-worker-6.0.1.min.js',document.baseURI).href,corePath:new URL('./ocr-core-lstm-6.0.0.wasm.js',document.baseURI).href,langPath:new URL('./',document.baseURI).href,workerBlobURL:false,cacheMethod:'none',logger:m=>{if(m.status==='recognizing text')statusText('Lettura testo sul dispositivo… '+Math.round((m.progress||0)*100)+'%');}});if(token!==briefEpoch)return;await worker.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'0'});const result=await worker.recognize(image);if(token!==briefEpoch)return;const text=result.data.text?.trim()||'';const area=$('#briefText');if(!text){statusText('Nessun testo letto. Prova un’immagine più nitida o incolla manualmente.');return;}if(area){const currentText=area.value.trim();area.value=currentText?currentText+'\n'+text:text;}statusText('Testo letto. Controlla e correggi eventuali parole/numeri prima di analizzare.');}
 catch(e){statusText('OCR non disponibile o immagine illeggibile. Puoi incollare il testo (su iPhone anche con Testo attivo).');}
 finally{if(worker)try{await worker.terminate();}catch{}if(token===briefEpoch&&input)input.disabled=false;}}

function showService(s){
 let editing=s?clone(s):{id:id(),name:'',category:'Grafica',price:0,description:'',options:[]};
 show(s?'Modifica servizio':'Nuovo servizio',`<form id="serviceForm" data-id="${h(editing.id)}">${field('Nome servizio','name',editing.name,'text','required maxlength="300" placeholder="Es. Progettazione logo"')}
 <label class="field">Categoria<select name="category">${cats.map(c=>`<option ${c===editing.category?'selected':''}>${h(c)}</option>`).join('')}</select></label>${field('Prezzo base netto (€)','price',s?inputEuro(editing.price):'','text','required inputmode="decimal" placeholder="0,00"')}${area('Descrizione','description',editing.description,'placeholder="Cosa comprende il servizio"')}
 <div class="cardhead"><h2>Supplementi</h2>${btn('add-option','＋ Opzione','secondary')}</div><div id="optionRows">${editing.options.map(optionRow).join('')}</div><p class="footnote">I supplementi si sommano al prezzo base per unità di servizio. Attiva “Quantità modificabile” per extra ripetibili, ad esempio pagine o slide aggiuntive.</p><div id="serviceError" class="notice error" hidden></div><div class="actions"><button type="submit" class="btn primary">Salva servizio</button>${s?btn('delete-service','Elimina','danger',`data-id="${h(s.id)}"`):''}</div></form>`);
}
function optionRow(o={id:id(),name:'',price:0}){return `<div class="option-edit" data-opt-id="${h(o.id)}">${field('Nome','optionName',o.name,'text','required maxlength="300" placeholder="Es. Slide aggiuntiva"')}${field('€ netto','optionPrice',inputEuro(o.price),'text','required inputmode="decimal"')}<button type="button" aria-label="Elimina supplemento" data-action="remove-option">×</button><label class="option-repeat"><input type="checkbox" name="optionRepeatable" ${o.repeatable?'checked':''}>Quantità modificabile <span>€/unità</span></label></div>`}
function chooseService(){
 show('Aggiungi servizio',renderBrowser('picker')+`<div class="picker-custom">${btn('custom','＋ Voce libera','outline full')}</div>`);
}
function quoteOptionRow(o,existing){
 const selected=existing?.options.find(x=>x.id===o.id),qty=selected?optionQty(selected):0;
 const extra=`data-id="${h(o.id)}" data-name="${h(o.name)}" data-price="${o.price}"`;
 if(o.repeatable||qty>1)return `<div class="qty-option" data-option-step><div class="qty-info"><span>${h(o.name)}</span><strong>+ ${money(o.price)} <small>/ unità</small></strong></div><div class="quantity-stepper"><button type="button" data-action="opt-step" data-delta="-1" aria-label="Riduci ${h(o.name)}">−</button><input type="number" name="optQty" value="${qty}" min="0" max="9999" step="1" inputmode="numeric" ${extra} aria-label="Quantità ${h(o.name)}"><button type="button" data-action="opt-step" data-delta="1" aria-label="Aumenta ${h(o.name)}">+</button></div></div>`;
 return `<label class="check"><input type="checkbox" name="opt" ${extra} ${selected?'checked':''}><span>${h(o.name)}</span><strong class="money">+ ${money(o.price)}</strong></label>`;
}
function showLine(service,existing){
 const s=service||{id:'',name:existing?.name||'',category:existing?.category||'Altro',description:existing?.description||'',price:existing?.price||0,options:existing?.options||[]},l=existing||{id:id(),serviceId:s.id,name:s.name,category:s.category,description:s.description,price:s.price,qty:1,options:[]};
 // Historical line snapshots win over later catalog changes, including price and option quantity.
 const opts=existing?Array.from(new Map([...s.options,...existing.options].map(o=>[o.id,o])).values()):s.options;
 show(existing?'Modifica voce':s.id?'Configura servizio':'Voce libera',`<form id="lineForm" data-id="${h(l.id)}" data-service-id="${h(l.serviceId||'')}" data-category="${h(l.category)}">${field('Descrizione voce','name',l.name,'text','required maxlength="300"')}${area('Dettaglio (facoltativo)','description',l.description)}<div class="split">${field('Prezzo netto unitario (€)','price',inputEuro(l.price),'text','required inputmode="decimal"')}${field('Quantità servizio','qty',l.qty,'number','required min="1" max="9999" step="1" inputmode="numeric"')}</div>
 ${opts.length?`<div class="cardhead"><h2>Supplementi per unità</h2></div><p class="footnote qty-explainer">Quantità 0 = escluso. Gli extra selezionati si applicano a ciascuna unità del servizio.</p>${opts.map(o=>quoteOptionRow(o,l)).join('')}`:''}
 <div class="notice" id="linePreview">Importo: ${money(lineValue(l))}</div><div id="lineError" class="notice error" hidden></div><button class="btn primary full" type="submit">${existing?'Applica modifiche':'Aggiungi al preventivo'}</button></form>`);
}
function lineFromForm(f){
 const fd=new FormData(f), name=String(fd.get('name')||'').trim(), price=valPrice(fd.get('price')),qty=Number(fd.get('qty'));
 if(!name||price===null||!int(qty,9999)||qty<1) return null;
 const options=[...f.querySelectorAll('[name=opt]:checked')].map(e=>({id:e.dataset.id,name:e.dataset.name,price:Number(e.dataset.price),qty:1}));
 for(const e of f.querySelectorAll('[name=optQty]')){const count=e.value.trim()===''?NaN:Number(e.value);if(!int(count,9999))return null;if(count)options.push({id:e.dataset.id,name:e.dataset.name,price:Number(e.dataset.price),qty:count,repeatable:true})}
 const l={id:f.dataset.id,serviceId:f.dataset.serviceId||'',name,category:f.dataset.category,description:String(fd.get('description')||''),price,qty,options};
 return Number.isSafeInteger(lineValue(l))?l:null;
}
function saveQuote(){
 const q=state.draft;
 const invalid=[...document.querySelectorAll('[data-draft]')].find(el=>!el.checkValidity());if(invalid){invalid.reportValidity();return false}
 if(!q.client.trim()){notify('Inserisci il nome del cliente.');$('#main [name=client]')?.focus();return false}
 if(!q.lines.length){notify('Aggiungi almeno un servizio.');return false}
 if(!q.date||!/^\d{4}-\d{2}-\d{2}$/.test(q.date)){notify('Inserisci una data valida.');return false}
 if(!q.number){const year=q.date.slice(0,4);let nr;do{nr=year+'-'+String(state.nextNumber++).padStart(3,'0')}while(state.quotes.some(a=>a.number===nr));q.number=nr}
 if(!q.provider)q.provider=clone(state.settings);
 const i=state.quotes.findIndex(a=>a.id===q.id);
 if(i>=0)state.quotes[i]=clone(q);else state.quotes.push(clone(q));
 if(!persist())return false;
 render();notify('Preventivo '+q.number+' salvato.');return true
}
function showSaved(q){const t=totals(q);show(`Preventivo ${q.number}`,`<div class="hero"><div class="eyebrow">${h(dateLabel(q.date))} · ${h(q.client)}</div><strong>${money(t.total)}</strong><div class="subrow"><span>${h(q.project||'Preventivo')}</span><span>${q.lines.length} voci</span></div></div><div class="total-table">${q.lines.map(l=>`<div class="line row"><div><strong>${h(l.name)}</strong><div class="small">${l.qty} × ${money(l.price)}${l.options.length?' · '+h(l.options.map(optionSummary).join(', ')):''}</div></div><strong>${money(lineValue(l))}</strong></div>`).join('')}${renderTotals(t)}</div><div class="actions">${btn('edit-quote','Modifica','secondary',`data-id="${h(q.id)}"`)}${btn('saved-pdf','PDF / Condividi','primary',`data-id="${h(q.id)}"`)}</div><div class="actions">${btn('copy-quote','Duplica','outline',`data-id="${h(q.id)}"`)}${btn('delete-quote','Elimina','danger',`data-id="${h(q.id)}"`)}</div>`)}
function showSettings(){show('Impostazioni',`<form id="settingsForm">${field('Il tuo nome o studio','name',state.settings.name,'text','maxlength="300" placeholder="Intestazione PDF"')}${area('Recapiti e dati di fatturazione','details',state.settings.details,'placeholder="Indirizzo, email, P. IVA..."')}${field('IVA predefinita (%)','defaultVat',state.settings.defaultVat,'number','min="0" max="100" step="0.01"')}<button class="btn primary full" type="submit">Salva impostazioni</button></form><div class="settings-block" style="margin-top:22px"><h2>Backup locale</h2><p class="small" style="margin:8px 0">Il sito non invia il listino o i preventivi a server esterni. Esporta un backup per sicurezza o per trasferire i dati. Un file listino aggiunge servizi mancanti; una revisione verificata può aggiornare o archiviare solo le voci originali non modificate, preservando preventivi e personalizzazioni. Un backup completo ripristina tutto l’archivio.</p><div class="actions">${btn('backup','Esporta JSON','secondary')}${btn('restore','Importa JSON','outline')}</div></div><div class="settings-block"><h2>Installazione iPhone</h2><p class="small">Da Safari, apri Condividi e scegli “Aggiungi alla schermata Home”. I dati sono separati per browser e dispositivo: usa il backup per trasferirli.</p></div>`) }
function navigate(to){tab=to;close();render();window.scrollTo(0,0)}
function discardAllowed(){return !hasDraft()||confirm('Sostituire la bozza aperta? I preventivi già salvati resteranno nello storico.')}
function get(id){return state.services.find(s=>s.id===id)}
function getQuote(id){return state.quotes.find(q=>q.id===id)}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),40000)}
function exportBackup(){download(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),`QuickQuote-backup-${today()}.json`);notify('Backup esportato.')}
// A catalog-only import never replaces the existing archive, settings, numbering or draft.
function catalogKey(s){return s.category+'\u0000'+s.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('it').replace(/[^a-z0-9]+/g,' ').trim()}
function planCatalogMerge(existing, importedServices){
 const ids=new Set(existing.services.map(s=>s.id)), names=new Set(existing.services.map(catalogKey)), added=[];
 for(const service of importedServices){const key=catalogKey(service);if(ids.has(service.id)||names.has(key))continue;ids.add(service.id);names.add(key);added.push(clone(service))}
 const next=clone(existing);next.services.push(...added);
 return {next:validate(next),added:added.length,skipped:importedServices.length-added.length};
}
function serviceSignature(s){return JSON.stringify([s.id,s.name,s.category,s.price,s.description,s.options.map(o=>[o.id,o.name,o.price,o.repeatable===true,o.qty??null])]);}
function planCatalogUpgrade(existing,imported){
 const m=imported.catalogMigration;
 if(!m||![2,3].includes(m.version)||!Array.isArray(m.originals)||!Array.isArray(m.archive))throw Error('Formato aggiornamento listino non valido.');
 const originals=validate({...blank(),services:m.originals}).services;
 const base=new Map(originals.map(x=>[x.id,[serviceSignature(x)]])), incoming=new Map(imported.services.map(x=>[x.id,x]));
 if(m.version===3){
  if(m.originalVariants!==undefined&&(!Array.isArray(m.originalVariants)||m.originalVariants.length>5))throw Error('Varianti di migrazione non valide.');
  for(const rows of (m.originalVariants||[])){
   const variants=validate({...blank(),services:rows}).services;
   for(const x of variants){if(!base.has(x.id))throw Error('Variante originale non riconosciuta.');base.get(x.id).push(serviceSignature(x))}
  }
 }
 const matchesOriginal=s=>base.get(s.id)?.includes(serviceSignature(s))===true;
 if(m.archive.some(a=>!a||!base.has(a.id)||incoming.has(a.id)||!(m.version===3&&a.replacementId===null)&&!incoming.has(a.replacementId))||new Set(m.archive.map(x=>x.id)).size!==m.archive.length)throw Error('Riferimenti di migrazione non validi.');
 const next=clone(existing), byId=new Map(next.services.map(x=>[x.id,x])), names=new Set(next.services.map(catalogKey));
 let added=0,updated=0,archived=0,unchanged=0,customized=0;
 for(const row of imported.services){
  const prior=byId.get(row.id);
  if(prior){
   if(serviceSignature(prior)===serviceSignature(row)){unchanged++;continue}
   if(prior.archived||prior.catalogArchivalOptOut||!matchesOriginal(prior)){customized++;continue}
   const replacement=clone(row),i=next.services.findIndex(s=>s.id===row.id);next.services[i]=replacement;byId.set(row.id,replacement);names.delete(catalogKey(prior));names.add(catalogKey(row));updated++;
  }else if(names.has(catalogKey(row))){customized++}
  else{const replacement=clone(row);next.services.push(replacement);byId.set(row.id,replacement);names.add(catalogKey(row));added++}
 }
 for(const entry of m.archive){
  const prior=byId.get(entry.id),replacement=byId.get(entry.replacementId);
  if(!prior)continue;
  if(prior.archived){unchanged++;continue}
  const standalone=m.version===3&&entry.replacementId===null;
  if(prior.catalogArchivalOptOut||!matchesOriginal(prior)||(!standalone&&(!replacement||serviceSignature(replacement)!==serviceSignature(incoming.get(entry.replacementId))))){customized++;continue}
  prior.archived=true;archived++;
 }
 return {next:validate(next),added,updated,archived,customized,unchanged};
}
function addCatalog(imported){
 if(storageError)throw Error('Archivio locale non leggibile. Esporta o ripristina un backup prima di importare il listino.');
 const upgrade=!!imported.catalogMigration;const plan=upgrade?planCatalogUpgrade(state,imported):planCatalogMerge(state,imported.services);
 const changes=plan.added+(plan.updated||0)+(plan.archived||0);
 if(!changes){notify(upgrade?`Listino aggiornato o personalizzato: nessuna modifica. ${plan.customized} voci personalizzate mantenute.`:'Listino già presente: nessuna modifica.');return false}
 const message=upgrade?`Aggiornare il listino? ${plan.added} nuovi servizi, ${plan.updated} voci originali aggiornate, ${plan.archived} spostate nell’archivio ripristinabile. ${plan.customized} voci personalizzate saranno mantenute. Storico, bozza, numerazione e impostazioni restano invariati.`:`Aggiungere ${plan.added} servizi al listino? ${plan.skipped} già presenti saranno ignorati. Preventivi, bozza, prezzi esistenti, storico e impostazioni restano invariati.`;
 if(!confirm(message))return false;
 const old=state;state=plan.next;if(!persist()){state=old;return false}close();render();notify(upgrade?`Listino aggiornato: ${plan.added} nuovi, ${plan.updated} aggiornati, ${plan.archived} archiviati.`:`Aggiunti ${plan.added} servizi al listino. ${plan.skipped} già presenti.`);return true;
}
function restoreArchived(id){const service=state.services.find(s=>s.id===id&&s.archived);if(!service)return;const old=clone(state);service.archived=false;service.catalogArchivalOptOut=true;if(!persist()){state=old;return}render();notify('Servizio ripristinato nel listino.');}

$('#backupInput').addEventListener('change',async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
  if(file.size>15e6)throw Error('Il file è troppo grande.');
  const imported=validate(JSON.parse(await file.text()));
  if(imported.catalogOnly===true){addCatalog(imported);return}
  if(!confirm(`Importare ${imported.services.length} servizi e ${imported.quotes.length} preventivi? Questo sostituisce i dati locali attuali; esporta prima un backup se vuoi conservarli.`))return;
  const old=state,oldErr=storageError;state=imported;storageError=false;if(!persist()){state=old;storageError=oldErr;return}close();render();notify('Backup ripristinato.');
 }catch(err){notify(err.message||'Backup non valido.');}
});
function pdfBlob(q){
 const t=totals(q), pages=[];let commands=[],y=730,page=0;
 const latin=s=>String(s??'').replace(/€/g,'\x80').replace(/[’‘]/g,"'").replace(/[–—]/g,'-').replace(/…/g,'...').replace(/[^\x20-\xff]/g,'?');
 const esc=s=>latin(s).replace(/[\\()]/g,'\\$&');
 function put(s,x,y,size=11,bold=false,color='0.12 0.18 0.28'){commands.push(`${color} rg BT /${bold?'F2':'F1'} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${esc(s)}) Tj ET`)}
 function rule(y){commands.push(`0.87 0.90 0.94 RG 0.7 w 42 ${y} m 553 ${y} l S`)}
 function wrap(s,max=76){const out=[];for(const p of String(s??'').split('\n')){let buf='';for(const w0 of p.split(/\s+/)){let w=w0;while(w.length>max){if(buf){out.push(buf);buf=''}out.push(w.slice(0,max));w=w.slice(max)}if(buf&&buf.length+w.length+1>max){out.push(buf);buf=w}else buf+=(buf?' ':'')+w}out.push(buf)}return out}
 function start(){commands=[];page++;commands.push('0.051 0.055 0.075 rg 0 774 595 68 re f');put('Marini Alberto',42,802,23,true,'1 1 1');put('PREVENTIVO  '+q.number,355,806,13,true,'1 1 1');put('Data '+dateLabel(q.date),355,786,10,false,'0.8 0.85 0.92');y=744}
 function finish(){rule(49);put('Preventivo '+q.number+'   |   Pagina '+page,42,30,9,false,'0.38 0.43 0.50');pages.push(commands.join('\n'))}
 function ensure(n){if(y-n<70){finish();start();put('CONTINUA',42,y,9,true,'0.56 0.31 0.0');y-=23}}
 function para(text,x=42,max=85,size=10,bold=false){for(const line of wrap(text,max)){ensure(15);put(line,x,y,size,bold);y-=15}}
 start();const provider=q.provider||state.settings;para(provider.name||'Preventivo',42,60,15,true);if(provider.details)para(provider.details,42,84,10);y-=10;rule(y);y-=20;put('CLIENTE',42,y,9,true,'0.56 0.31 0.0');y-=17;para(q.client,42,74,14,true);if(q.email)para(q.email);if(q.project){y-=5;para(q.project,42,74,13,true)}y-=8;
 for(const l of q.lines){ensure(45);rule(y);y-=18;para(l.name,42,76,12,true);para(`${l.qty} x ${money(l.price)}   |   Totale voce: ${money(lineValue(l))}`,42,82,10);if(l.description)para(l.description,52,81,10);for(const o of l.options)para(`+ ${optionQty(o)} x ${o.name}: ${money(o.price)} cad. / unita servizio`,52,81,10);y-=8}
 ensure(127);rule(y);y-=20;for(const [label,v] of [['Subtotale',t.sub],['Sconto',-t.discount],['Imponibile',t.net],[`IVA (${q.vat}%)`,t.tax]]){put(label,325,y,11);put(money(v),458,y,11,true);y-=20}
 commands.push(`0.996 0.631 0.039 rg 305 ${y-11} 248 30 re f`);put('TOTALE',315,y,12,true,'0.051 0.055 0.075');put(money(t.total),449,y,12,true,'0.051 0.055 0.075');y-=34;if(q.validity){ensure(25);para('Validità: '+q.validity,42,85,10,true)}if(q.notes){ensure(35);para('NOTE E CONDIZIONI',42,75,10,true);para(q.notes)}finish();
 const arr=[null,'<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
 const kids=[];pages.forEach(c=>{let p=arr.length,k=p+1;kids.push(`${p} 0 R`);arr.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${k} 0 R >>`);arr.push(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`)});arr[2]=`<< /Type /Pages /Count ${kids.length} /Kids [${kids.join(' ')}] >>`;
 let out='%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', offsets=[0];for(let i=1;i<arr.length;i++){offsets.push(out.length);out+=`${i} 0 obj\n${arr[i]}\nendobj\n`}const xref=out.length;out+=`xref\n0 ${arr.length}\n0000000000 65535 f \n`+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${arr.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
 return new Blob([Uint8Array.from(out,c=>c.charCodeAt(0)&255)],{type:'application/pdf'})
}
async function sharePdf(q){const blob=pdfBlob(q),name=`Preventivo-${q.number||'bozza'}.pdf`,file=new File([blob],name,{type:'application/pdf'});try{if(navigator.canShare?.({files:[file]})&&navigator.share){await navigator.share({files:[file],title:`Preventivo ${q.number}`});return}}catch(e){if(e.name==='AbortError')return}download(blob,name);notify('PDF pronto.')}
function error(form,id,msg){const e=form.querySelector('#'+id);e.hidden=false;e.textContent=msg}
document.addEventListener('submit',e=>{const f=e.target;if(!['serviceForm','lineForm','settingsForm'].includes(f.id))return;e.preventDefault();const fd=new FormData(f);
 if(f.id==='serviceForm'){const name=String(fd.get('name')||'').trim(),price=valPrice(fd.get('price')),options=[...f.querySelectorAll('[data-opt-id]')].map(row=>({id:row.dataset.optId,name:row.querySelector('[name=optionName]').value.trim(),price:valPrice(row.querySelector('[name=optionPrice]').value),...(row.querySelector('[name=optionRepeatable]').checked?{repeatable:true}:{})}));if(!name||price===null||options.some(o=>!o.name||o.price===null)){error(f,'serviceError','Inserisci nomi e importi validi (massimo due decimali).');return}const s={id:f.dataset.id,name,category:String(fd.get('category')),price,description:String(fd.get('description')||''),options},i=state.services.findIndex(a=>a.id===s.id);if(i>=0){if(state.services[i].catalogArchivalOptOut)s.catalogArchivalOptOut=true;if(state.services[i].archived)s.archived=true;state.services[i]=s}else state.services.push(s);persist();close();render();notify('Servizio salvato.')}
 if(f.id==='lineForm'){const l=lineFromForm(f);if(!l){error(f,'lineError','Controlla nome, importo e quantità intere dei servizi e supplementi.');return}const i=state.draft.lines.findIndex(x=>x.id===l.id);if(i>=0)state.draft.lines[i]=l;else state.draft.lines.push(l);persist();navigate('quote');notify('Voce aggiunta al preventivo.')}
 if(f.id==='settingsForm'){const v=numPct(fd.get('defaultVat'));if(v===null){notify('Aliquota non valida.');return}state.settings={name:String(fd.get('name')).trim(),details:String(fd.get('details')).trim(),defaultVat:v};persist();close();notify('Impostazioni salvate.')}
});
document.addEventListener('input',e=>{const el=e.target;if(el.dataset?.briefRow!==undefined){const i=Number(el.dataset.briefRow),item=briefItems[i];if(item){if(['serviceId','browseCategory'].includes(el.dataset.briefField))return;if(el.dataset.briefOption!==undefined)item.options[el.dataset.briefOption]=el.type==='checkbox'?(el.checked?'1':'0'):el.value;else if(el.dataset.briefField&&el.dataset.briefField!=='serviceId')item[el.dataset.briefField]=el.value;item.reviewed=false;refreshBriefRow(i)}return;}if(el.matches('[data-draft]')){const k=el.name;if(k==='vat'||k==='discount'){const v=numPct(el.value);if(v===null){el.setCustomValidity('Inserisci un valore da 0 a 100.');return}el.setCustomValidity('');state.draft[k]=v;updateTotals()}else state.draft[k]=el.value;persist()}
 if(el.id==='catalogSearch'||el.id==='pickerSearch'){const kind=el.id==='catalogSearch'?'catalog':'picker';browse[kind].query=el.value;updateBrowser(kind)}
 if(el.id==='historySearch'){const pos=el.selectionStart;historySearch=el.value;render();const ne=$('#'+el.id);ne.focus();ne.setSelectionRange(pos,pos)}
 if(el.closest('#lineForm')){const l=lineFromForm(el.closest('#lineForm'));$('#linePreview').textContent=l?'Importo: '+money(lineValue(l)):'Compila prezzo e quantità valide.'}
});
document.addEventListener('change',e=>{const el=e.target;if(el.id==='briefImage'){const file=el.files?.[0];el.value='';if(file)readBriefImage(file);return;}if(el.dataset?.briefField==='browseCategory'){const i=Number(el.dataset.briefRow),item=briefItems[i];if(item){item.browseCategory=cats.includes(el.value)?el.value:'';item.expanded=true;renderBriefRows()}return;}if(el.dataset?.briefField==='serviceId'){const i=Number(el.dataset.briefRow),item=briefItems[i],service=get(el.value);if(item&&service&&!service.archived&&service.category===briefCategory(item)){selectBriefService(item,el.value);item.expanded=true;renderBriefRows()}return;}if(el.id==='catalogSort'||el.id==='pickerSort'){const kind=el.id==='catalogSort'?'catalog':'picker';if(sortOptions.some(([v])=>v===el.value)){browse[kind].sort=el.value;updateBrowser(kind)}}});
document.addEventListener('toggle',e=>{const el=e.target;if(el.dataset?.briefDetail!==undefined){const item=briefItems[Number(el.dataset.briefDetail)];if(item)item.expanded=el.open}},true);
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.tab){navigate(b.dataset.tab);return}const a=b.dataset.action,ref=b.dataset.id;if(!a)return;
 switch(a){
 case 'close':close();break;
 case 'import-brief':openBrief();break;
 case 'brief-analyze':analyzeBrief();break;
 case 'brief-back':if(briefItems.some(x=>x.reviewed)&&!confirm('Tornare al testo? Le conferme di questa revisione saranno azzerate.'))break;briefItems=[];showBriefInput();break;
 case 'brief-custom':{const i=Number(b.dataset.index),item=briefItems[i];if(item){selectBriefService(item,'__custom');item.expanded=true;renderBriefRows()}break;}
 case 'brief-confirm':confirmBriefItem(Number(b.dataset.index));break;
 case 'brief-commit':commitBrief();break;
 case 'brief-step':{const i=Number(b.dataset.index),item=briefItems[i],input=b.closest('[data-brief-step]')?.querySelector('[data-brief-option]');if(!item||!input)break;const n=Number(input.value),delta=Number(b.dataset.delta);input.value=String(Math.max(0,Math.min(9999,(int(n,9999)?n:0)+delta)));item.options[input.dataset.briefOption]=input.value;item.reviewed=false;refreshBriefRow(i);break;}
 case 'browse-category':{const kind=b.dataset.browser;if(browse[kind]&&['Tutti',...cats].includes(ref)){browse[kind].category=ref;updateBrowser(kind)}break;}
 case 'new-service':showService();break;
 case 'edit-service':{const s=get(ref);if(s)showService(s);break}
 case 'add-option':$('#optionRows').insertAdjacentHTML('beforeend',optionRow());$('#optionRows [data-opt-id]:last-child input')?.focus();break;
 case 'remove-option':b.closest('[data-opt-id]')?.remove();break;
 case 'opt-step':{const f=b.closest('#lineForm'),input=b.closest('[data-option-step]')?.querySelector('[name=optQty]');if(!input||!f)break;const n=Number(input.value),delta=Number(b.dataset.delta);input.value=String(Math.max(0,Math.min(9999,(int(n,9999)?n:0)+delta)));const l=lineFromForm(f);$('#linePreview').textContent=l?'Importo: '+money(lineValue(l)):'Compila prezzo e quantità valide.';break;}
 case 'restore-service':restoreArchived(ref);break;
 case 'delete-service':if(confirm('Eliminare il servizio dal listino? I preventivi salvati conservano le voci originali.')){state.services=state.services.filter(s=>s.id!==ref);persist();close();render();notify('Servizio eliminato.')}break;
 case 'pick':chooseService();break;
 case 'select-service':{const s=get(ref);if(s)showLine(s);break}
 case 'custom':showLine();break;
 case 'edit-line':{const l=state.draft.lines.find(x=>x.id===ref);if(l)showLine(get(l.serviceId),l);break}
 case 'remove-line':state.draft.lines=state.draft.lines.filter(l=>l.id!==ref);persist();render();break;
 case 'reset':if(discardAllowed()){newDraft();navigate('quote')}break;
 case 'save-quote':saveQuote();break;
 case 'pdf':if(saveQuote())sharePdf(state.draft);break;
 case 'open-quote':{const q=getQuote(ref);if(q)showSaved(q);break}
 case 'edit-quote':{const q=getQuote(ref);if(q&&discardAllowed()){state.draft=clone(q);persist();navigate('quote')}break}
 case 'copy-quote':{const q=getQuote(ref);if(q&&discardAllowed()){state.draft=clone(q);state.draft.id=id();state.draft.number='';delete state.draft.provider;state.draft.date=today();persist();navigate('quote')}break}
 case 'saved-pdf':{const q=getQuote(ref);if(q)sharePdf(q);break}
 case 'delete-quote':if(confirm('Eliminare il preventivo dallo storico?')){state.quotes=state.quotes.filter(q=>q.id!==ref);if(state.draft.id===ref)newDraft();persist();close();render();notify('Preventivo eliminato.')}break;
 case 'backup':exportBackup();break;
 case 'restore':$('#backupInput').click();break;
 }
});
$('#settingsBtn').addEventListener('click',showSettings);
modal.addEventListener('cancel',e=>{e.preventDefault();close()});
render();
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('Offline non disponibile',e));
})();
