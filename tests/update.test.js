const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const {createRar,readRar}=require("../cmd/rar-store");
const {applyPackage,hash}=require("../cmd/update");

function fixture(t) {
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"learn-update-"));
    t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
    fs.mkdirSync(path.join(root,"cmd"));
    fs.mkdirSync(path.join(root,"tests"));
    fs.mkdirSync(path.join(root,"workspace"));
    fs.writeFileSync(path.join(root,"workspace","keep.js"),"keep");
    fs.mkdirSync(path.join(root,".git"));
    fs.writeFileSync(path.join(root,".git","HEAD"),"keep git");
    fs.writeFileSync(path.join(root,"README.md"),"old");
    fs.writeFileSync(path.join(root,"package.json"),JSON.stringify({version:"0.1.0"}));
    fs.writeFileSync(path.join(root,"tests","basic.test.js"),"require('node:test')('ok',()=>{});");
    return root;
}
function packageFile(root,extra,from="0.1.0",corrupt=false) {
    const files=new Map([["package.json",Buffer.from(JSON.stringify({version:"0.1.1"}))],...Object.entries(extra).map(([k,v])=>[k,Buffer.from(v)])]);
    const items=[...files].map(([p,b])=>({path:p,sha256:hash(b)}));
    if(corrupt) items[1].sha256="00";
    files.set("update-manifest.json",Buffer.from(JSON.stringify({format:1,from,to:"0.1.1",files:items})));
    const archive=path.join(root,"update.rar");
    fs.writeFileSync(archive,createRar(files));
    return archive;
}
test("RAR stored round-trip",()=>{
    const data=Buffer.from("contenido");
    assert.deepEqual(readRar(createRar(new Map([["README.md",data]]))).get("README.md"),data);
});
test("Reject corrupted RAR",()=>{
    const b=createRar(new Map([["README.md",Buffer.from("content")]]));
    b[b.length-8]^=1;
    assert.throws(()=>readRar(b),/checksum/);
});
test("Apply update, create file, back up original and preserve workspace and Git",t=>{
    const root=fixture(t);
    const result=applyPackage(root,packageFile(root,{"README.md":"new","documentation/guide.md":"new guide"}));
    assert.equal(result.version,"0.1.1");
    assert.equal(fs.readFileSync(path.join(root,"README.md"),"utf8"),"new");
    assert.equal(fs.readFileSync(path.join(root,"documentation","guide.md"),"utf8"),"new guide");
    assert.equal(fs.readFileSync(path.join(result.backup,"README.md.bak"),"utf8"),"old");
    assert.equal(fs.readFileSync(path.join(root,"workspace","keep.js"),"utf8"),"keep");
    assert.equal(fs.readFileSync(path.join(root,".git","HEAD"),"utf8"),"keep git");
});
test("Reject wrong installed version",t=>{
    const root=fixture(t);
    assert.throws(()=>applyPackage(root,packageFile(root,{"README.md":"new"},"0.0.9")),/Version mismatch/);
    assert.equal(fs.readFileSync(path.join(root,"README.md"),"utf8"),"old");
});
test("Reject protected paths and path traversal",t=>{
    const root=fixture(t);
    for(const p of ["workspace/keep.js","../README.md",".git/config"]) assert.throws(()=>applyPackage(root,packageFile(root,{[p]:"bad"})),/Forbidden/);
});
test("Reject mismatching manifest hash before mutation",t=>{
    const root=fixture(t);
    assert.throws(()=>applyPackage(root,packageFile(root,{"README.md":"new"},"0.1.0",true)),/checksum mismatch/);
    assert.equal(fs.readFileSync(path.join(root,"README.md"),"utf8"),"old");
});
test("Roll back changed and created files when regression fails",t=>{
    const root=fixture(t);
    const archive=packageFile(root,{"README.md":"new","documentation/new.md":"new","tests/fail.test.js":"require('node:test')('fail',()=>{throw Error('expected failure')});"});
    assert.throws(()=>applyPackage(root,archive),/rollback completed/);
    assert.equal(JSON.parse(fs.readFileSync(path.join(root,"package.json"))).version,"0.1.0");
    assert.equal(fs.readFileSync(path.join(root,"README.md"),"utf8"),"old");
    assert.equal(fs.existsSync(path.join(root,"documentation","new.md")),false);
    assert.equal(fs.existsSync(path.join(root,"tests","fail.test.js")),false);
});
