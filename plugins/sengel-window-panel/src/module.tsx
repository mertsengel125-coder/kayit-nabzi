import React, {useState} from 'react';
import {PanelPlugin,PanelProps} from '@grafana/data';
import {useTheme2} from '@grafana/ui';
import './style.css';

type Cell={time:number,op:string,p95:number,errors:number,n:number};
const names={register:'Ders kaydı',search:'Ders arama'};
const clock=(t:number)=>new Date(t).toLocaleTimeString('tr-TR',{hour12:false});
function Windows({data,width,height}:PanelProps){
 const [selected,pick]=useState<number>();
 const [hover,preview]=useState<number>();
 const dark=useTheme2().isDark;
 const rows:Cell[]=[];
 for(const frame of data.series){
   const cols=Object.fromEntries(frame.fields.map(f=>[f.name,f.values]));
   if(!cols.time||!cols.op||!cols.p95)continue;
   for(let i=0;i<frame.length;i++)rows.push({time:Number(cols.time[i]),op:cols.op[i],p95:Number(cols.p95[i]),errors:Number(cols.errors[i]),n:Number(cols.n[i])});
 }
 const byKey=new Map(rows.map(r=>[r.op+r.time,r]));
 const start=Math.min(...rows.map(r=>r.time)),end=Math.max(...rows.map(r=>r.time));
 const times=rows.length?Array.from({length:Math.min(720,1+Math.round((end-start)/5000))},(_,i)=>start+5000*i):[];
 const current=[hover,selected,end].find(t=>t!==undefined&&times.includes(t))??end;
 const compact=width<600;
 const detail=(r?:Cell)=>r?Math.round(r.p95)+' ms · '+r.n+' istek · '+r.errors+' hata':'Ölçüm yok';
 return <section data-testid="sql-panel" className={'windows-panel '+(dark?'night':'')+(compact?' slim':'')} style={{width,height}}>
 <div className="w-head"><strong>İşlem karşılaştırması</strong><span>PostgreSQL · 5 sn</span></div>
 {!rows.length?<p>{data.error?.message||'Bu aralıkta ölçüm yok.'}</p>:<>
 <div className="w-body" onMouseLeave={()=>preview(undefined)}>
 {Object.entries(names).map(([op,label])=><div key={op} className="w-row">
 <span>{label}</span>
 <div className="w-grid">
 {times.map(t=>{
 const r=byKey.get(op+t);
 const hint=clock(t)+' · '+label+' · '+detail(r);
 return <button key={t} type="button" aria-label={hint} aria-pressed={selected===t} title={hint}
 data-kind={!r?'missing':r.p95>300?'slow':r.p95>180?'mid':'ok'} className={current===t?'chosen':''}
 onMouseEnter={()=>preview(t)} onFocus={()=>preview(t)} onBlur={()=>preview(undefined)}
 onClick={()=>pick(selected===t?undefined:t)} onKeyDown={e=>{if(e.key==='Escape'){pick(undefined);preview(undefined)}}}>
 {r?.errors?'•':''}</button>})}
 </div></div>)}
 </div>
 <div className="w-scale"><span>{clock(start)}</span><span><b>≤180</b>　181–300　<i>&gt;300 ms</i>{!compact?'　• hata':''}</span><span>{clock(end)}</span></div>
 <div className="w-read"><strong>{clock(current)}</strong>{Object.entries(names).map(([op,label])=><span key={op}>{label}　{detail(byKey.get(op+current))}</span>)}</div>
 </>}
 <div className="w-by">Developed by <b>Arif Mert Şengel</b></div>
 </section>;
}
export const plugin=new PanelPlugin(Windows).setNoPadding();
