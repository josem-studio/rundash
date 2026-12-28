// NextRun • Scriptable
const base='https://josem-studio.github.io/rundash/nextrun/'
const fm=FileManager.local(), path=fm.joinPath(fm.documentsDirectory(),'nr-summary-v1.json')
let data, offline=false
try{
 const req=new Request(base+'data/resumen.json?t='+Date.now())
 req.timeoutInterval=8
 const fresh=await req.loadJSON()
 if(!fresh.semana||!fresh.forma||!Date.parse(fresh.generado))throw Error()
 data=fresh
 try{fm.writeString(path,JSON.stringify(data))}catch{}
}catch{
 offline=true
 try{data=JSON.parse(fm.readString(path))}catch{}
}
const w=new ListWidget(), size=config.widgetFamily||'medium', mini=size==='small', large=size==='large'
w.setPadding(14,15,13,15)
const gradient=new LinearGradient()
gradient.colors=[new Color('202821'),new Color('111515'),new Color('0B0D10')]
gradient.locations=[0,.48,1]
gradient.startPoint=new Point(0,0)
gradient.endPoint=new Point(1,1)
w.backgroundGradient=gradient
w.url=base+'#plan'
w.refreshAfterDate=new Date(Date.now()+30*60000)
const lime='C6F36B', muted='ACB8B3', white='F5F7F1', amber='FFBB72'
function row(parent=w){const r=parent.addStack();r.layoutHorizontally();r.centerAlignContent();return r}
function label(p,t,n,c=white,b=true){
 const l=p.addText(String(t));l.font=b?Font.boldSystemFont(n):Font.systemFont(n)
 l.textColor=new Color(c);l.lineLimit=1;l.minimumScaleFactor=.68;return l
}
const fmt=x=>Number(x||0).toFixed(1).replace('.',',').replace(/,0$/,'')
const top=row()
label(top,'↗  NextRun',13,lime)
top.addSpacer()
if(data){
 const s=data.semana,f=data.forma,h=data.hoy||{},next=data.siguiente
 const stamp=new Date(data.generado), stale=Date.now()-stamp.getTime()>10800000
 const time=new DateFormatter();time.dateFormat='HH:mm';time.timeZone='Europe/Madrid'
 label(top,offline?'Sin red':stale?'Sin actualizar':time.string(stamp),10,offline||stale?amber:muted)
 w.addSpacer()
 const line=row()
 label(line,fmt(s.km_hechos),mini?30:36,white)
 label(line,' / '+fmt(s.objetivo_km)+' km',mini?13:17,muted,false)
 line.addSpacer()
 if(!mini)label(line,(s.pct||0)+'%',20,lime)
 w.addSpacer(5)
 const ctx=new DrawContext()
 ctx.size=new Size(600,14);ctx.opaque=false;ctx.respectScreenScale=false
 const pct=Math.min(1,Math.max(0,(s.km_hechos||0)/(s.objetivo_km||1)))
 for(let i=0;i<40;i++){
  ctx.setFillColor(new Color(i<Math.round(pct*40)?lime:'34403C'))
  ctx.fillRect(new Rect(i*15,0,11,14))
 }
 const bar=w.addImage(ctx.getImage());bar.imageSize=new Size(mini?125:290,6);bar.resizable=true;bar.applyFittingContentMode()
 w.addSpacer(6)
 const info=row()
 label(info,s.restante_km?'Faltan '+fmt(s.restante_km)+' km':'Objetivo cumplido',11,muted,false)
 if(!mini){info.addSpacer();label(info,'BCN  ·  '+f.dias_para_la_maraton+' días',11,muted)}
 w.addSpacer()
 const active=h.km_real>0||h.bici_real>0||h.tipo==='descanso'?next:h
 label(w,offline||stale?'Consulta la última sesión en la web':active?.titulo?(active===next?active.dia:'Hoy')+'  ·  '+active.titulo+(active.km_plan?'  '+fmt(active.km_plan)+' km':''):'Ver plan',mini?12:14,lime)
 if(large){
  w.addSpacer(9)
  const detail=label(w,active?.detalle||'',13,muted,false);detail.lineLimit=2
  w.addSpacer()
  for(const d of s.dias||[]){
   const r=row()
   label(r,d.dia+'   '+d.titulo,12,d.fecha===h.fecha?lime:white,false);r.addSpacer()
   label(r,d.km_real?fmt(d.km_real)+' km ✓':d.bici_real?'Bici':d.km_plan?fmt(d.km_plan)+' km':'—',12,muted)
   w.addSpacer(3)
  }
 }
}else{w.addSpacer();label(w,'Sin datos · abre NextRun',13,amber)}
Script.setWidget(w)
if(!config.runsInWidget)await w.presentMedium()
Script.complete()
