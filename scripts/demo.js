// Datos de demostración aislados. Nunca modifica la base real.
import {openDatabase} from '../database/db.js';
import {uid,now,today,addDays,hashPassword,mutate,audit} from '../domain.js';
import {existsSync} from 'node:fs';
const path='./data/demo.sqlite';
if(existsSync(path)){console.log('La base demo ya existe. Usa npm run start:demo para abrirla.');process.exit(0);}
const db=await openDatabase({DB_ENGINE:'sqlite',DB_PATH:path});
const day=today();const u={id:uid(),username:'demo',name:'Administrador demo',hash:await hashPassword('GymProDemo!2026'),role:'admin',active:1,created:now()};
try{
 await db.withLock(async d=>{
  await d.run('INSERT INTO gp_users (id,username,name,hash,role,active,created) VALUES (?,?,?,?,?,?,?)',Object.values(u));
  await d.run('UPDATE gp_settings SET name=?,phone=?,address=? WHERE id=1',['GymPro · Demo','000 000 0000','Instalación ficticia']);
  const plans=[];for(const [n,days,price,description] of [['Semanal',7,'120','Acceso general durante 7 días'],['Mensual',30,'399','Acceso general durante 30 días'],['Trimestral',90,'999','Acceso general durante 90 días']])plans.push(await mutate(d,u,'plans','POST',null,{name:n,days,price,description},day));
  const names=[['Valeria','Demo'],['Diego','Muestra'],['Andrea','Ejemplo'],['Luis','Ficticio'],['Camila','Prueba'],['Mateo','Muestra'],['Elena','Ejemplo'],['Carlos','Demo'],['Sofía','Ficticia'],['Javier','Prueba'],['Sara','Demo'],['Marco','Ejemplo']];
  const members=[];
  for(let i=0;i<names.length;i++){const [first_name,last_name]=names[i];const m=await mutate(d,u,'members','POST',null,{first_name,last_name,email:'socio'+i+'@example.invalid',notes:'Registro ficticio para demostración.'},day);members.push(m);if(i<10){const start=addDays(day,i<3?-25:i<7?-13:i<9?-35:-1);await mutate(d,u,'memberships','POST',null,{member_id:m.id,plan_id:plans[1].id,method:i%2?'Tarjeta':'Efectivo'},start);}}
  for(let i=6;i>=0;i--){const date=addDays(day,-i),count=[4,7,6,10,5,9,8][6-i];for(let j=0;j<count;j++){const target=members[j%7].id;const hour=7+j;const arrived=new Date(date+'T'+String(hour+6).padStart(2,'0')+':00:00Z').toISOString();const departed=i===0&&j<3?null:new Date(Date.parse(arrived)+3600000).toISOString();if(i===0&&j>=7)continue;await d.run('INSERT INTO gp_visits (id,member_id,date,arrived,departed,user_id) VALUES (?,?,?,?,?,?)',[uid(),target,date,arrived,departed,u.id]);}}
  for(const [name,coach,delta,time,capacity] of [['Movilidad','Instructor A',1,'08:00',16],['Entrenamiento funcional','Instructor B',1,'18:00',12],['Yoga','Instructor C',2,'09:30',15]])await mutate(d,u,'classes','POST',null,{name,coach,date:addDays(day,delta),time,capacity},day);
  for(const [concept,category,amount] of [['Limpieza de instalaciones','Servicios','480'],['Material de mantenimiento','Mantenimiento','350']])await mutate(d,u,'expenses','POST',null,{concept,category,amount,date:day,method:'Efectivo'},day);
  for(const [name,area,status] of [['Caminadora 01','Cardio','Operativo'],['Bicicleta 02','Cardio','Mantenimiento'],['Banco plano 01','Fuerza','Operativo']])await mutate(d,u,'equipment','POST',null,{name,area,status,due:addDays(day,7)},day);
  await audit(d,u,'Demostración inicializada','Todos los registros son ficticios.');
 },true);
 console.log('Demo creada en data/demo.sqlite. Usuario: demo | Contraseña: GymProDemo!2026');
}finally{await db.close();}
