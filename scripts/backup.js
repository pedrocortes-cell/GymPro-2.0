import {DatabaseSync} from 'node:sqlite';
import {existsSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
if((process.env.DB_ENGINE||'sqlite')!=='sqlite')throw new Error('Para SQL Server usa BACKUP DATABASE desde SSMS.');
const source=process.env.DB_PATH||'./data/gympro.sqlite';
if(!existsSync(source))throw new Error('No se encontró la base real.');
mkdirSync('./backups',{recursive:true});
const destination=resolve(join('backups','gympro-'+new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite'));
const db=new DatabaseSync(source);try{db.prepare('VACUUM INTO ?').run(destination);console.log('Respaldo creado: '+destination+' (contiene datos privados; protégelo).');}finally{db.close();}
