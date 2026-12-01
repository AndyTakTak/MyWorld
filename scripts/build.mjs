import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root,'.build','golden-line');
const sha = '279ad16b35cb5518c3bb581a433df336e0761625';
const git = (args, cwd=source) => execFileSync('git',args,{cwd,stdio:'inherit'});
const npm = process.platform==='win32'?'npm.cmd':'npm';
fs.mkdirSync(path.dirname(source),{recursive:true});
if (!fs.existsSync(path.join(source,'.git'))) {
  fs.mkdirSync(source,{recursive:true});
  git(['init']);
  git(['remote','add','origin','https://github.com/StarKnightt/golden-line.git']);
}
try { execFileSync('git',['cat-file','-e',sha+'^{commit}'],{cwd:source,stdio:'ignore'}); }
catch { git(['fetch','--depth=1','origin',sha]); }
git(['checkout','--detach','--force',sha]);
const actual = execFileSync('git',['rev-parse','HEAD'],{cwd:source,encoding:'utf8'}).trim();
if(actual!==sha) throw Error('Unexpected upstream commit');
for(const name of ['main.js','car-model.js','vehicle-physics.js','free-camera.js','economy.js','road.js','world-map.js'])fs.copyFileSync(path.join(root,'walk',name),path.join(source,'src',name));
fs.copyFileSync(path.join(root,'walk','index.html'),path.join(source,'src','index.html'));
// Disable train-emitted tunnel lighting, retaining the original architecture.
const structures=path.join(source,'src','structures','index.js');
let code=fs.readFileSync(structures,'utf8');
const start=code.indexOf('    const { consist } = ctx;');
const end=code.indexOf('    u.head.value.set(head.x, head.y, head.z - frame.originZ);',start);
if(start<0||end<0) throw Error('Upstream tunnel patch not found');
const tail='    u.head.value.set(head.x, head.y, head.z - frame.originZ);';
code=code.slice(0,start)+'    u.engine.value = 0;\n    u.cab.value.set(0, -10000, 0);\n    u.head.value.set(0, -10000, 0);'+code.slice(end+tail.length);
// The road occupies the old railway formation. Retain the bridge and tunnel shells, not the rails.
const trackway='  const trackway = createTrackway(shared);';
if(!code.includes(trackway))throw Error('Trackway patch not found');
code=code.replace(trackway,'  const trackway = { update(){}, *add(){}, remove(){}, warmup(){} };');
fs.writeFileSync(structures,code);
execFileSync(npm,['install','--no-audit','--no-fund'],{cwd:source,stdio:'inherit',shell:process.platform==='win32'});
execFileSync(npm,['run','build'],{cwd:source,stdio:'inherit',shell:process.platform==='win32'});
const out=path.join(root,'dist');fs.mkdirSync(out,{recursive:true});
fs.copyFileSync(path.join(source,'index.html'),path.join(out,'index.html'));
fs.copyFileSync(path.join(source,'LICENSE'),path.join(out,'LICENSE'));
console.log('MyWorld built: dist/index.html');
