import {getStore} from '@netlify/blobs'
import {createHash} from 'node:crypto'
export default async req=>{
const reply=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}})
if(req.method!=='POST')return reply({},405)
const {key,action,answers}=await req.json().catch(()=>null)||{}
if(typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key))return reply({},400)
const db=getStore({name:'rounds',consistency:'strong'})
const id=action==='send'?key:createHash('sha256').update(key).digest('hex')
if(action==='create'){await db.setJSON(id,{answers:null},{onlyIfNew:true});return reply(true)}
const item=await db.getWithMetadata(id,{type:'json'}),data=item?.data
if(!data)return reply({},404)
if(action==='read')return reply(data)
if(action==='delete'){await db.delete(id);return reply(true)}
if(action!=='send'||!Array.isArray(answers)||!answers.length||answers.length>30||answers.some(n=>![0,1,2,3].includes(n)))return reply({},400)
if(data.answers)return reply({},409)
const result=await db.setJSON(id,{answers},{onlyIfMatch:item.etag})
return result.modified?reply(true):reply({},409)
}
