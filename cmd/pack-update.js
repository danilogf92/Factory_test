// Usage: node cmd/pack-update.js 0.1.0 0.1.1 update-files output.rar
const fs=require("node:fs");
const path=require("node:path");
const {createRar}=require("./rar-store");
const {allowed,hash}=require("./update");
function pack(from,to,source,output) {
    if(!/^\d+\.\d+\.\d+$/.test(from) || !/^\d+\.\d+\.\d+$/.test(to)) throw new Error("Invalid version");
    const files=new Map();
    function walk(dir,prefix="") {
        for(const entry of fs.readdirSync(dir,{withFileTypes:true})) {
            const name=prefix+entry.name, p=path.join(dir,entry.name);
            if(entry.isDirectory()) walk(p,name+"/");
            else if(entry.isFile() && allowed(name)) files.set(name,fs.readFileSync(p));
            else throw new Error("Unsupported package path: "+name);
        }
    }
    walk(source);
    if(!files.has("package.json") || JSON.parse(files.get("package.json")).version!==to) throw new Error("Include package.json with target version");
    const manifest={format:1,from,to,files:[...files].map(([p,data])=>({path:p,sha256:hash(data)}))};
    files.set("update-manifest.json",Buffer.from(JSON.stringify(manifest,null,2)));
    fs.writeFileSync(output,createRar(files),{flag:"wx"});
}
if(require.main===module) {
    try { pack(...process.argv.slice(2)); } catch(e) { console.error(e.message); process.exitCode=1; }
}
module.exports={pack};
