const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {root,read,catalog,offlinePage}=require('./assets.cjs');
const RacePool=require('./pool.cjs');
const config=require('./config.json');
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'};
function createServer(){
 const pool=new RacePool(Number(process.env.TIDEGLIDE_WORKERS)||config.workers),data=catalog(),catalogText=JSON.stringify(data),lines=new Map();
 const levels=new Set(data.drivers.map(driver=>driver.level));
 const allowedFiles=()=>{
  const current=JSON.parse(read('client/manifest.json'));
  return new Set(['Tideglide.html','client/boot.js','assets/tideglide-title.svg',...current.engine,...current.render,...current.client,...current.styles]);
 };
 let files=allowedFiles();
 const server=http.createServer(async(req,res)=>{
  const send=(status,body,type='application/json')=>{if(res.destroyed)return;res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Content-Length':Buffer.byteLength(body)});res.end(req.method==='HEAD'?undefined:body);};
  try{
   const url=new URL(req.url,'http://localhost'),name=url.pathname;
   if(req.method==='GET'||req.method==='HEAD'){
    if(name==='/api/catalog')return send(200,catalogText);
    if(name==='/api/offline'){res.setHeader('Content-Disposition','attachment; filename="Tideglide.html"');return send(200,offlinePage(),'text/html');}
    const match=name.match(/^\/api\/courses\/(\d+)\/racing-lines$/);
    if(match){const course=Number(match[1]);if(!data.courses[course])return send(404,'{}');
     if(!lines.has(course))lines.set(course,pool.run({type:'lines',course}).then(JSON.stringify).catch(err=>{lines.delete(course);throw err;}));
     return send(200,await lines.get(course));}
    const file=name==='/'?'Tideglide.html':name.slice(1);
    if(file==='Tideglide.html')files=allowedFiles();
    if(files.has(file)){res.setHeader('Cache-Control','no-cache');const target=path.join(root,file),size=fs.statSync(target).size;res.writeHead(200,{'Content-Type':types[path.extname(file)]+'; charset=utf-8','Content-Length':size});
     if(req.method==='HEAD')return res.end();fs.createReadStream(target).on('error',()=>res.destroy()).pipe(res);return;}
   }
   if(req.method==='POST'&&name==='/api/simulations'){
    let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>16384)return send(413,'{}');}
    let input;try{input=JSON.parse(body);}catch{return send(400,'{}');}
    const {course,vehicle=0,laps=1,players=data.formats[0].grid,rivals,homeDriver}=input||{};
    if(!Number.isInteger(players)||players<1||players>data.room.maxPlayers)return send(400,'{}');
    if(homeDriver!=null&&!data.drivers.some(driver=>driver.id===homeDriver))return send(400,'{}');
    if(rivals!==undefined){
     if(!Array.isArray(rivals)||rivals.length>=players)return send(400,'{}');
     for(const seat of rivals){
      if(seat===null)continue;
      if(typeof seat!=='object'||Array.isArray(seat))return send(400,'{}');
      if(seat.vehicle!=null&&(!Number.isInteger(seat.vehicle)||!data.vehicles[seat.vehicle]))return send(400,'{}');
      if(seat.driver!==undefined&&!data.drivers.some(d=>d.id===seat.driver))return send(400,'{}');
      if(seat.level!==undefined&&!levels.has(seat.level))return send(400,'{}');
     }
    }
    if(!Number.isInteger(course)||!data.courses[course]||!Number.isInteger(vehicle)||!data.vehicles[vehicle]||!Number.isInteger(laps)||laps<1||laps>3)return send(400,'{}');
    const race=await pool.run({type:'race',course,vehicle,laps,players,rivals,homeDriver});return send(200,JSON.stringify(race));
   }
   send(404,'{}');
  }catch(error){send(error.status||500,JSON.stringify({error:error.message}));}
 });
 server.on('close',()=>pool.close());return server;
}
if(require.main===module){
 const port=Number(process.env.TIDEGLIDE_PORT||config.port),host=process.env.TIDEGLIDE_HOST||config.host;
 const server=createServer();server.on('error',e=>{console.error(e.message);process.exitCode=1;});
 server.listen(port,host,()=>console.log('TIDEGLIDE  http://'+(host.includes(':')?'['+host+']':host)+':'+server.address().port));
}
module.exports={createServer};
