// Apply a versioned, manifest-verified overlay without deleting workspace or Git.
const fs = require("node:fs");
const path = require("node:path");
const { createHash, randomUUID } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { readRar, LIMIT } = require("./rar-store");
const hash = data => createHash("sha256").update(data).digest("hex");
const VERSION = /^\d+\.\d+\.\d+$/;
function later(a,b) {
    const x=a.split(".").map(Number),y=b.split(".").map(Number);
    for(let i=0;i<3;i++) if(x[i]!==y[i]) return x[i]>y[i];
    return false;
}
function allowed(name) {
    const parts = name.split("/");
    if (parts.some(p => !/^[A-Za-z0-9_.-]+$/.test(p) || p==="." || p===".." || p.endsWith(".") || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p))) return false;
    if (parts.length===1) return ["package.json","README.md","CHANGELOG.md",".gitignore"].includes(name);
    if (!["src","tests","verification","documentation","cmd","infrastructure"].includes(parts[0])) return false;
    if (parts.slice(1).some(p => p.startsWith(".") || ["node_modules","backups","applied"].includes(p.toLowerCase()))) return false;
    // Próxima etapa: infraestructura versionada, no datos ni secretos.
    if (parts[0] === "infrastructure") {
        return /^(?:infrastructure\/(?:compose(?:\.[a-z0-9-]+)?\.ya?ml|README\.md)|infrastructure\/docker\/(?:[a-z0-9-]+\/)*Dockerfile|infrastructure\/scripts\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.(?:ps1|cmd|sh))$/.test(name);
    }
    return parts[0] !== "cmd" || (parts.length === 2 && /^(update|rar-store|pack-update)\.js$/.test(parts[1]));
}
function safeTarget(root,name) {
    let current=root;
    for (const component of name.split("/")) {
        current=path.join(current,component);
        try {
            if(fs.lstatSync(current).isSymbolicLink()) throw new Error("Symbolic link refused: "+name);
        } catch(e) { if(e.code!=="ENOENT") throw e; }
    }
    return current;
}
function applyPackage(root,archive) {
    root=fs.realpathSync(root);
    if (fs.statSync(archive).size>LIMIT) throw new Error("Archive too large");
    const files=readRar(fs.readFileSync(archive));
    const manifest=JSON.parse(files.get("update-manifest.json")?.toString() || "null");
    if(!manifest || manifest.format!==1 || !VERSION.test(manifest.from) || !VERSION.test(manifest.to) || !later(manifest.to,manifest.from) || !Array.isArray(manifest.files)) throw new Error("Invalid update manifest");
    const version=JSON.parse(fs.readFileSync(safeTarget(root,"package.json"),"utf8")).version;
    if(version!==manifest.from) throw new Error("Version mismatch: installed "+version+", required "+manifest.from);
    const listed=new Set();
    for(const item of manifest.files) {
        if(!item || typeof item.path!=="string" || !allowed(item.path) || listed.has(item.path.toLowerCase())) throw new Error("Forbidden or duplicate update path: "+item?.path);
        listed.add(item.path.toLowerCase());
        const data=files.get(item.path);
        if(!data || hash(data)!==item.sha256) throw new Error("Manifest checksum mismatch: "+item.path);
        const dest=safeTarget(root,item.path);
        if(fs.existsSync(dest) && !fs.statSync(dest).isFile()) throw new Error("Target is not a regular file: "+item.path);
    }
    if(files.size!==listed.size+1 || !files.has("package.json") || !listed.has("package.json") || JSON.parse(files.get("package.json")).version!==manifest.to) throw new Error("Unexpected files or missing target version");
    const lock=safeTarget(root,"cmd/.update.lock");
    const backup=safeTarget(root,"cmd/backups/"+manifest.from+"-"+randomUUID());
    const fd=fs.openSync(lock,"wx");
    const touched=[];
    try {
        fs.mkdirSync(backup,{recursive:true});
        const journal=manifest.files.map(item=>({path:item.path, existed:fs.existsSync(safeTarget(root,item.path))}));
        for(const item of journal) {
            if(!item.existed) continue;
            const dest=path.join(backup,item.path+".bak");
            fs.mkdirSync(path.dirname(dest),{recursive:true});
            fs.copyFileSync(safeTarget(root,item.path),dest);
        }
        fs.writeFileSync(path.join(backup,"journal.json"),JSON.stringify({from:manifest.from,to:manifest.to,files:journal},null,2));
        for(const item of journal) {
            const dest=safeTarget(root,item.path);
            fs.mkdirSync(path.dirname(dest),{recursive:true});
            touched.push(item);
            fs.writeFileSync(dest,files.get(item.path));
        }
        // Always run the installed project's regression suite.
        const env={...process.env};
        delete env.NODE_TEST_CONTEXT;
        const output=execFileSync(process.execPath,["--test","--test-reporter=tap"],{cwd:root,env,encoding:"utf8",timeout:120000,maxBuffer:4*1024*1024});
        const count=Number(output.match(/^# tests (\d+)\r?$/m)?.[1] || 0);
        if(count<1 || !/^# fail 0\r?$/m.test(output) || !/^# pass (\d+)\r?$/m.test(output) || Number(output.match(/^# pass (\d+)\r?$/m)[1])!==count) throw new Error("Regression gate incomplete");
        console.log("Regression gate: "+count+" passed");
        return {version:manifest.to,files:journal.length,backup};
    } catch(error) {
        const failures=[];
        for(const item of touched.reverse()) {
            try {
                const dest=safeTarget(root,item.path);
                if(item.existed) fs.copyFileSync(path.join(backup,item.path+".bak"),dest);
                else fs.rmSync(dest,{force:true});
            } catch(e) { failures.push(item.path+": "+e.message); }
        }
        throw new Error("Update failed; "+(failures.length?"rollback incomplete: "+failures.join("; "):"file rollback completed")+". Backup: "+backup+"; "+error.message);
    } finally {
        fs.closeSync(fd);
        fs.unlinkSync(lock);
    }
}
function main() {
    const root=path.resolve(__dirname,"..");
    const arg=process.argv[2];
    const candidates=fs.readdirSync(__dirname).filter(n=>/^Learn_IA_FACTORY_update_v\d+\.\d+\.\d+\.rar$/.test(n));
    const name=arg || (candidates.length===1?candidates[0]:null);
    if(!name || !candidates.includes(name)) throw new Error("Place exactly one Learn_IA_FACTORY_update_vX.Y.Z.rar in cmd, or pass its filename.");
    const archive=path.join(__dirname,name);
    const result=applyPackage(root,archive);
    console.log("Updated to "+result.version+"; files: "+result.files+"; backup: "+result.backup);
    try {
        const dir=safeTarget(root,"cmd/applied");
        fs.mkdirSync(dir,{recursive:true});
        // Never overwrite an existing archive.
        const dest=path.join(dir,name);
        if(fs.existsSync(dest)) throw new Error("Applied archive already exists");
        fs.renameSync(archive,dest);
    } catch(e) { console.warn("Update applied; archive could not be moved: "+e.message); }
}
if(require.main===module) {
    try { main(); } catch(e) { console.error(e.message); process.exitCode=1; }
}
module.exports={applyPackage,allowed,hash};
