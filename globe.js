/* A geographic point cloud projected onto a sphere. Keep the Earth on its own
   canvas so orbit animation doesn't redraw the coastline every frame. */
;(()=>{
 const $=s=>document.querySelector(s)
 const canvas=$('.sky-map canvas'), g=canvas.getContext('2d')
 if(!g||!window.landRows){
  const poster=new Image()
  poster.src='assets/globe.webp'
  poster.alt='Earth over the Americas'
  poster.className='poster'
  canvas.replaceWith(poster)
  return
 }
 const earth=document.createElement('canvas'), c=earth.getContext('2d')
 const sky=document.createElement('canvas')
 sky.className='starlight'
 sky.setAttribute('aria-hidden','true')
 $('.universe').prepend(sky)
 const beacon=$('.beacon'), city=$('.city')
 const control=id=>$('[data-control="'+id+'"]')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const pi=Math.PI,tau=pi*2,deg=pi/180
 const {sin,cos,hypot}=Math
 const stops=[
  {name:'Florida Poly',city:'Lakeland, FL',note:'Assistant professor at Florida Poly since 2024',lon:-81.97,lat:28.15,href:'contact.html'},
  {name:'Auburn University',city:'Auburn, AL',note:'Computer Science · M.S. 2019 and Ph.D. 2024',lon:-85.49,lat:32.6,href:'about.html#education'},
  {name:'JNTU Hyderabad',city:'Hyderabad, India',note:'B.Tech. in Computer Science · 2017',lon:78.39,lat:17.49,href:'about.html#education'}
 ]
 const land=[]
 let seed=805
 function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
 window.landRows.forEach((row,i)=>{
  const lat=((i+.5)/window.landRows.length-.5)*pi
  const n=Math.round(384*cos(lat))
  for(let j=0,k=0;j<n;j++){
   const lon=(j+(i%2)/2)/n*360-180
   while(k<row.length && row[k]<lon*100)k++
   if(k%2)land.push([cos(lat)*sin(lon*deg),sin(lat),cos(lat)*cos(lon*deg),rnd()])
  }
 })
 const clamp=(x,min,max)=>Math.max(min,Math.min(x,max))
 const wrap=x=>(x%360+540)%360-180
 const rings=[
  {a:1.54,b:.38,angle:-.36,color:'85,229,255',speed:.23,offset:2.45},
  {a:1.30,b:.47,angle:.79,color:'163,132,255',speed:-.18,offset:.43},
  {a:1.14,b:.66,angle:-1.04,color:'92,156,255',speed:.14,offset:4.1}
 ]
 let width,height,r,cx,cy,scale,light=false,index=0,paused=true,visible=true
 let longitude=-63,latitude=20,flight=null,drag=null,frame=0,time=0,previous=0,dirty=true
 function circle(ctx,x,y,r,color){
  ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=color;ctx.fill()
 }
 function glow(ctx,x,y,r,rgb,opacity){
  const fill=ctx.createRadialGradient(x,y,0,x,y,r)
  fill.addColorStop(0,'rgba('+rgb+','+opacity+')')
  fill.addColorStop(.32,'rgba('+rgb+','+opacity*.38+')')
  fill.addColorStop(1,'rgba('+rgb+',0)')
  circle(ctx,x,y,r,fill)
 }
 function stars(){
  const w=sky.clientWidth,h=sky.clientHeight
  sky.width=Math.round(w*scale);sky.height=Math.round(h*scale)
  const ctx=sky.getContext('2d')
  ctx.scale(scale,scale)
  seed=419
  if(light)return
  for(let i=0;i<w*h/2100;i++){
   const x=rnd()*w,y=rnd()*h
   const strength=w>900 ? (x<w*.47 ? .32 : 1) : (y<h*.4 ? .3 : 1)
   const size=.25+Math.pow(rnd(),5)*1.12
   ctx.globalAlpha=(.25+rnd()*.64)*strength
   if(size>1.15)glow(ctx,x,y,size*5,'98,177,255',.75)
   circle(ctx,x,y,size,'#bcdfff')
  }
 }
 function resize(){
  const box=canvas.getBoundingClientRect()
  width=box.width;height=box.height
  if(!width||!height)return
  scale=clamp(devicePixelRatio,1.4,2)
  canvas.width=earth.width=Math.round(width*scale)
  canvas.height=earth.height=Math.round(height*scale)
  g.setTransform(scale,0,0,scale,0,0)
  c.setTransform(scale,0,0,scale,0,0)
  r=height*.398;cx=width*.5;cy=height*.5
  light=!document.documentElement.classList.contains('dark')
  stars();dirty=true;wake()
 }
 function paintEarth(){
  c.clearRect(0,0,width,height)
  glow(c,cx,cy,r*1.26,'36,150,255',light?.5:.88)
  glow(c,cx-r*.65,cy-r*.61,r*.51,'19,187,255',.63)
  glow(c,cx+r*.65,cy+r*.52,r*.54,'128,96,255',.62)
  for(const ring of rings)orbitPath(ring,false)
  const yaw=longitude*deg,tilt=latitude*deg,roll=-.16
  const sy=sin(yaw),gy=cos(yaw),st=sin(tilt),gt=cos(tilt),sr=sin(roll),gr=cos(roll)
  function project(x,y,z){
   const dx=x*gy-z*sy,dz=x*sy+z*gy,dy=st*dz-gt*y
   return [cx+r*(dx*gr-dy*sr),cy+r*(dy*gr+dx*sr),gt*dz+st*y]
  }
  function geo(lon,lat){return project(cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon))}
  const ocean=c.createRadialGradient(cx-r*.29,cy-r*.34,0,cx,cy,r)
  for(const [p,color] of [[0,'#103861'],[.41,'#09254a'],[.79,'#081937'],[.93,'#112c56'],[.984,'#20517b'],[1,'#447d9f']])ocean.addColorStop(p,color)
  circle(c,cx,cy,r,ocean)
  c.save()
  c.beginPath();c.arc(cx,cy,r,0,tau);c.clip()
  glow(c,cx-r*.72,cy-r*.67,r*.97,'0,220,255',.23)
  glow(c,cx+r*.8,cy+r*.57,r*.94,'102,69,255',.42)
  // Meridians and parallels on the visible hemisphere.
  function grid(fn){
   c.beginPath()
   let pen=false
   for(let i=0;i<=180;i++){
    const [x,y,z]=fn(i/180)
    if(z<0){pen=false;continue}
    if(pen)c.lineTo(x,y);else c.moveTo(x,y)
    pen=true
   }
   c.stroke()
  }
  c.strokeStyle='rgba(110,205,255,.22)';c.lineWidth=.65
  for(let lat=-75;lat<=75;lat+=15)grid(t=>geo(t*tau,lat*deg))
  for(let lon=-180;lon<180;lon+=15)grid(t=>geo(lon*deg,(t-.5)*pi))
  const size=r/180
  const palette=['#6292ff','#5bafff','#50cefc','#6ce9ff','#93f7ff','#cdffff']
  for(const [a,b,d,noise] of land){
   const [x,y,z]=project(a,b,d)
   if(z<=0)continue
   const t=(cx-x+cy-y)/r
   c.globalAlpha=clamp(.58+noise*.38+.13*t,.35,.99)
   const color=palette[clamp(Math.floor(2.0+noise*2.35+t*1.6),0,5)]
   circle(c,x,y,size*(.62+noise*.46)*(.59+.41*z),color)
  }
  c.globalAlpha=1
  // Sparse points suggest depth in the oceans.
  seed=3871
  for(let i=0;i<2100;i++){
   const [x,y,z]=geo(rnd()*tau,Math.asin(rnd()*2-1))
   if(z<=0)continue
   circle(c,x,y,(.25+rnd()*.38)*size,'#5faeff50')
  }
  c.restore()
  const edge=c.createLinearGradient(cx-r,cy-r,cx+r,cy+r)
  edge.addColorStop(0,'#98fcff');edge.addColorStop(.55,'#448ae3');edge.addColorStop(1,'#b68bff')
  c.strokeStyle=edge;c.lineWidth=1.3
  c.beginPath();c.arc(cx,cy,r,0,tau);c.stroke()
  for(const ring of rings)orbitPath(ring,true)
  const place=stops[index]
  const [x,y,near]=geo(place.lon*deg,place.lat*deg)
  beacon.hidden=near<.17
  beacon.classList.toggle('west',x>width*.55)
  beacon.style.left=x+'px';beacon.style.top=y+'px'
  dirty=false
 }
 function orbitPath(o,front){
  const start=front?0:pi,end=start+pi
  c.save();c.translate(cx,cy);c.rotate(o.angle)
  c.beginPath();c.ellipse(0,0,r*o.a,r*o.b,0,start,end)
  const alpha=front ? .72 : (light ? .56 : .4)
  c.strokeStyle='rgba('+o.color+','+alpha+')'
  c.lineWidth=front?1.04:.85;c.stroke()
  if(front){
   c.strokeStyle='rgba('+o.color+',.15)';c.lineWidth=4;c.stroke()
  }
  c.restore()
 }
 function satellites(o){
  g.save();g.translate(cx,cy);g.rotate(o.angle)
  const phase=((o.offset+time*o.speed)%tau+tau)%tau
  for(let i=0;i<3;i++){
   const theta=(phase+i*tau/3)%tau
   const x=r*o.a*cos(theta),y=r*o.b*sin(theta)
   if(theta>=pi)g.globalAlpha=clamp((hypot(x,y)-r)/6,0,1)
   else g.globalAlpha=1
   if(!g.globalAlpha)continue
   const radius=(i===0?3.5:i===1?2.15:1.5)*clamp(r/200,.7,1.25)
   glow(g,x,y,radius*5,o.color,.98)
   circle(g,x,y,radius+1,'rgb('+o.color+')')
   circle(g,x,y,radius*.75,'#faffff')
  }
  g.restore()
 }
 function draw(now){
  frame=0
  if(!visible||document.hidden||!width)return
  // Limit idle motion to 30 fps. Direct manipulation can use the full refresh rate.
  if(!dirty&&!flight&&!paused&&now-previous<32){wake();return}
  if(!paused)time+=Math.min(65,now-previous)/1000
  previous=now
  if(flight){
   const t=clamp((now-flight.start)/flight.duration,0,1),ease=t*t*(3-2*t)
   longitude=flight.x+flight.dx*ease;latitude=flight.y+flight.dy*ease
   dirty=true
   if(t===1)flight=null
  }
  if(dirty)paintEarth()
  g.clearRect(0,0,width,height)
  g.drawImage(earth,0,0,width,height)
  for(const ring of rings)satellites(ring)
  if(flight||!paused)wake()
 }
 function wake(){if(visible&&!document.hidden&&!frame)frame=requestAnimationFrame(draw)}
 function moveTo(x,y){
  const dx=wrap(x-longitude)
  if(reduced.matches||paused){longitude+=dx;latitude=y;dirty=true;flight=null}
  else flight={x:longitude,y:latitude,dx,dy:y-latitude,start:performance.now(),duration:470+Math.abs(dx)*4}
  wake()
 }
 function choose(i,initial=false){
  index=(i+stops.length)%stops.length
  const place=stops[index]
  beacon.querySelector('span').textContent=place.name
  city.querySelector('span').textContent=place.city
  beacon.href=city.href=place.href
  city.setAttribute('aria-label',place.city+' · '+place.name)
  if(!initial)$('#earth-help').textContent=place.note
  moveTo(place.lon+19,place.lat-8)
 }
 function pause(value){
  paused=value
  const button=control('pause')
  button.classList.toggle('stopped',paused)
  button.title=paused?'Play motion':'Pause motion'
  button.setAttribute('aria-label',button.title)
  if(paused&&flight){longitude=flight.x+flight.dx;latitude=flight.y+flight.dy;flight=null;dirty=true}
  wake()
 }
 function rotate(x,y){
  flight=null;longitude=wrap(x);latitude=clamp(y,-78,78);dirty=true;wake()
 }
 canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  flight=null
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,lon:longitude,lat:latitude}
 }
 canvas.onpointermove=e=>{
  if(drag&&e.isPrimary)rotate(drag.lon-(e.clientX-drag.x)*68/r,drag.lat+(e.clientY-drag.y)*60/r)
 }
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>{drag=null}
 canvas.onkeydown=e=>{
  const key=e.key
  if(key==='Home'){choose(0);e.preventDefault();return}
  const change={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[key]
  if(change){e.preventDefault();rotate(longitude+change[0],latitude+change[1])}
 }
 control('prev').onclick=()=>choose(index-1)
 control('next').onclick=()=>choose(index+1)
 control('reset').onclick=()=>choose(0)
 control('pause').onclick=()=>pause(!paused)
 reduced.addEventListener('change',()=>pause(reduced.matches))
 new ResizeObserver(resize).observe($('.universe'))
 new MutationObserver(resize).observe(document.documentElement,{attributes:true,attributeFilter:['class']})
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;wake()}).observe(canvas)
 document.addEventListener('visibilitychange',wake)
 $('.navigation').hidden=$('#earth-help').hidden=false
 resize();pause(true);choose(0,true)
})()
