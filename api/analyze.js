const endpoint='https://nqplrluhuckhrcqmpkst.supabase.co';
const publicKey='sb_publishable_rcSZ32BYUprv8RmUSlz7pA_zNK_AYPd';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({error:'POST required'});
 if(!process.env.OWNER_USER_ID||!process.env.OPENAI_API_KEY)return res.status(503).json({error:'Server configuration missing'});
 const auth=req.headers.authorization;
 if(typeof auth!=='string'||!/^Bearer [^\s]+$/.test(auth))return res.status(401).json({error:'Sign in required'});
 try{
 const u=await fetch(endpoint+'/auth/v1/user',{headers:{apikey:publicKey,Authorization:auth},signal:AbortSignal.timeout(8000)});
 if(!u.ok)return res.status(401).json({error:'Session invalid'});
 if((await u.json()).id!==process.env.OWNER_USER_ID)return res.status(403).json({error:'Owner access required'});
 if(req.body?.sample!==true)return res.status(400).json({error:'Built-in fictional sample only'});
 const scenarios={balance:'Example Bank 4821, Experian report December 15 2026 shows $1250; fictional same-date creditor statement confirms $850.',collection:'Demo Collections 2345, Experian report December 15 2026 shows $420; fictional collector statement confirms $220.',late:'Practice Card 4567, TransUnion report December 15 2026 shows 30 days late; fictional payment receipt confirms payment received by due date.'};
 const letter=req.body.mode==='letter';
 if(letter&&(!Object.hasOwn(scenarios,req.body.scenario)||![1,2,3].includes(req.body.round)||req.body.confirmed!==true))return res.status(400).json({error:'Select and confirm a fictional scenario and round'});
 const reservation=await fetch(endpoint+'/rest/v1/rpc/reserve_ai_request',{method:'POST',headers:{apikey:publicKey,Authorization:auth,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(8000)});
 if(!reservation.ok)return res.status(503).json({error:'AI usage check unavailable. No AI request sent.'});
 const allowed=await reservation.json();
 if(allowed===false)return res.status(429).json({error:'AI usage limit reached. Wait 60 seconds or until the next UTC day or month if the quota is exhausted.'});
 if(allowed!==true)return res.status(503).json({error:'Unexpected usage check result. No AI request sent.'});
 const r=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-5-mini',store:false,max_output_tokens:1800,input:letter?'Write a concise consumer bureau dispute letter, labeled PRACTICE DRAFT - NOT FOR MAILING, using only these fictional facts: '+scenarios[req.body.scenario]+'. Round '+req.body.round+'. '+(req.body.round>1?'Fictional prior response verified the disputed item; a newly obtained document described above supports the remaining error. ':'')+' Request reasonable reinvestigation under 15 USC 1681i and correction. Use placeholders for name and address. Do not invent facts, attachments, fraud, dates, or guarantee deletion.':'Analyze this fictional credit report for educational practice. Extract accounts and balances, flag possible inconsistencies, explain evidence needed. Do not infer fraud, promise deletion, or treat accurate negative items as errors. Sample: Example Bank ending 4821, Dec 15 2026, Experian $1250, Equifax $850, TransUnion $850. Demo Collections ending 2345, same date, Experian and Equifax $420. Practice Card ending 4567, TransUnion $200, 30 days late. Provide concise findings and review steps.'}),signal:AbortSignal.timeout(25000)});
 if(!r.ok){
 const payload=await r.json().catch(()=>({}));
 const e=payload.error||{};
 const safe=v=>typeof v==='string'&&/^[a-zA-Z0-9_.:-]{1,100}$/.test(v)?v:'unknown';
 const diagnostic='AI provider '+r.status+' | model: '+safe(process.env.OPENAI_MODEL||'gpt-5-mini')+' | code: '+safe(e.code)+' | type: '+safe(e.type);
 console.warn(diagnostic);
 return res.status(502).json({error:diagnostic});
 }
 const d=await r.json();const analysis=(d.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('\n');
 if(!analysis)return res.status(502).json({error:'No analysis returned. Try again later.'});
 return res.status(200).json({analysis});
 }catch{return res.status(502).json({error:'Connection failed. Try again later.'});}
};
