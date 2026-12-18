import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { schema } from './schema.js';

export async function openDatabase(config=process.env){
 const engine=config.DB_ENGINE||'sqlite';
 let pool, sql, connection;
 if(engine==='sqlite'){
  const path=config.DB_PATH||'./data/gympro.sqlite';
  if(path!==':memory:') mkdirSync(dirname(resolve(path)),{recursive:true});
  connection=new DatabaseSync(path);
  connection.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL');
 }else if(engine==='sqlserver'){
  if(!config.SQL_USER||!config.SQL_PASSWORD||!config.SQL_DATABASE) throw new Error('Configura SQL_USER, SQL_PASSWORD y SQL_DATABASE.');
  try{sql=(await import('mssql')).default;}catch{throw new Error('Instala mssql con npm install mssql para usar SQL Server.');}
  const options={encrypt:config.SQL_ENCRYPT!=='false',trustServerCertificate:config.SQL_TRUST_CERT==='true'};
  if(config.SQL_INSTANCE&&!config.SQL_PORT)options.instanceName=config.SQL_INSTANCE;
  pool=await new sql.ConnectionPool({server:config.SQL_SERVER||'localhost',database:config.SQL_DATABASE,user:config.SQL_USER,password:config.SQL_PASSWORD,...(config.SQL_PORT?{port:Number(config.SQL_PORT)}:{}),options,pool:{max:8,min:0,idleTimeoutMillis:30000}}).connect();
 }else throw new Error('DB_ENGINE debe ser sqlite o sqlserver.');
 function adapter(tx){
  async function query(q,p=[],kind='all'){
   if(engine==='sqlite'){
    const s=connection.prepare(q);
    if(kind==='run')return s.run(...p);
    return kind==='one'?s.get(...p):s.all(...p);
   }
   let i=0;const request=new sql.Request(tx||pool);
   const text=q.replace(/\?/g,()=>{const key='p'+i;request.input(key,p[i++]??null);return '@'+key;});
   const result=await request.query(text);
   return kind==='run'?{changes:result.rowsAffected?.[0]||0}:kind==='one'?result.recordset?.[0]:result.recordset||[];
  }
  return {all:(q,p)=>query(q,p),one:(q,p)=>query(q,p,'one'),run:(q,p)=>query(q,p,'run')};
 }
 const db=adapter();
 for(const statement of schema(engine))await db.run(statement);
 if(!await db.one('SELECT id FROM gp_settings WHERE id=1'))await db.run('INSERT INTO gp_settings (id,name,phone,address,currency) VALUES (1,?,?,?,?)',['GymPro','','','MXN']);
 // Serialize operations in the process, including reads, to avoid interleaving SQLite transactions.
 let queue=Promise.resolve();
 return {
  engine,
  async withLock(fn,transaction=false){
   const previous=queue;let release;queue=new Promise(r=>release=r);await previous;
   let tx;
   try{
    if(!transaction)return await fn(db);
    if(engine==='sqlite')connection.exec('BEGIN IMMEDIATE');
    else {tx=new sql.Transaction(pool);await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);}
    try{const result=await fn(adapter(tx));if(tx)await tx.commit();else connection.exec('COMMIT');return result;}
    catch(error){if(tx)await tx.rollback().catch(()=>{});else connection.exec('ROLLBACK');throw error;}
   }finally{release();}
  },
  close:()=>engine==='sqlite'?connection.close():pool.close()
 };
}
