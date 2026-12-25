// Additive MarketPilot companion route. Import and call installAiImageStudioRoutes(app).
// Requires @supabase/supabase-js and the additive SQL migration in this folder.
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export function installAiImageStudioRoutes(app) {
  app.post('/api/integrations/ai-image-studio/import', async (req,res) => {
    try {
      const secret=process.env.MARKETPILOT_BRIDGE_SECRET;
      const timestamp=req.get('x-studio-timestamp')||'';
      const signature=req.get('x-studio-signature')||'';
      const ts=Number(timestamp);
      if(!secret||!timestamp||!signature||!Number.isFinite(ts)||Math.abs(Date.now()-ts)>5*60*1000) return res.status(401).json({error:'Invalid or expired Studio signature.'});
      const raw=JSON.stringify(req.body||{});
      const expected=crypto.createHmac('sha256',secret).update(`${timestamp}.${raw}`).digest('hex');
      const a=Buffer.from(signature,'hex'),b=Buffer.from(expected,'hex');
      if(a.length!==b.length||!crypto.timingSafeEqual(a,b)) return res.status(401).json({error:'Studio signature verification failed.'});
      const {imageData,prompt,title,workspaceId,projectId,accessToken}=req.body||{};
      if(typeof accessToken!=='string'||!accessToken||typeof imageData!=='string'||!/^data:image\/(png|jpeg|webp);base64,/.test(imageData)||imageData.length>18_000_000||!workspaceId) return res.status(400).json({error:'A valid MarketPilot session, workspace and image are required.'});
      const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL;
      const anon=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY;
      if(!url||!anon) return res.status(503).json({error:'MarketPilot Supabase configuration is missing.'});
      const userClient=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:`Bearer ${accessToken}`}}});
      const {data:auth,error:authError}=await userClient.auth.getUser(accessToken);
      if(authError||!auth?.user) return res.status(401).json({error:'Your MarketPilot session has expired. Reconnect and try again.'});
      const {data:member,error:memberError}=await userClient.from('workspace_members').select('role').eq('workspace_id',workspaceId).eq('user_id',auth.user.id).maybeSingle();
      if(memberError||!member) return res.status(403).json({error:'You do not have access to this MarketPilot workspace.'});
      if(member.role==='analyst') return res.status(403).json({error:'Your MarketPilot role is read-only.'});
      const [mime,b64]=imageData.slice(5).split(';base64,');
      const bytes=Buffer.from(b64,'base64');
      if(bytes.length>12*1024*1024) return res.status(413).json({error:'Image exceeds the 12 MB transfer limit.'});
      const ext=mime==='image/jpeg'?'jpg':mime==='image/webp'?'webp':'png';
      const imageId=crypto.randomUUID();
      const storagePath=`${workspaceId}/${auth.user.id}/${imageId}.${ext}`;
      const {error:uploadError}=await userClient.storage.from('marketpilot-images').upload(storagePath,bytes,{contentType:mime,upsert:false});
      if(uploadError) return res.status(502).json({error:'Could not store the image in MarketPilot. Apply migration 011 and retry.'});
      const {data:record,error:recordError}=await userClient.from('mp_generated_images').insert({id:imageId,workspace_id:workspaceId,created_by:auth.user.id,prompt:String(prompt||'Imported from AI Image Studio').slice(0,8000),action:'generate',model:'external-ai-image-studio',size:'imported',quality:'external',format:ext,storage_path:storagePath}).select('id').single();
      if(recordError){await userClient.storage.from('marketpilot-images').remove([storagePath]);return res.status(502).json({error:'Image uploaded but its library record could not be saved.'});}
      res.json({ok:true,assetId:record.id,message:'Image added to your MarketPilot image library.'});
    } catch(e) { res.status(500).json({error:'MarketPilot image import failed.'}); }
  });
}
