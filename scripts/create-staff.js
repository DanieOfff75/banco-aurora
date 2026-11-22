import pg from 'pg';import {hashPassword} from '../crypto.js';
if(!process.env.DATABASE_URL||!process.env.STAFF_EMAIL||!process.env.STAFF_PASSWORD)throw new Error('Configura DATABASE_URL, STAFF_EMAIL y STAFF_PASSWORD');
const db=new pg.Client({connectionString:process.env.DATABASE_URL});await db.connect();
try{await db.query('INSERT INTO users(email,password_hash,role) VALUES($1,$2,$3)',[process.env.STAFF_EMAIL.toLowerCase(),hashPassword(process.env.STAFF_PASSWORD),'staff']);console.log('Operador creado; activa su TOTP antes de uso público.');}finally{await db.end();}
