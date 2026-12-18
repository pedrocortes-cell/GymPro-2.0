import {createApp} from '../server.js';
import {existsSync} from 'node:fs';
if(!existsSync('./data/demo.sqlite')){console.error('Primero ejecuta npm run demo');process.exit(1);}
const {server,close}=await createApp({DB_ENGINE:'sqlite',DB_PATH:'./data/demo.sqlite',HOST:'127.0.0.1'});
server.listen(3001,'127.0.0.1',()=>console.log('Demo disponible en http://localhost:3001 (datos ficticios).'));
process.on('SIGINT',async()=>{await close();process.exit(0);});
