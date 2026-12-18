// Importación no destructiva de socios históricos exportados por SSMS a CSV UTF-8.
import {readFileSync} from 'node:fs';
import {openDatabase} from '../database/db.js';
import {memberValues,uid,now,audit} from '../domain.js';
const input=process.argv[2];
if(!input){console.error('Uso: npm run importar -- socios.csv');process.exit(1);}
function parse(text){const rows=[];let row=[],cell='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){row.push(cell);cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(Boolean))rows.push(row);row=[];cell='';}else cell+=c;}if(quoted)throw new Error('CSV inválido: comillas sin cerrar.');row.push(cell);if(row.some(Boolean))rows.push(row);return rows;}
const rows=parse(readFileSync(input,'utf8').replace(/^\uFEFF/,''));
if(!rows.length)throw new Error('Archivo vacío.');
const columns=rows.shift().map(x=>x.trim().toLowerCase());
for(const col of ['idsocio','nombre','apellido','telefono','correo'])if(!columns.includes(col))throw new Error('Falta la columna '+col);
const seen=new Set();let count=0,skipped=0;
const db=await openDatabase();
try{await db.withLock(async d=>{
 if(!await d.one('SELECT id FROM gp_users'))throw new Error('Configura primero el administrador de GymPro.');
 for(const [i,cols] of rows.entries()){
  const get=col=>{let v=cols[columns.indexOf(col)]||'';return v.toUpperCase()==='NULL'?'':v;};
  const legacy=get('idsocio').trim();if(!/^\d{1,20}$/.test(legacy)||seen.has(legacy))throw new Error('IdSocio inválido o duplicado en fila '+(i+2));seen.add(legacy);
  const code='GP-LEG-'+legacy;if(await d.one('SELECT id FROM gp_members WHERE code=?',[code])){skipped++;continue;}
  let values;try{values=memberValues({first_name:get('nombre'),last_name:get('apellido'),phone:get('telefono'),email:get('correo'),notes:'Importado desde GymPro anterior.'});}catch(e){throw new Error('Fila '+(i+2)+': '+e.message);}
  await d.run('INSERT INTO gp_members (id,code,first_name,last_name,phone,email,notes,active,created) VALUES (?,?,?,?,?,?,?,?,?)',[uid(),code,...values,1,now()]);count++;
 }await audit(d,null,'Importación de socios','Nuevos: '+count+' | Existentes: '+skipped);
 },true);console.log('Importación exitosa: '+count+' nuevos, '+skipped+' previamente importados.');}finally{await db.close();}
