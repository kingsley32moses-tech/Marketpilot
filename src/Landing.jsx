import React,{useEffect,useState} from 'react';
import Laptop from './Laptop';
import './landing.css';
import s1 from './assets/demo1.jpg';
import s2 from './assets/demo2.jpg';
import s3 from './assets/demo3.jpg';
import s4 from './assets/demo4.jpg';
import './laptop.css';

const features=[['M12 3v4M5 8h14v11H5zM9 13h.01M15 13h.01','AI marketing help','Ask the AI CMO for strategy and campaign ideas.'],['M3 6h7l2 2h9v11H3z','Marketing projects','Set a sales target and track progress to it.'],['M13 2 4 14h7l-1 8 9-12h-7z','Campaign control','Approve, activate and pause campaigns.'],['M4 4h16v12H9l-5 4z','Customer inbox','Keep connected conversations together.'],['M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 4a4 4 0 0 1 0 7M18 14a7 7 0 0 1 4 7','Team workspaces','Invite your team with set roles.']];
const demo=[
 ['Create a project','Name it and set how much money you want to make.'],
 ['Add a campaign','Choose a channel, set spending limits and write your first message.'],
 ['Approve it','An owner or admin approves before anything is activated.'],
 ['Track sales','Record each sale and watch progress to your target.']
];
const shots=[s1,s2,s3,s4];

function Demo({close,signUp}){
  const [i,setI]=useState(0),[title,text]=demo[i];
  useEffect(()=>{const k=e=>e.key==='Escape'&&close();window.addEventListener('keydown',k);return()=>window.removeEventListener('keydown',k);},[close]);
  return <div className="lp-overlay" onClick={close}><div className="lp-modal" role="dialog" aria-modal="true" aria-label="Product demo" onClick={e=>e.stopPropagation()}>
    <button className="lp-x" aria-label="Close demo" onClick={close} autoFocus>×</button>
    <small>Demo with sample data · step {i+1} of {demo.length}</small><h3>{title}</h3><p>{text}</p>
    <img className="lp-shot" src={shots[i]} alt={title+" screen with sample data"}/>
    <div className="lp-row"><button className="lp-btn light" disabled={!i} onClick={()=>setI(i-1)}>Back</button>
      {i<demo.length-1?<button className="lp-btn" onClick={()=>setI(i+1)}>Next</button>:<button className="lp-btn" onClick={signUp}>Get started free</button>}</div>
  </div></div>;
}

export default function Landing({onSignIn,onSignUp}){
  const [open,setOpen]=useState(false);
  const close=React.useCallback(()=>setOpen(false),[]);
  const brand=<b className="lp-brand"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21v-5M10 21v-9M16 21v-7M3 11l7-6 4 3 7-6M15 2h6v6"/></svg><em>Market<span>Pilot</span></em></b>;
  return <div className="lp">
    <header className="lp-hero" id="home">
      <nav>{brand}<div className="lp-links"><a href="#home">Home</a><a href="#features">Features</a><a href="#about">About</a></div>
        <div className="lp-row"><button className="lp-btn ghost" onClick={onSignIn}>Sign in</button><button className="lp-btn" onClick={onSignUp}>Get started free</button></div></nav>
      <div className="lp-main"><div>
        <p className="lp-pill">The all-in-one marketing platform</p>
        <h1>Market<span>Pilot</span><small>Plan. Create. Launch.</small><em>Grow your business.</em></h1>
        <p>Marketing tools and AI insights to help you reach more customers and increase sales.</p>
        <div className="lp-row"><button className="lp-btn big" onClick={onSignUp}>Get started free →</button><button className="lp-btn ghost big" onClick={()=>setOpen(true)}>▶ Watch demo</button></div>
      </div><Laptop/></div>
    </header>
    <section className="lp-features" id="features">{features.map(([i,t,d])=><article key={t}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={i}/></svg><h3>{t}</h3><p>{d}</p></article>)}</section>
    <section className="lp-strip">{[['You approve','before a campaign is activated'],['Sales target','campaigns stop when reached'],['Team roles','control who can do what'],['MWK','built in for your budgets']].map(([a,b])=><div key={a}><b>{a}</b>{b}</div>)}</section>
    <section className="lp-about" id="about"><h2>About MarketPilot</h2><p>MarketPilot is a workspace for business owners and small teams to plan marketing, control campaigns and track sales toward a target. Nothing is activated without approval.</p></section>
    <section className="lp-cta"><div><h2>🚀 Ready to grow your business?</h2><p>MarketPilot keeps your plans, campaigns and customers in one workspace.</p></div><button className="lp-btn light" onClick={onSignUp}>Get started free →</button></section>
    <footer>{brand}<div className="lp-row"><a href="/terms.html">Terms</a><a href="/privacy.html">Privacy</a><a href="mailto:kingsley32moses@gmail.com">Contact</a></div><span>© {new Date().getFullYear()} MarketPilot. All rights reserved.</span></footer>
    {open&&<Demo close={close} signUp={onSignUp}/>}
  </div>;
}
