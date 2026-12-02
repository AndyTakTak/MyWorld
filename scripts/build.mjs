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
for(const name of ['main.js','car-model.js','vehicle-physics.js','free-camera.js','economy.js','road.js','world-map.js','world2d.js','world-render.js'])fs.copyFileSync(path.join(root,'walk',name),path.join(source,'src',name));
fs.copyFileSync(path.join(root,'walk','index.html'),path.join(source,'src','index.html'));
// Original train source is retained; the new 2D world renders its own independent railway.
execFileSync(npm,['install','--no-audit','--no-fund'],{cwd:source,stdio:'inherit',shell:process.platform==='win32'});
execFileSync(npm,['run','build'],{cwd:source,stdio:'inherit',shell:process.platform==='win32'});
const out=path.join(root,'dist');fs.mkdirSync(out,{recursive:true});
fs.copyFileSync(path.join(source,'index.html'),path.join(out,'index.html'));
fs.copyFileSync(path.join(source,'LICENSE'),path.join(out,'LICENSE'));
console.log('MyWorld built: dist/index.html');
