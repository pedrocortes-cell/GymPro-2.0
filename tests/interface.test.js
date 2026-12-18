import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
test('Render de las 12 pantallas, filtros y escape de datos (sin navegador)',()=>{
 const code=readFileSync(new URL('../public/app.js',import.meta.url),'utf8').replace(/\nboot\(\);\s*$/,'');
 const fake={addEventListener(){},querySelector(){return {}}};
 const render=vm.runInNewContext(code+`
 (function(){
  user={id:'u1',name:'Admin <test>',role:'admin'};
  const d='2026-12-03', m={id:'m1',code:'GP-AAAA',first_name:'Ana <img src=x>',last_name:'Prueba',email:'demo@example.invalid',phone:'5555555555',notes:'Nota',active:1};
  state={user,today:d,settings:{name:'GymPro',phone:'',address:''},members:[m],plans:[{id:'p1',name:'Mensual',price:39900,days:30,description:'Plan',active:1}],memberships:[{id:'s1',member_id:'m1',plan_name:'Mensual',start_date:'2026-11-10',end_date:'2026-12-09',status:'vigente'}],payments:[{id:'r1',member_id:'m1',receipt:'R-1',concept:'Plan',amount:39900,date:d,status:'vigente',method:'Efectivo'}],visits:[{id:'v1',member_id:'m1',date:d,arrived:'2026-12-03T10:00:00Z',departed:null}],classes:[{id:'c1',name:'Clase',coach:'Coach',date:d,time:'19:00',capacity:12,status:'programada'}],bookings:[],expenses:[{id:'e1',concept:'Material',category:'Otro',date:d,amount:5000,method:'Efectivo',status:'vigente'}],equipment:[{id:'eq',name:'Bicicleta',area:'Cardio',status:'Operativo',active:1,notes:''}],users:[user],audit:[{actor:'Admin',action:'Alta',detail:'Registro',created:'2026-12-03T10:00:00Z'}]};
  const screens=[dashboard,membersPage,plansPage,visitsPage,paymentsPage,classesPage,expensesPage,reportsPage,equipmentPage,usersPage,auditPage,settingsPage];
  const results=screens.map(f=>f());
  query='no existe';const filtered=membersPage();
  query='ana';const matched=membersPage();
  const control=field('first_name','Nombre',{value:'"><script>alert(1)</script>',required:true});
  return {results,filtered,matched,control,safeCSV:csvCell('=1+1'),auth:auth.toString(),role:memberStatus(m),price:money(39900)};
 })()
 `,{document:fake,Intl,Date,console,URL,Blob,setTimeout,clearTimeout});
 assert.equal(render.results.length,12);
 for(const html of render.results){assert.match(html,/<h1>/);assert(!html.includes('undefined'));assert(!html.includes('<img src=x>'));}
 assert.match(render.matched,/&lt;img src=x&gt;/);
 assert.match(render.filtered,/No hay resultados/);
 assert(!render.control.includes('<script>'));
 assert.match(render.safeCSV,/"'=1\+1"/);
 assert.equal(render.role[0],'Vigente');
 assert.match(render.price,/399/);
});
