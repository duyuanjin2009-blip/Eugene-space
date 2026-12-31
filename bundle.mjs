import {sandboxGame} from './public/package-rules.js'
import {installFrameClock} from './public/frame-clock.js'
import {build} from 'esbuild'
import {mkdirSync,rmSync,writeFileSync,copyFileSync} from 'node:fs'
const outdir='public/vendor'
rmSync(outdir,{recursive:true,force:true})
mkdirSync('tmp/entries',{recursive:true})
const extras={
 media61:"export {GIFEncoder,quantize,applyPalette} from 'gifenc';export {default as exifr} from 'exifr'",
 flash61:"export {ESPLoader, Transport} from 'esptool-js'",
 handtype:"export {Font,Glyph,Path} from 'opentype.js'",
 convertmd:"export {default as Turndown} from 'turndown';export {gfm} from 'turndown-plugin-gfm'",
 pinyin:"export {pinyin} from 'pinyin-pro'",
 pdfedit:"export {PDFDocument,degrees} from 'pdf-lib'",
 capture:"export {toBlob} from 'html-to-image'",
}
const entries={
 rich:"export {marked} from 'marked';export {default as clean} from 'dompurify';export {default as hl} from 'highlight.js/lib/common';export {default as math} from 'katex';import 'katex/dist/katex.min.css';import 'highlight.js/styles/github-dark.min.css'",
 graph:"export {default} from 'mermaid'",
 store:"export * from 'idb-keyval'",
 traditional:"export {Converter} from 'opencc-js/cn2t'",
 model:"export * from 'three';export {STLLoader} from 'three/addons/loaders/STLLoader.js';export {OBJLoader} from 'three/addons/loaders/OBJLoader.js';export {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';export {OrbitControls} from 'three/addons/controls/OrbitControls.js'",
 word:"export {default} from 'mammoth/mammoth.browser.js'",
 book:"export {default} from 'exceljs/dist/exceljs.min.js'",
 pdf:"export * from 'pdfjs-dist/build/pdf.mjs'",
 format:"export {format} from 'prettier/standalone';export * as html from 'prettier/plugins/html';export * as css from 'prettier/plugins/postcss';export * as babel from 'prettier/plugins/babel';export * as estree from 'prettier/plugins/estree'"
}
for(const [k,v] of Object.entries(entries))writeFileSync('tmp/entries/'+k+'.js',v)
await build({entryPoints:Object.keys(entries).map(k=>'tmp/entries/'+k+'.js'),outdir,format:'esm',splitting:true,chunkNames:'deps/[name]-[hash]',bundle:true,platform:'browser',minify:true,legalComments:'eof',loader:{'.woff2':'file','.woff':'file','.ttf':'file'}})
copyFileSync('node_modules/pdfjs-dist/build/pdf.worker.min.mjs',outdir+'/pdf.worker.js')
for(const [name,contents] of Object.entries(extras))await build({stdin:{contents,resolveDir:process.cwd()},outfile:outdir+'/'+name+'.js',format:'esm',bundle:true,platform:'browser',minify:true,legalComments:'eof'})
await build({entryPoints:['cover-frame.js'],outfile:outdir+'/cover-frame.js',format:'iife',bundle:true,platform:'browser',minify:true,legalComments:'inline'})

writeFileSync(outdir+'/sandbox-game.js','('+sandboxGame.toString()+')()')
writeFileSync(outdir+'/frame-clock.js','('+installFrameClock.toString()+')()')

import {readFileSync} from 'node:fs'
writeFileSync('shell35.js','export const shell='+JSON.stringify(readFileSync('public/index.html','utf8'))+',headers='+JSON.stringify(readFileSync('public/_headers','utf8'))+'\n')

// Match packages authored for r170 without allowing general third-party scripts.
const addons=['utils/BufferGeometryUtils','geometries/RoundedBoxGeometry','postprocessing/EffectComposer','postprocessing/RenderPass','postprocessing/OutputPass','postprocessing/UnrealBloomPass']
await build({stdin:{contents:["export * from 'three170'",...addons.map(name=>"export * from 'three170/addons/"+name+".js'")].join('\n'),resolveDir:process.cwd()},alias:{three:'three170'},outfile:outdir+'/r170.js',format:'esm',bundle:true,minify:true,legalComments:'inline',banner:{js:'/* '+readFileSync('node_modules/three170/LICENSE','utf8')+' */'}})
await build({stdin:{contents:"export {getCountries,getCountryCallingCode,parsePhoneNumberFromString} from 'libphonenumber-js/min'",resolveDir:process.cwd()},outfile:outdir+'/phone6.js',format:'esm',bundle:true,minify:true,banner:{js:'/* '+readFileSync('node_modules/libphonenumber-js/LICENSE','utf8')+' */'}})
