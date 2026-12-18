import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {openDatabase} from './database/db.js';
import {AppError,fail,secret,digest,hashPassword,verifyPassword,uid,now,today,str,publicUser,audit,getSnapshot,mutate} from './domain.js';

const files={
 '/':['index.html','text/html; charset=utf-8'],
 '/app.js':['app.js','text/javascript; charset=utf-8'],
 '/styles.css':['styles.css','text/css; charset=utf-8'],
 '/logo.svg':['logo.svg','image/svg+xml']
};
export async function createApp(config=process.env){
 const secure=config.SECURE_COOKIE==='true',host=config.HOST||'127.0.0.1';
 const local=['127.0.0.1','localhost','::1'].includes(host);
 const publicOrigin=config.PUBLIC_ORIGIN?new URL(config.PUBLIC_ORIGIN):null;
 if(!local&&(!secure||publicOrigin?.protocol!=='https:'))throw new Error('El acceso de red requiere PUBLIC_ORIGIN=https://... y SECURE_COOKIE=true detrás de un proxy TLS.');
 const db=await openDatabase(config);
 const loginAttempts=new Map();
 const cookie=(token,age)=>'gp_session='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(secure?'; Secure':'');
 const baseHeaders={
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Cache-Control':'no-store',...(secure?{'Strict-Transport-Security':'max-age=31536000'}:{})
 };
 function send(res,status,data,headers={}){res.writeHead(status,{...baseHeaders,'Content-Type':'application/json; charset=utf-8',...headers});res.end(JSON.stringify(data));}
 async function body(req){if(String(req.headers['content-type'] || '').split(';', 1)[0].trim().toLowerCase() !== 'application/json')fail(415,'Se requiere JSON.');let n=0,parts=[];for await(const chunk of req){n+=chunk.length;if(n>65536)fail(413,'Solicitud demasiado grande.');parts.push(chunk);}let data;try{data=JSON.parse(Buffer.concat(parts).toString());}catch{fail(400,'JSON inválido.');}if(!data||typeof data!=='object'||Array.isArray(data))fail(400,'Solicitud inválida.');return data;}
 function token(req){return String(req.headers.cookie||'').match(/(?:^|;\s*)gp_session=([a-f0-9]{64})(?:;|$)/)?.[1];}
 async function session(d,req){const t=token(req);if(!t)return null;return await d.one('SELECT u.* FROM gp_sessions s JOIN gp_users u ON s.user_id=u.id WHERE s.id=? AND s.expires>? AND u.active=1',[digest(t),now()]);}
 async function setSession(d,u){await d.run('DELETE FROM gp_sessions WHERE expires<=?',[now()]);const t=secret();await d.run('INSERT INTO gp_sessions (id,user_id,expires) VALUES (?,?,?)',[digest(t),u.id,new Date(Date.now()+8*3600*1000).toISOString()]);return t;}
 const server=http.createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://local').pathname;
   let requestHost;try{requestHost=new URL('http://'+req.headers.host);}catch{fail(400,'Host inválido.');}
   if(publicOrigin?requestHost.host!==publicOrigin.host:!['127.0.0.1','localhost','[::1]'].includes(requestHost.hostname))fail(403,'Host no autorizado.');
   if(req.method==='GET'&&files[path]){
    const [name,type]=files[path];const content=await readFile(fileURLToPath(new URL('./public/'+name,import.meta.url)));
    res.writeHead(200,{...baseHeaders,'Content-Type':type});return res.end(content);
   }
   if(!path.startsWith('/api/'))return send(res,404,{error:'Página no encontrada.'});
   if(!['GET','POST','PUT','PATCH','DELETE'].includes(req.method))fail(405,'Método no permitido.');
   if(req.method!=='GET'){
    if(req.headers['x-gympro-request']!=='1')fail(403,'Solicitud no autorizada.');
    if(req.headers.origin){let origin;try{origin=new URL(req.headers.origin);}catch{fail(403,'Origen inválido.');}
     if((publicOrigin?origin.origin!==publicOrigin.origin:origin.host!==req.headers.host)||!['http:','https:'].includes(origin.protocol))fail(403,'Origen no autorizado.');
    }
   }
   if(path==='/api/status'&&req.method==='GET'){
    const out=await db.withLock(async d=>({setup:!await d.one('SELECT id FROM gp_users'),user:await session(d,req),settings:await d.one('SELECT * FROM gp_settings WHERE id=1')}));
    return send(res,200,{setup:out.setup,user:out.user?publicUser(out.user):null,settings:{name:out.settings.name}});
   }
   if(path==='/api/setup'&&req.method==='POST'){
    const b=await body(req);
    if(!['127.0.0.1','localhost','::1'].includes(host)&&(!config.SETUP_TOKEN||b.setup_token!==config.SETUP_TOKEN))fail(403,'La configuración inicial en red requiere SETUP_TOKEN.');
    const name=str(b.name,'Nombre',120),gym=str(b.gym,'Gimnasio',120),username=str(b.username,'Usuario',80).toLowerCase();
    if(!/^[a-z0-9._-]{3,80}$/.test(username))fail(400,'Usuario inválido (mínimo 3, sin espacios).');
    const hash=await hashPassword(b.password);
    const result=await db.withLock(async d=>{
     if(await d.one('SELECT id FROM gp_users'))fail(409,'La configuración ya se realizó.');
     const u={id:uid(),username,name,hash,role:'admin',active:1,created:now()};
     await d.run('INSERT INTO gp_users (id,username,name,hash,role,active,created) VALUES (?,?,?,?,?,?,?)',Object.values(u));
     await d.run('UPDATE gp_settings SET name=? WHERE id=1',[gym]);await audit(d,u,'Configuración inicial','Cuenta de administrador creada');return {u,t:await setSession(d,u)};
    },true);
    return send(res,201,{user:publicUser(result.u)},{'Set-Cookie':cookie(result.t,28800)});
   }
   if(path==='/api/login'&&req.method==='POST'){
    const key=req.socket.remoteAddress||'unknown',at=Date.now();
    if(loginAttempts.size>10000)for(const [k,item] of loginAttempts)if(item.until<at)loginAttempts.delete(k);
    let attempt=loginAttempts.get(key);if(!attempt||attempt.until<at)attempt={count:0,until:at+15*60*1000};
    if(attempt.count>=10)fail(429,'Demasiados intentos. Espera 15 minutos.');
    attempt.count++;loginAttempts.set(key,attempt);const b=await body(req);
    const username=str(b.username,'Usuario',80).toLowerCase();
    const result=await db.withLock(async d=>{
     const u=await d.one('SELECT * FROM gp_users WHERE username=? AND active=1',[username]);
     const good=await verifyPassword(b.password,u?.hash||('00000000000000000000000000000000:'+ '00'.repeat(64)));if(!u||!good)fail(401,'Usuario o contraseña incorrectos.');
     await audit(d,u,'Inicio de sesión','Acceso autorizado');return {u,t:await setSession(d,u)};
    },true);
    loginAttempts.delete(key);return send(res,200,{user:publicUser(result.u)},{'Set-Cookie':cookie(result.t,28800)});
   }
   if(path==='/api/logout'&&req.method==='POST'){
    await db.withLock(async d=>{const t=token(req);if(t)await d.run('DELETE FROM gp_sessions WHERE id=?',[digest(t)]);},true);
    return send(res,200,{ok:true},{'Set-Cookie':cookie('',0)});
   }
   if(path==='/api/state'&&req.method==='GET'){
    const result=await db.withLock(async d=>{const u=await session(d,req);if(!u)fail(401,'Inicia sesión.');return getSnapshot(d,u,today(config.GYM_TIMEZONE));});
    return send(res,200,result);
   }
   const match=path.match(/^\/api\/(members|plans|memberships|payments|visits|expenses|equipment|classes|bookings|users|settings|password)(?:\/([\w-]{1,36}))?$/);
   if(!match||req.method==='GET')fail(404,'Ruta no encontrada.');
   const b=req.method==='DELETE'?{}:await body(req);
   const result=await db.withLock(async d=>{const u=await session(d,req);if(!u)fail(401,'Inicia sesión.');return mutate(d,u,match[1],req.method,match[2],b,today(config.GYM_TIMEZONE));},true);
   return send(res,req.method==='POST'?201:200,result,result.relogin?{'Set-Cookie':cookie('',0)}:{});
  }catch(error){if(res.headersSent){res.end();return;}if(error instanceof AppError)return send(res,error.status,{error:error.message});console.error(error);return send(res,500,{error:'No se pudo completar la operación. Consulta el registro del servidor.'});}
 });
 server.requestTimeout=20000;server.headersTimeout=10000;server.maxHeadersCount=80;
 return {server,db,close:async()=>{await new Promise(r=>server.close(r));await db.close();}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const {server,close,db}=await createApp();const port=Number(process.env.PORT||3000);const host=process.env.HOST||'127.0.0.1';server.listen(port,host,()=>console.log('GymPro disponible en http://'+host+':'+port+' | '+db.engine));process.on('SIGINT',async()=>{await close();process.exit(0);});process.on('SIGTERM',async()=>{await close();process.exit(0);});}
 catch(error){console.error('No se pudo iniciar GymPro:',error.message);process.exit(1);}
}
