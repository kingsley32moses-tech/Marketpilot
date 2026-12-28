import React,{useEffect,useState,useCallback} from 'react';
import {supabase} from './lib/supabase';
import './projects.css';

const grid={display:'grid',gap:8,gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',alignItems:'end'};
const box={background:'#fff',border:'1px solid #dde2ea',borderRadius:6,padding:14,marginBottom:12};
const input={width:'100%',padding:8,border:'1px solid #cfd6e0',borderRadius:4,font:'inherit'};

function Field({name,label,...p}){return <label><small>{label}</small><input name={name} style={input} required {...p}/></label>;}
const money=(c,v)=>`${c} ${Number(v).toLocaleString()}`;

function Campaign({c,currency,canEdit,canApprove,run}){
  const [msg,setMsg]=useState(c.first_message);
  const dirty=msg!==c.first_message;
  const move=s=>run(supabase.rpc('mp_set_status',{p_id:c.id,p_status:s}));
  return <div style={{borderTop:'1px solid #dde2ea',padding:'10px 0'}}>
    <strong>{c.name}</strong> · {c.channel} · <em>{c.status}</em>
    <div><small>Total {money(currency,c.total_limit)} · daily {money(currency,c.daily_limit)} · weekly {money(currency,c.weekly_limit)}</small></div>
    <label><small>First customer message (editing it cancels approval)</small>
      <textarea style={input} rows={3} value={msg} disabled={!canEdit} onChange={e=>setMsg(e.target.value)}/></label>
    {canEdit&&dirty&&<button className="btn primary" onClick={()=>run(supabase.from('mp_campaigns').update({first_message:msg}).eq('id',c.id))}>Save message</button>}
    {canApprove&&!dirty&&<span style={{display:'inline-flex',gap:8}}>
      {c.status==='draft'&&<button className="btn primary" disabled={!msg.trim()} onClick={()=>move('approved')}>Approve</button>}
      {(c.status==='approved'||c.status==='paused')&&<button className="btn primary" onClick={()=>move('active')}>{c.status==='paused'?'Resume':'Activate'}</button>}
      {c.status==='active'&&<button className="btn" onClick={()=>move('paused')}>Pause</button>}
      {!['completed','cancelled'].includes(c.status)&&<button className="btn" onClick={()=>window.confirm('Cancel this campaign permanently?')&&move('cancelled')}>Cancel</button>}
    </span>}
  </div>;
}

export default function MarketingProjects({workspaceId,role}){
  const [projects,setProjects]=useState(null),[campaigns,setCampaigns]=useState([]),[sales,setSales]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const canEdit=['owner','admin','member'].includes(role),canApprove=['owner','admin'].includes(role);
  const load=useCallback(async()=>{
    const [p,c,v]=await Promise.all([
      supabase.from('mp_projects').select('*').eq('workspace_id',workspaceId).order('created_at',{ascending:false}),
      supabase.from('mp_campaigns').select('*').eq('workspace_id',workspaceId).order('name'),
      supabase.from('mp_sales').select('project_id,amount')]);
    const failed=p.error||c.error||v.error;
    if(failed){setError(failed.message);return;}
    setProjects(p.data);setCampaigns(c.data);setSales(v.data);
  },[workspaceId]);
  useEffect(()=>{setProjects(null);setError('');load();},[load]);
  async function run(query){
    setBusy(true);setError('');
    const {error}=await query;
    if(error)setError(error.message);else await load();
    setBusy(false);return !error;
  }
  async function submit(e,table,extra){
    e.preventDefault();const form=e.currentTarget;
    if(busy)return;
    if(await run(supabase.from(table).insert({...Object.fromEntries(new FormData(form)),...extra,workspace_id:workspaceId})))form.reset();
  }
  async function submitSale(e,project_id){
    e.preventDefault();const form=e.currentTarget;
    if(busy)return;
    if(await run(supabase.from('mp_sales').insert({project_id,amount:new FormData(form).get('amount')})))form.reset();
  }
  return <div className="mp">
    <h1>Marketing projects</h1>
    <p>Set a sales target, add a campaign, approve it, then record sales.</p>
    {error&&<p role="alert" style={{color:'#b42318'}}>{error}</p>}
    {canEdit&&<form style={{...box,...grid}} onSubmit={e=>submit(e,'mp_projects')}>
      <Field name="name" label="Project name"/><Field name="objective" label="Objective"/>
      <Field name="revenue_target" label="Money you want to make (MWK)" type="number" min="1"/>
      <button className="btn primary" disabled={busy}>Create project</button>
    </form>}
    {!projects?<p>{error?'':'Loading…'}</p>:!projects.length?<p>No projects yet. Fill in the form above to create your first one.</p>:projects.map(p=><section key={p.id} style={box}>
      <h3>{p.name}</h3>
      <progress aria-label="Sales target progress" max={Number(p.revenue_target)||1} value={sales.filter(x=>x.project_id===p.id).reduce((t,x)=>t+Number(x.amount),0)}/>
      {!campaigns.some(c=>c.project_id===p.id)&&<p><b>Next step:</b> open “Add campaign” below.</p>}<p>{p.objective} </p>
      <p><strong>{money(p.currency,sales.filter(x=>x.project_id===p.id).reduce((t,x)=>t+Number(x.amount),0))}</strong> made of {money(p.currency,p.revenue_target)}{p.reached_at&&' · Target reached, campaigns stopped'}</p>
      {canApprove&&<form style={grid} onSubmit={e=>{const a=new FormData(e.currentTarget).get('amount');if(!window.confirm(`Record a sale of ${money(p.currency,a)}? It cannot be undone here.`)){e.preventDefault();return;}submitSale(e,p.id);}}>
        <Field name="amount" label="Sale received" type="number" min="0.01" step="0.01"/><button className="btn" disabled={busy}>Record sale</button></form>}
      {campaigns.filter(c=>c.project_id===p.id).map(c=><Campaign key={c.id} c={c} currency={p.currency} canEdit={canEdit} canApprove={canApprove} run={run}/>)}
      {canEdit&&<details><summary>Add campaign</summary><form style={grid} onSubmit={e=>submit(e,'mp_campaigns',{project_id:p.id})}>
        <Field name="name" label="Campaign name"/>
        <label><small>Channel</small><select name="channel" style={input}>{['WhatsApp','Email','Facebook','Instagram','Paid advertising'].map(x=><option key={x}>{x}</option>)}</select></label>
        {[['total_limit','Total limit'],['daily_limit','Daily limit'],['weekly_limit','Weekly limit']].map(([n,l])=><Field key={n} name={n} label={l} type="number" min="0"/>)}
        <button className="btn primary" disabled={busy}>Save draft</button>
      </form></details>}
    </section>)}
  </div>;
}
