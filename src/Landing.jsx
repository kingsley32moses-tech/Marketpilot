import React,{useEffect,useState} from 'react';
import laptop from './assets/hero-laptop.jpg';
import './landing.css';

const features=[['🤖','AI marketing help','Ask the AI CMO for strategy and campaign ideas.'],['📁','Marketing projects','Set a sales target and track progress to it.'],['⚡','Campaign control','Approve, activate and pause campaigns.'],['💬','Customer inbox','Keep connected conversations together.'],['👥','Team workspaces','Invite your team with set roles.']];
const demo=[
 ['Create a project','Say what you are selling and how much money you want to make.',[['Project','Laptop sales, December'],['Sales target','MWK 150,000,000']]],
 ['Add a campaign','Choose a channel, set spending limits and write your first message.',[['Channel','WhatsApp'],['Daily limit','MWK 50,000'],['Message','Looking for a reliable laptop?']]],
 ['Approve it','Nothing is activated until an owner or admin approves.',[['Status','Approved'],['Next step','Activate']]],
 ['Track sales','Record each sale. Campaigns are marked completed at your target.',[['Made so far','MWK 90,000,000'],['Progress','60%']]]
];

function Demo({close,signUp}){
  const [i,setI]=useState(0),[title,text,rows]=demo[i];
  useEffect(()=>{const k=e=>e.key==='Escape'&&close();window.addEventListener('keydown',k);return()=>window.removeEventListener('keydown',k);},[close]);
  return <div className="lp-overlay" onClick={close}><div className="lp-modal" role="dialog" aria-modal="true" aria-label="Product demo" onClick={e=>e.stopPropagation()}>
    <button className="lp-x" aria-label="Close demo" onClick={close} autoFocus>×</button>
    <small>Demo with sample data · step {i+1} of {demo.length}</small><h3>{title}</h3><p>{text}</p>
    <dl>{rows.map(([a,b])=><div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
    <div className="lp-row"><button className="lp-btn light" disabled={!i} onClick={()=>setI(i-1)}>Back</button>
      {i<demo.length-1?<button className="lp-btn" onClick={()=>setI(i+1)}>Next</button>:<button className="lp-btn" onClick={signUp}>Get started free</button>}</div>
  </div></div>;
}

export default function Landing({onSignIn,onSignUp}){
  const [open,setOpen]=useState(false);
  const close=React.useCallback(()=>setOpen(false),[]);
  const brand=<b className="lp-brand">📈 Market<span>Pilot</span></b>;
  return <div className="lp">
    <header className="lp-hero" id="home">
      <nav>{brand}<div className="lp-links"><a href="#home">Home</a><a href="#features">Features</a><a href="#about">About</a></div>
        <div className="lp-row"><button className="lp-btn ghost" onClick={onSignIn}>Sign in</button><button className="lp-btn" onClick={onSignUp}>Get started free</button></div></nav>
      <div className="lp-main"><div>
        <p className="lp-pill">🚀 The all-in-one marketing platform</p>
        <h1>Market<span>Pilot</span><small>Plan. Create. Launch.</small><em>Grow your business.</em></h1>
        <p>Marketing tools and AI insights to help you reach more customers and increase sales.</p>
        <div className="lp-row"><button className="lp-btn big" onClick={onSignUp}>Get started free →</button><button className="lp-btn ghost big" onClick={()=>setOpen(true)}>▶ Watch demo</button></div>
      </div><img src={laptop} alt="MarketPilot dashboard illustration on a laptop"/></div>
    </header>
    <section className="lp-features" id="features">{features.map(([i,t,d])=><article key={t}><i>{i}</i><h3>{t}</h3><p>{d}</p></article>)}</section>
    <section className="lp-cta" id="about"><div><h2>Ready to grow your business?</h2><p>MarketPilot keeps your plans, campaigns and customers in one workspace.</p></div><button className="lp-btn light" onClick={onSignUp}>Get started free →</button></section>
    <footer>{brand}<span>© {new Date().getFullYear()} MarketPilot. All rights reserved.</span></footer>
    {open&&<Demo close={close} signUp={onSignUp}/>}
  </div>;
}
