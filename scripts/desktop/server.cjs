// Standalone development server. No .env, backend, external network or Android assets.
const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const app = express();
const web = path.resolve(__dirname, '../../www');
const read = file => fs.readFileSync(file, 'utf8');
let port = Number(process.env.DESKTOP_PORT || 17651);
app.disable('x-powered-by');
app.use((req,res,next)=>{
  if(req.headers.host !== '127.0.0.1:'+port)return res.sendStatus(403);
  res.set('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'");
  res.set('Permissions-Policy','geolocation=()');
  next();
});
app.get('/',(_,res)=>res.sendFile(path.join(__dirname,'desktop.html')));
app.get('/favicon.ico',(_,res)=>res.sendStatus(204));
app.get('/entry.js',(_,res)=>res.sendFile(path.join(__dirname,'entry.js')));
app.get('/start.html',(_,res)=>res.send(read(path.join(web,'login.html'))
  .replace('js/pages/login.js','entry.js').replace('<body','<body style="visibility:hidden"')));
for(const name of ['ai','sync','runtime','weather']){
  const source=read(path.join(web,'js',name+'.js'))+'\n'+read(path.join(__dirname,name+'.js'));
  app.get('/js/'+name+'.js',(_,res)=>res.type('js').send(source));
}
app.use(express.static(web));
const server=app.listen(port,'127.0.0.1',()=>{
  port=server.address().port;
  console.log('衣先知电脑演示 http://127.0.0.1:'+port+'/   Ctrl+C 退出');
});
module.exports=server;
