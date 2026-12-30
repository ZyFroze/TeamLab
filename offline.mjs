// 离线打包脚本由 OpenAI Codex（GPT-6 系列）辅助生成，负责内联脚本和样式并复制图片。
import {build} from 'vite';
import fs from 'node:fs';
const result=await build({configFile:false,base:'./',build:{write:false,assetsInlineLimit:5000000,rolldownOptions:{output:{codeSplitting:false}}}});
const files=result.output, js=files.filter(f=>f.type==='chunk');
if(js.length!==1)throw Error('Expected one bundle');
const css=files.filter(f=>f.fileName.endsWith('.css')).map(f=>f.source).join(' ');
const html=fs.readFileSync('index.html','utf8').replace('</head>',()=>'<style>'+css+'</style></head>').replace(/<script type="module"[^>]*><\/script>/,()=>'<script type="module">'+js[0].code.replaceAll('</script','<\\/script')+'</script>');
fs.writeFileSync('../index.html',html);
fs.cpSync('public','../public',{recursive:true});
