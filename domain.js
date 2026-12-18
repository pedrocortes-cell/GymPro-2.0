import {randomUUID,randomBytes,scrypt as scryptCb,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(scryptCb);
export const now=()=>new Date().toISOString();
export const uid=()=>randomUUID();
export const secret=()=>randomBytes(32).toString('hex');
export const digest=value=>createHash('sha256').update(value).digest('hex');
export const today=(zone=process.env.GYM_TIMEZONE||'America/Mexico_City')=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function addDays(date,days){const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export class AppError extends Error{constructor(status,message){super(message);this.status=status;}}
export const fail=(status,message)=>{throw new AppError(status,message);};
export function str(v,label,max=100,required=true){if(v===undefined||v===null)v='';if(typeof v!=='string')fail(400,label+': valor inválido.');v=v.trim();if((required&&!v)||v.length>max||/[\u0000-\u0008\u000B-\u001F]/.test(v))fail(400,label+': revisa el campo (máximo '+max+' caracteres).');return v;}
export function int(v,label,min,max){if(typeof v!=='number'&&typeof v!=='string')fail(400,label+' inválido.');const n=Number(v);if(!Number.isInteger(n)||n<min||n>max)fail(400,label+' fuera de rango.');return n;}
export function money(v){if(!/^\d{1,7}(\.\d{1,2})?$/.test(String(v)))fail(400,'Introduce un importe válido, máximo dos decimales.');const [whole,frac='']=String(v).split('.');const n=Number(whole)*100+Number(frac.padEnd(2,'0'));if(n<=0)fail(400,'El importe debe ser mayor que cero.');return n;}
export function date(v,label='Fecha'){v=str(v,label,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v||v<'2000-01-01'||v>'2100-12-31')fail(400,label+' inválida.');return v;}
export function choice(v,label,options){if(!options.includes(v))fail(400,label+' inválido.');return v;}
export function flag(v){if(v===true||v===1||v==='1')return 1;if(v===false||v===0||v==='0')return 0;fail(400,'Estado inválido.');}
export const methods=['Efectivo','Tarjeta','Transferencia','Otro'];
export function password(v){if(typeof v!=='string'||v.length<12||v.length>128)fail(400,'La contraseña debe tener entre 12 y 128 caracteres.');return v;}
export async function hashPassword(v){const salt=randomBytes(16).toString('hex');return salt+':'+(await scrypt(password(v),salt,64)).toString('hex');}
export async function verifyPassword(v,hash){if(typeof v!=='string'||v.length>128)return false;const [salt,expected]=String(hash).split(':');if(!salt||!expected)return false;const actual=await scrypt(v,salt,64);const b=Buffer.from(expected,'hex');return b.length===actual.length&&timingSafeEqual(b,actual);}
export const publicUser=u=>({id:u.id,username:u.username,name:u.name,role:u.role,active:u.active});
export function memberValues(b){const email=str(b.email,'Correo',160,false);if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail(400,'Correo inválido.');const phone=str(b.phone,'Teléfono',30,false);if(phone&&!/^[+\d\s().-]{7,30}$/.test(phone))fail(400,'Teléfono inválido.');return [str(b.first_name,'Nombre',100),str(b.last_name,'Apellido',100),phone,email,str(b.notes,'Notas',500,false)];}
export async function audit(db,user,action,detail){await db.run('INSERT INTO gp_audit (id,user_id,actor,action,detail,created) VALUES (?,?,?,?,?,?)',[uid(),user?.id||null,user?.name||'Sistema',action,String(detail).slice(0,300),now()]);}
export async function requireRow(db,table,id){const row=await db.one('SELECT * FROM gp_'+table+' WHERE id=?',[str(id,'Identificador',36)]);if(!row)fail(404,'Registro no encontrado.');return row;}
export async function activeMember(db,id){const member=await requireRow(db,'members',id);if(!member.active)fail(409,'El socio está archivado.');return member;}
export function validity(m,date=today()){return m.status==='vigente'&&m.start_date<=date&&m.end_date>=date;}
export async function getSnapshot(db,user,day){
 const out={user:publicUser(user),today:day,settings:await db.one('SELECT * FROM gp_settings WHERE id=1'),members:await db.all('SELECT * FROM gp_members ORDER BY created DESC'),plans:await db.all('SELECT * FROM gp_plans ORDER BY name'),memberships:await db.all('SELECT * FROM gp_memberships ORDER BY end_date DESC'),payments:await db.all('SELECT * FROM gp_payments ORDER BY created DESC'),visits:await db.all('SELECT * FROM gp_visits ORDER BY arrived DESC'),classes:await db.all('SELECT * FROM gp_classes ORDER BY date,time'),bookings:await db.all('SELECT * FROM gp_bookings ORDER BY created DESC')};
 if(user.role==='admin'){
  out.expenses=await db.all('SELECT * FROM gp_expenses ORDER BY date DESC');
  out.equipment=await db.all('SELECT * FROM gp_equipment ORDER BY name');
  out.users=(await db.all('SELECT * FROM gp_users ORDER BY name')).map(publicUser);
  out.audit=(await db.all('SELECT * FROM gp_audit ORDER BY created DESC')).slice(0,200);
 }
 return out;
}
export async function mutate(db,user,resource,method,id,b,day=today()){
 const admin=()=>{if(user.role!=='admin')fail(403,'Solo un administrador puede realizar esta operación.');};
 const insert=async(table,values)=>{const keys=Object.keys(values);await db.run('INSERT INTO gp_'+table+' ('+keys.join(',')+') VALUES ('+keys.map(()=>'?').join(',')+')',Object.values(values));};
 const update=async(table,id,values)=>{const keys=Object.keys(values);await db.run('UPDATE gp_'+table+' SET '+keys.map(k=>k+'=?').join(',')+' WHERE id=?',[...Object.values(values),id]);};
 const log=async(action,detail)=>audit(db,user,action,detail);
 let row;
 if(resource==='members'){
  if(method==='POST'){
   const [first_name,last_name,phone,email,notes]=memberValues(b);id=uid();
   const code='GP-'+randomBytes(4).toString('hex').toUpperCase();
   await insert('members',{id,code,first_name,last_name,phone,email,notes,active:1,created:now()});await log('Socio registrado',code);return {id,code};
  }
  row=await requireRow(db,'members',id);
  if(method==='PUT'){const [first_name,last_name,phone,email,notes]=memberValues(b);await update('members',id,{first_name,last_name,phone,email,notes});await log('Socio editado',row.code);return {id};}
  if(method==='PATCH'){admin();const active=flag(b.active);if(!active&&await db.one('SELECT id FROM gp_visits WHERE member_id=? AND departed IS NULL',[id]))fail(409,'Registra primero la salida del socio.');await update('members',id,{active});await log(active?'Socio reactivado':'Socio archivado',row.code);return {id};}
 }
 if(resource==='plans'){
  admin();
  if(method==='POST'||method==='PUT'){
   const values={name:str(b.name,'Plan',100),days:int(b.days,'Duración',1,730),price:money(b.price),description:str(b.description,'Descripción',300,false)};
   if(method==='POST'){id=uid();await insert('plans',{id,...values,active:1});}else{await requireRow(db,'plans',id);await update('plans',id,values);}
   await log('Plan guardado',values.name);return {id};
  }
  if(method==='PATCH'){row=await requireRow(db,'plans',id);await update('plans',id,{active:flag(b.active)});await log('Estado de plan',row.name);return {id};}
 }
 if(resource==='memberships'&&method==='POST'){
  const member=await activeMember(db,b.member_id);const plan=await requireRow(db,'plans',b.plan_id);if(!plan.active)fail(409,'Plan inactivo.');
  const existing=await db.all("SELECT * FROM gp_memberships WHERE member_id=? AND status='vigente' ORDER BY end_date DESC",[member.id]);
  const latest=existing[0];const start=latest&&latest.end_date>=day?addDays(latest.end_date,1):day;
  const supplied=b.start_date?date(b.start_date):start;if(supplied<start)fail(409,'La fecha debe ser '+start+' o posterior para evitar solapamientos.');
  const end=addDays(supplied,plan.days-1);const methodName=choice(b.method,'Método',methods);
  id=uid();const pid=uid(),receipt='R-'+randomBytes(6).toString('hex').toUpperCase();
  await insert('memberships',{id,member_id:member.id,plan_id:plan.id,plan_name:plan.name,start_date:supplied,end_date:end,price:plan.price,status:'vigente',created:now()});
  await insert('payments',{id:pid,receipt,member_id:member.id,membership_id:id,concept:'Membresía · '+plan.name,amount:plan.price,method:methodName,date:day,created:now(),user_id:user.id,status:'vigente',void_reason:''});
  await log('Membresía y pago registrados',member.code+' / '+receipt);return {id,payment_id:pid,receipt,start_date:supplied,end_date:end};
 }
 if(resource==='payments'){
  if(method==='POST'){const member=await activeMember(db,b.member_id);id=uid();const receipt='R-'+randomBytes(6).toString('hex').toUpperCase();
   await insert('payments',{id,receipt,member_id:member.id,membership_id:null,concept:str(b.concept,'Concepto',160),amount:money(b.amount),method:choice(b.method,'Método',methods),date:day,created:now(),user_id:user.id,status:'vigente',void_reason:''});await log('Pago recibido',receipt);return {id,receipt};}
  if(method==='PATCH'){admin();row=await requireRow(db,'payments',id);if(row.status!=='vigente')fail(409,'El pago ya está anulado.');const reason=str(b.reason,'Motivo',300);await update('payments',id,{status:'anulado',void_reason:reason});if(row.membership_id)await update('memberships',row.membership_id,{status:'anulada'});await log('Pago anulado',row.receipt);return {id};}
 }
 if(resource==='visits'){
  if(method==='POST'){const member=await activeMember(db,b.member_id);const plans=await db.all('SELECT * FROM gp_memberships WHERE member_id=?',[member.id]);
   if(!plans.some(m=>validity(m,day)))fail(409,'Acceso no autorizado: el socio no tiene una membresía vigente.');
   if(await db.one('SELECT id FROM gp_visits WHERE member_id=? AND departed IS NULL',[member.id]))fail(409,'El socio ya está dentro del gimnasio.');
   id=uid();await insert('visits',{id,member_id:member.id,date:day,arrived:now(),departed:null,user_id:user.id});await log('Entrada registrada',member.code);return {id};
  }
  if(method==='PATCH'){row=await requireRow(db,'visits',id);if(row.departed)fail(409,'La salida ya fue registrada.');await update('visits',id,{departed:now()});await log('Salida registrada',id);return {id};}
 }
 if(resource==='expenses'){
  admin();
  if(method==='POST'){id=uid();const concept=str(b.concept,'Concepto',160);await insert('expenses',{id,concept,category:str(b.category,'Categoría',50),amount:money(b.amount),date:date(b.date),method:choice(b.method,'Método',methods),user_id:user.id,status:'vigente',void_reason:''});await log('Gasto registrado',concept);return {id};}
  if(method==='PATCH'){row=await requireRow(db,'expenses',id);if(row.status!=='vigente')fail(409,'El gasto ya está anulado.');await update('expenses',id,{status:'anulado',void_reason:str(b.reason,'Motivo',300)});await log('Gasto anulado',row.concept);return {id};}
 }
 if(resource==='equipment'){
  admin();
  if(method==='POST'||method==='PUT'){const values={name:str(b.name,'Equipo',120),area:str(b.area,'Área',100),status:choice(b.status,'Estado',['Operativo','Mantenimiento','Fuera de servicio']),due:b.due?date(b.due):null,notes:str(b.notes,'Notas',500,false)};
   if(method==='POST'){id=uid();await insert('equipment',{id,...values,active:1});}else{await requireRow(db,'equipment',id);await update('equipment',id,values);}await log('Equipo guardado',values.name);return {id};}
  if(method==='PATCH'){row=await requireRow(db,'equipment',id);await update('equipment',id,{active:flag(b.active)});await log('Estado de equipo',row.name);return {id};}
 }
 if(resource==='classes'){
  admin();
  if(method==='POST'||method==='PUT'){const values={name:str(b.name,'Clase',120),coach:str(b.coach,'Instructor',100),date:date(b.date),time:str(b.time,'Hora',5),capacity:int(b.capacity,'Cupo',1,500)};
   if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(values.time))fail(400,'Hora inválida.');
   if(values.date<day)fail(400,'Programa la clase a partir de hoy.');
   if(method==='POST'){id=uid();await insert('classes',{id,...values,status:'programada'});}else{row=await requireRow(db,'classes',id);if(row.status!=='programada')fail(409,'La clase ya no está disponible.');const bookings=await db.all('SELECT id FROM gp_bookings WHERE class_id=?',[id]);if(bookings.length>values.capacity)fail(409,'El cupo no puede ser menor que las reservas existentes.');await update('classes',id,values);}
   await log('Clase guardada',values.name);return {id};}
  if(method==='PATCH'){row=await requireRow(db,'classes',id);if(row.status!=='programada')fail(409,'La clase ya está cerrada.');const status=choice(b.status,'Estado',['cancelada','finalizada']);await update('classes',id,{status});await log('Clase '+status,row.name);return {id};}
 }
 if(resource==='bookings'){
  if(method==='POST'){const c=await requireRow(db,'classes',b.class_id);const m=await activeMember(db,b.member_id);
   if(c.status!=='programada'||c.date<day)fail(409,'La clase no está disponible.');
   const memberships=await db.all('SELECT * FROM gp_memberships WHERE member_id=?',[m.id]);if(!memberships.some(x=>validity(x,c.date)))fail(409,'El socio necesita una membresía vigente para la fecha de la clase.');
   const existing=await db.all('SELECT * FROM gp_bookings WHERE class_id=?',[c.id]);if(existing.some(x=>x.member_id===m.id))fail(409,'Ya existe una reserva.');if(existing.length>=c.capacity)fail(409,'Clase llena.');
   id=uid();await insert('bookings',{id,class_id:c.id,member_id:m.id,created:now()});await log('Reserva de clase',c.name+' / '+m.code);return {id};}
  if(method==='DELETE'){row=await requireRow(db,'bookings',id);const c=await requireRow(db,'classes',row.class_id);if(c.status!=='programada'||c.date<day)fail(409,'La clase ya no acepta cambios.');await db.run('DELETE FROM gp_bookings WHERE id=?',[id]);await log('Reserva cancelada',c.name);return {id};}
 }
 if(resource==='users'){
  admin();
  if(method==='POST'||method==='PUT'){
   const username=str(b.username,'Usuario',80).toLowerCase();if(!/^[a-z0-9._-]{3,80}$/.test(username))fail(400,'Usuario: usa letras, números, punto o guion (mínimo 3).');
   const values={username,name:str(b.name,'Nombre',120),role:choice(b.role,'Rol',['admin','recepcion'])};
   const other=await db.one('SELECT id FROM gp_users WHERE username=?',[username]);if(other&&other.id!==id)fail(409,'El usuario ya existe.');
   if(method==='POST'){id=uid();await insert('users',{id,...values,hash:await hashPassword(b.password),active:1,created:now()});}
   else{row=await requireRow(db,'users',id);if(row.id===user.id&&values.role!==row.role)fail(409,'No puedes cambiar tu propio rol.');if(row.id===user.id&&b.password)fail(409,'Cambia tu contraseña desde tu perfil.');if(row.role==='admin'&&row.active&&values.role!=='admin'){const admins=await db.all("SELECT id FROM gp_users WHERE role='admin' AND active=1");if(admins.length<=1)fail(409,'Debe existir un administrador activo.');}if(b.password)values.hash=await hashPassword(b.password);await update('users',id,values);if(b.password||values.role!==row.role)await db.run('DELETE FROM gp_sessions WHERE user_id=?',[id]);}
   await log('Usuario guardado',username);return {id};
  }
  if(method==='PATCH'){row=await requireRow(db,'users',id);if(row.id===user.id)fail(409,'No puedes desactivar tu propia cuenta.');const active=flag(b.active);if(!active&&row.role==='admin'){const admins=await db.all("SELECT id FROM gp_users WHERE role='admin' AND active=1");if(admins.length<=1)fail(409,'Debe existir un administrador activo.');}await update('users',id,{active});if(!active)await db.run('DELETE FROM gp_sessions WHERE user_id=?',[id]);await log('Estado de usuario',row.username);return {id};}
 }
 if(resource==='settings'&&method==='PUT'){
  admin();const values={name:str(b.name,'Nombre del gimnasio',120),phone:str(b.phone,'Teléfono',40,false),address:str(b.address,'Dirección',300,false)};await update('settings',1,values);await log('Configuración actualizada',values.name);return {id:1};
 }
 if(resource==='password'&&method==='PUT'){
  const u=await requireRow(db,'users',user.id);if(!await verifyPassword(b.current,u.hash))fail(400,'Contraseña actual incorrecta.');await update('users',user.id,{hash:await hashPassword(b.password)});await db.run('DELETE FROM gp_sessions WHERE user_id=?',[user.id]);await log('Contraseña actualizada',u.username);return {relogin:true};
 }
 fail(405,'Operación no permitida.');
}
