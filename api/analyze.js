export default function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 return res.status(403).json({error:'AI is disabled in the isolated V6 vault staging build.'});
}
