import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath}from'node:url';
const root=path.resolve(fileURLToPath(new URL('../',import.meta.url))),out=path.join(root,'character');
http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost:4173');if(url.pathname==='/'){res.writeHead(302,{Location:'/character/rig.html'}).end();return;}
if(req.method==='POST'&&url.pathname==='/backhair-evidence'){
 let size=0,chunks=[];req.on('data',b=>{size+=b.length;if(size>25000000)req.destroy();else chunks.push(b);});
 req.on('end',()=>{try{const data=JSON.parse(Buffer.concat(chunks)),folder=path.resolve(root,'../evidence/backhair-v3');fs.mkdirSync(folder,{recursive:true});
  for(const [name,image] of Object.entries(data.images??{})){if(!/^[a-z0-9-]+$/.test(name)||!image.startsWith('data:image/png;base64,'))throw Error('Invalid backhair capture');fs.writeFileSync(path.join(folder,name+'.png'),Buffer.from(image.split(',')[1],'base64'));}
  fs.writeFileSync(path.join(folder,'browser-validation.json'),JSON.stringify(data.report,null,2));res.end('saved');
 }catch(e){res.writeHead(400).end(String(e));}});return;
}
if(req.method==='POST'&&url.pathname==='/expression-evidence'){
 let size=0,chunks=[];req.on('data',b=>{size+=b.length;if(size>15000000)req.destroy();else chunks.push(b);});
 req.on('end',()=>{try{
  const data=JSON.parse(Buffer.concat(chunks)),folder=path.resolve(root,'../evidence/expression-depth');fs.mkdirSync(folder,{recursive:true});
  for(const [name,image] of Object.entries(data.images??{})){if(!/^(Angry|Scared|Hungry)-(front|45|side|back)$/.test(name)||!image.startsWith('data:image/png;base64,'))throw Error('Invalid expression capture');fs.writeFileSync(path.join(folder,name+'.png'),Buffer.from(image.split(',')[1],'base64'));}
  fs.writeFileSync(path.join(folder,'browser-validation.json'),JSON.stringify(data.report,null,2));res.end('saved');
 }catch(e){res.writeHead(400).end(String(e));}});return;
}
if(url.pathname.startsWith('/deliverables/')){const name=decodeURIComponent(url.pathname.slice('/deliverables/'.length));if(!['花仙子.html','花仙子-dynamics.html'].includes(name)){res.writeHead(404).end();return;}fs.readFile(path.join(root,'..',name),(e,data)=>{if(e){res.writeHead(404).end();return;}res.setHeader('Content-Type','text/html; charset=utf-8');res.end(data);});return;}
if(req.method==='POST'&&url.pathname==='/hair-evidence'){let body='';req.on('data',b=>{body+=b;if(body.length>100000)req.destroy();});req.on('end',()=>{try{fs.writeFileSync(path.join(out,'hair-live-validation.json'),JSON.stringify(JSON.parse(body),null,2));res.end('saved');}catch{res.writeHead(400).end();}});return;}
if(req.method==='POST'&&url.pathname==='/evidence'){let size=0,chunks=[];req.on('data',b=>{size+=b.length;if(size>15000000)req.destroy();else chunks.push(b);});req.on('end',()=>{try{const data=JSON.parse(Buffer.concat(chunks)),prefix=data.report?.loadedFrom==='flower-fairy-rigged.glb'?'rig-':'';for(const name of ['front','side','back','three'])if(data.images?.[name])fs.writeFileSync(path.join(out,prefix+name+'.png'),Buffer.from(data.images[name].split(',')[1],'base64'));fs.writeFileSync(path.join(out,prefix+'validation.json'),JSON.stringify(data.report,null,2));res.end('saved');}catch(e){res.writeHead(400).end(String(e));}});return;}
const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}fs.readFile(file,(e,data)=>{if(e){res.writeHead(404).end();return;}res.setHeader('Content-Type',({'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html; charset=utf-8','.glb':'model/gltf-binary','.png':'image/png','.json':'application/json'})[path.extname(file)]||'application/octet-stream');res.end(data);});}).listen(4173,'127.0.0.1',()=>console.log('http://localhost:4173/character/index.html'));
