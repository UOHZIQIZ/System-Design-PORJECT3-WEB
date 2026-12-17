const path = require("node:path");
const fs = require("node:fs");
const {webpack} = require("next/dist/compiled/webpack/webpack");
const postcss = require("postcss");
const tailwind = require("@tailwindcss/postcss");
const swc = require("next/dist/build/swc");
const root = path.resolve(__dirname,"..");
async function main(){
  const cssFile=path.join(root,"app/globals.css");
  const css=await postcss([tailwind({base:root})]).process(fs.readFileSync(cssFile,"utf8"),{from:cssFile});
  fs.mkdirSync(path.join(root,"pages-assets"),{recursive:true});
  fs.writeFileSync(path.join(root,"pages-assets/style.css"),css.css);
  await new Promise((resolve,reject)=>webpack({mode:"production",context:root,target:"web",entry:"./pages-client/main.tsx",output:{path:path.join(root,"pages-assets"),filename:"research.js"},resolve:{extensions:[".tsx",".ts",".js"]},module:{rules:[{test:/\.tsx?$/,exclude:/node_modules/,use:path.join(root,"pages-client/tsx-loader.cjs")}]},optimization:{minimize:false}},(err,stats)=>{if(err||stats.hasErrors()) reject(err||new Error(stats.toString({all:false,errors:true})));else { console.log(stats.toString({all:false,assets:true}));resolve();}}));
  await swc.loadBindings();
  const bundle = path.join(root,"pages-assets/research.js");
  const minified = await swc.minify(fs.readFileSync(bundle,"utf8"),{compress:true,mangle:true,format:{comments:"some"}});
  fs.writeFileSync(bundle,minified.code);
}
main().catch(e=>{console.error(e);process.exit(1)});
