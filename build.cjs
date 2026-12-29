// Run with node build.cjs to export one offline HTML file, no dependencies required.
const fs = require('node:fs');
const read = name => fs.readFileSync(name,'utf8');
const js = [];
let html = read('index.html')
  .replace(/<script defer src="\.\/(.+?)"><\/script>/g, (_,file)=>{
    js.push('<script>\n' + read(file).replace(/<\/script/gi,'<\\/script') + '\n</script>');
    return '';
  })
  .replace(/<link rel="stylesheet" href="\.\/(.+?)">/g,(_,file)=>
    '<style>\n'+read(file).replace("url('./assets/meadow.png')","var(--meadow)")+'\n</style>')
  .replace('src="./assets/meadow.png"','')
  .replace('</body>',()=>['<!-- lunar-javascript 1.8.2',read('vendor/LICENSE'),'-->',
    `<script>
    (function () {
      const raw = atob("${fs.readFileSync('assets/meadow.png').toString('base64')}");
      const bytes = new Uint8Array(raw.length);
      for (let i=0;i<raw.length;i++) bytes[i] = raw.charCodeAt(i);
      const src = URL.createObjectURL(new Blob([bytes],{type:"image/png"}));
      document.getElementById("wallpaper").src = src;
      document.documentElement.style.setProperty("--meadow","url("+src+")");
    })();
    </script>`,
    ...js,'</body>'].join('\n'));
fs.writeFileSync('晴日历.html',html);
console.log('已导出晴日历.html');
