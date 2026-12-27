import {buildSync} from 'esbuild';import fs from 'fs';
const js=buildSync({entryPoints:['app.js'],bundle:true,minify:true,format:'esm',write:false,target:'safari15'}).outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const d='node_modules/@fontsource/marck-script/files/';
const f=['cyrillic','latin'].map((s,i)=>`@font-face{font-family:"Marck Script";src:url(data:font/woff2;base64,${fs.readFileSync(d+`marck-script-${s}-400-normal.woff2`).toString('base64')}) format("woff2");unicode-range:${i?'U+0000-00FF,U+2000-206F':'U+0400-045F,U+0490-0491,U+2116'}}`).join('\n');
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.html',fs.readFileSync('shell.html','utf8').replace('/*FONT*/',()=>f).replace('/*APP*/',()=>js));
console.log(fs.statSync('dist/index.html').size);
