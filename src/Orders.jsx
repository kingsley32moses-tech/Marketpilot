import React, { useState } from 'react';

export function Orders({ data, update, notify }) {
  const orders = data.orders || [];
  const [f, setF] = useState({ name: '', job: '', due: '', price: '' });
  const field = (k, label, type = 'text') => <div className="field"><label>{label}<input type={type} required={k !== 'price'} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></label></div>;
  const save = e => { e.preventDefault(); update('orders', [...orders, { ...f, id: crypto.randomUUID(), done: false }]); setF({ name: '', job: '', due: '', price: '' }); notify('Order added.'); };
  const sorted = [...orders].sort((a, b) => a.done - b.done || a.due.localeCompare(b.due));
  return <>
    <h1>Orders</h1><p>Your jobs, soonest first.</p>
    <form className="panel tool" onSubmit={save}>{field('name', 'Customer')}{field('job', 'What to make')}{field('due', 'Promised by', 'datetime-local')}{field('price', 'Price (MWK)', 'number')}<button className="btn primary">Add order</button></form>
    {sorted.map(o => <div className="panel tool" key={o.id}>
      <b>{o.name}: {o.job}</b>
      <p>{o.done ? 'Done' : new Date(o.due) < new Date() ? 'Overdue' : 'Due'} · {new Date(o.due).toLocaleString()}{o.price && ` · MWK ${Number(o.price).toLocaleString()}`}</p>
      <p><b>{o.paid ? 'Paid' : 'Not paid yet'}</b></p>
      {!o.paid && Number(o.price) > 0 && <button className="btn primary" onClick={() => { if (!confirm(`Have you seen MWK ${Number(o.price).toLocaleString()} from ${o.name} in your wallet?`)) return; update('orders', orders.map(x => x.id === o.id ? { ...x, paid: true } : x)); update('sales', [{ id: crypto.randomUUID(), customerId: '', campaignId: '', amount: Number(o.price), platform: 'Other', reference: `Order: ${o.job}`, status: 'Received', at: new Date().toISOString() }, ...(data.sales || [])]); notify('Marked paid and added to your sales.'); }}>Mark paid</button>}
      <button className="btn secondary" onClick={() => update('orders', orders.map(x => x.id === o.id ? { ...x, done: !x.done } : x))}>{o.done ? 'Reopen' : 'Mark done'}</button>
    </div>)}
  </>;
}

export function FindCustomers({ supabase, workspaceId, notify }) {
  const [service, setService] = useState('photo editing');
  const [area, setArea] = useState('Malawi');
  const [post, setPost] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const search = q => `https://www.facebook.com/search/posts?q=${encodeURIComponent(`${q} ${area}`)}`;
  async function draft() {
    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const r = await fetch('/api/ai/reply', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` }, body: JSON.stringify({ workspaceId, service, post }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error); setReply(d.reply);
    } catch (e) { notify(e.message || 'Could not write a reply.'); } finally { setBusy(false); }
  }
  return <>
    <h1>Find customers</h1><p>Find people who are asking, then answer them yourself.</p>
    <div className="panel tool">
      <div className="field"><label>Your service<input value={service} onChange={e => setService(e.target.value)} /></label></div>
      <div className="field"><label>Area<input value={area} onChange={e => setArea(e.target.value)} /></label></div>
      {[`looking for ${service}`, `who can do ${service}`, `need ${service}`].map(q => <a className="btn secondary" key={q} href={search(q)} target="_blank" rel="noreferrer">Search “{q}”</a>)}
    </div>
    <div className="panel tool">
      <div className="field"><label>Paste a post where someone is asking<textarea rows="4" value={post} onChange={e => setPost(e.target.value)} /></label></div>
      <button className="btn primary" disabled={busy || !post.trim()} onClick={draft}>{busy ? 'Writing…' : 'Draft my reply'}</button>
      {reply && <><textarea rows="5" value={reply} onChange={e => setReply(e.target.value)} /><button className="btn secondary" onClick={() => navigator.clipboard.writeText(reply).then(() => notify('Copied.'), () => notify('Select the text and copy it.'))}>Copy reply</button></>}
    </div>
  </>;
}

const shrink = file => new Promise((res, rej) => {
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => { const k = Math.min(1, 500 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.7)); };
  img.onerror = rej; img.src = url;
});

export function Products({ data, update, notify }) {
  const products = data.products || [];
  const blank = { name: '', price: '', about: '', delivery: '', faq: '', photo: '' };
  const [f, setF] = useState(blank);
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const labels = { name: 'Product or service', price: 'Price (MWK)', about: 'What it is, how it works, who it is for', delivery: 'Delivery time and how to pay', faq: 'Common questions and your answers' };
  const save = e => { e.preventDefault(); update('products', f.id ? products.map(p => p.id === f.id ? f : p) : [...products, { ...f, id: crypto.randomUUID() }]); setF(blank); notify('Product saved.'); };
  return <>
    <h1>Products</h1><p>The chat AI answers from what you write here.</p>
    <form className="panel tool" onSubmit={save}>
      {Object.entries(labels).map(([k, l]) => <div className="field" key={k}><label>{l}{k === 'name' || k === 'price' ? <input required value={f[k]} onChange={e => set(k, e.target.value)} /> : <textarea rows="3" maxLength="800" value={f[k]} onChange={e => set(k, e.target.value)} />}</label></div>)}
      <div className="field"><label>Picture<input type="file" accept="image/*" onChange={e => e.target.files[0] && shrink(e.target.files[0]).then(v => set('photo', v), () => notify('That picture could not be read.'))} /></label></div>
      {f.photo && <img src={f.photo} alt="Product preview" style={{ maxWidth: '100%', borderRadius: 10 }} />}
      <button className="btn primary">Save product</button>
    </form>
    {products.map(p => <div className="panel tool" key={p.id}>{p.photo && <img src={p.photo} alt={p.name} style={{ maxWidth: 160, borderRadius: 10 }} />}<b>{p.name} · MWK {p.price}</b><button className="btn secondary" onClick={() => setF(p)}>Edit</button></div>)}
  </>;
}
