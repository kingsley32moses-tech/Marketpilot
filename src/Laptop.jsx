import React,{useState} from 'react';
const tabs=['Dashboard','Projects','Campaigns','AI CMO','Inbox'];
const info={Projects:['Laptop sales, December','60% of MWK 150,000,000 target'],'AI CMO':['Idea to review','Offer students a bundle with a laptop bag.'],Inbox:['New enquiry','“Which models do you have?”']};
export default function Laptop(){
  const [tab,setTab]=useState('Dashboard'),[on,setOn]=useState(false);
  return <div className="lt-wrap">
    {['M3 10v4h4l9 5V5L7 10z','M4 19l6-6 4 3 6-9M15 7h5v5','M12 21a9 9 0 1 0-9-9 9 9 0 0 0 9 9zM12 16a4 4 0 1 0-4-4 4 4 0 0 0 4 4z'].map((d,i)=><svg key={d} className={'lt-float f'+i} viewBox="0 0 24 24" aria-hidden="true"><path d={d}/></svg>)}
    <div className="lt-screen">
      <div className="lt-side"><b>MarketPilot</b>{tabs.map(t=><button key={t} aria-pressed={t===tab} onClick={()=>setTab(t)}>{t}</button>)}</div>
      <div className="lt-body"><strong>{tab==='Dashboard'?'Welcome back!':tab}</strong>
        {tab==='Dashboard'&&<><div className="lt-kpis">{[['3','Projects'],['128','Leads'],['24','Sales']].map(([n,l])=><div key={l}><b>{n}</b>{l}</div>)}</div>
          <svg className="lt-chart" viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 65C40 55 60 25 100 40s60 25 100-5 60-10 100-28"/><path d="M0 72C50 70 70 50 120 58s70 10 100-12 50-6 80-16"/></svg></>}
        {tab==='Campaigns'&&<div className="lt-card"><b>Student offer · WhatsApp</b><span>{on?'● Active':'Approved, not active'}</span><button onClick={()=>setOn(!on)}>{on?'Pause':'Activate'}</button></div>}
        {info[tab]&&<div className="lt-card"><b>{info[tab][0]}</b><span>{info[tab][1]}</span></div>}
      </div>
    </div>
    <div className="lt-base"/><p>Try it: tap a menu item. Sample data.</p>
  </div>;
}
