import http from 'node:http';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const html=fileURLToPath(new URL('../dist/index.html',import.meta.url));
if(!fs.existsSync(html)) throw Error('Run npm run build first.');
http.createServer((req,res)=>{
 if(req.url!=='/'&&req.url!=='/index.html'){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
 fs.createReadStream(html).pipe(res);
}).listen(4173,'127.0.0.1',()=>console.log('MyWorld: http://localhost:4173'));
