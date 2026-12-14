'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const [target]=process.argv.slice(2);
const source=process.env.EMBERLAND_DB_PATH||path.join(__dirname,'.emberland-data','progression.sqlite');

if(!target)throw Error('Use node progression-backup.js <destination.sqlite>');
if(!fs.statSync(source).isFile())throw Error('Progression database source must be an existing file');
const destination=path.resolve(target);
const db=new DatabaseSync(source,{readOnly:true});
try{
 db.exec('PRAGMA busy_timeout=5000');
 const reserve=fs.openSync(destination,'wx',0o600);
 fs.closeSync(reserve);
 db.prepare('VACUUM INTO ?').run(destination);
 console.log('Progression backup written to '+destination);
}finally{db.close();}

