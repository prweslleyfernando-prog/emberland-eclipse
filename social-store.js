'use strict';

const publicId=/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const pair=(a,b)=>a<b?[a,b]:[b,a];

module.exports=function socialStore(query){
 const find=id=>query('SELECT account_id AS id,display_name AS name FROM profiles WHERE account_id=?').get(id);
 const edge=(a,b)=>query('SELECT requester,accepted FROM friendships WHERE a=? AND b=?').get(...pair(a,b));
 const blocked=(a,b)=>!!query('SELECT 1 FROM social_blocks WHERE (owner=? AND target=?) OR (owner=? AND target=?) LIMIT 1').get(a,b,b,a);
 const blocks=id=>query('SELECT p.account_id AS id,p.display_name AS name FROM social_blocks b JOIN profiles p ON p.account_id=b.target WHERE b.owner=? ORDER BY p.display_name').all(id);
 const block=(id,other)=>id!==other&&!!find(other)&&!!query(
  'INSERT INTO social_blocks SELECT ?,? WHERE (SELECT count(*) FROM social_blocks WHERE owner=?)<100 ON CONFLICT DO NOTHING'
 ).run(id,other,id).changes;
 const unblock=(id,other)=>!!query('DELETE FROM social_blocks WHERE owner=? AND target=?').run(id,other).changes;
 const friends=id=>query(`SELECT p.account_id AS id,p.display_name AS name,f.accepted,f.requester
   FROM friendships f JOIN profiles p ON p.account_id=CASE WHEN f.a=? THEN f.b ELSE f.a END
   WHERE f.a=? OR f.b=? ORDER BY f.accepted DESC,p.display_name,p.account_id`).all(id,id,id).filter(row=>!blocked(id,row.id));
 const count=id=>query('SELECT COUNT(*) AS n FROM friendships WHERE a=? OR b=?').get(id,id).n;
 function search(id,input){
  if(typeof input!=='string')return [];
  const text=input.trim().normalize('NFKC');
  if(publicId.test(text)){const row=find(text.toLowerCase());return row&&row.id!==id&&!blocked(id,row.id)?[row]:[];}
  if(!/^[\p{L}\p{M}\p{N} ._'-]{3,22}$/u.test(text))return [];
  const term='%'+text.replaceAll('_','!_')+'%';
  return query(`SELECT account_id AS id,display_name AS name FROM profiles
   WHERE account_id<>? AND display_name LIKE ? ESCAPE '!' ORDER BY display_name,account_id LIMIT 12`).all(id,term).filter(row=>!blocked(id,row.id));
 }
 function request(id,other){
  if(id===other||!find(other)||blocked(id,other)||edge(id,other)||count(id)>=60||count(other)>=60)return false;
  const pending=query('SELECT COUNT(*) AS n FROM friendships WHERE requester=? AND accepted=0').get(id).n;
  if(pending>=16)return false;
  return !!query('INSERT INTO friendships VALUES (?,?,?,0,?) ON CONFLICT DO NOTHING').run(...pair(id,other),id,Date.now()).changes;
 }
 function respond(id,other,accept){
  const entry=edge(id,other);
  if(!entry||entry.accepted||entry.requester!==other||blocked(id,other))return false;
  if(accept)query('UPDATE friendships SET accepted=1 WHERE a=? AND b=?').run(...pair(id,other));
  else remove(id,other);
  return true;
 }
 const remove=(id,other)=>!!query('DELETE FROM friendships WHERE a=? AND b=?').run(...pair(id,other)).changes;
 function recent(id){
  return query(`WITH last_matches AS (
    SELECT a.match_id,m.completed_at FROM match_attendees a JOIN matches m ON m.id=a.match_id
    WHERE a.account_id=? ORDER BY m.completed_at DESC LIMIT 15
   )
   SELECT p.account_id AS id,p.display_name AS name FROM last_matches l
   JOIN match_attendees a ON a.match_id=l.match_id JOIN profiles p ON p.account_id=a.account_id
   WHERE a.account_id<>? GROUP BY p.account_id,p.display_name ORDER BY max(l.completed_at) DESC,p.display_name LIMIT 20`).all(id,id).filter(row=>!blocked(id,row.id));
 }
 return {find,edge,friends,search,request,respond,remove,recent,block,unblock,blocked,blocks};
};

