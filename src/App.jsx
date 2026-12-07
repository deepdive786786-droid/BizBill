import React, { useEffect, useMemo, useState } from 'react';
import { all, put, remove, getSetting, setSetting } from './store';
import { translations } from './i18n';
import { auth, db, firebaseConfigured } from './firebase';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import { collection, doc, setDoc, getDocs } from 'firebase/firestore';

const money = n => `Rs. ${Number(n || 0).toLocaleString('en-LK', {maximumFractionDigits:2})}`;
const uid = () => crypto.randomUUID();
export default function App() {
  const [lang,setLang] = useState('en'), [tab,setTab] = useState('dashboard');
  const [products,setProducts] = useState([]), [sales,setSales] = useState([]), [cart,setCart] = useState([]);
  const [name,setName] = useState(''), [price,setPrice] = useState(''), [stock,setStock] = useState('0');
  const [discount,setDiscount] = useState('0'), [customer,setCustomer] = useState('');
  const [business,setBusiness] = useState(''), [type,setType] = useState('grocery'), [receiptWidth,setReceiptWidth] = useState('58');
  const [user,setUser] = useState(null), [email,setEmail] = useState(''), [password,setPassword] = useState('');
  const [message,setMessage] = useState('');
  const t = translations[lang];
  useEffect(() => { (async()=> {
    const [p,s,l,b,bt,r] = await Promise.all([all('products'),all('sales'),getSetting('lang'),getSetting('business'),getSetting('type'),getSetting('receiptWidth')]);
    setProducts(p); setSales(s); if(l) setLang(l.value); if(b) setBusiness(b.value); if(bt) setType(bt.value); if(r) setReceiptWidth(r.value);
  })(); },[]);
  useEffect(() => { if(auth) return onAuthStateChanged(auth,setUser); },[]);
  const total = cart.reduce((s,x)=>s+x.price*x.qty,0);
  const net = Math.max(0,total-Number(discount||0));
  const today = new Date().toDateString();
  const todaySales = sales.filter(s=>new Date(s.createdAt).toDateString()===today).reduce((a,s)=>a+s.total,0);
  async function addProduct(e) {
    e.preventDefault(); if(!name.trim() || Number(price)<=0) return;
    const p={id:uid(),name:name.trim(),price:Number(price),stock:Number(stock)||0};
    await put('products',p); setProducts(await all('products')); setName('');setPrice('');setStock('0');
  }
  function addToCart(p) { setCart(c=>{const found=c.find(x=>x.id===p.id);return found?c.map(x=>x.id===p.id?{...x,qty:x.qty+1}:x):[...c,{...p,qty:1}]}); }
  async function checkout() {
    if(!cart.length) return;
    const sale={id:uid(),items:cart,total:net,subtotal:total,discount:Number(discount)||0,customer,createdAt:new Date().toISOString(),business};
    await put('sales',sale); setSales(await all('sales'));
    for(const item of cart){const p=products.find(x=>x.id===item.id);if(p){await put('products',{...p,stock:Math.max(0,p.stock-item.qty)});}}
    setProducts(await all('products'));setCart([]);setDiscount('0');setCustomer('');setMessage(t.saleDone);
    window.__lastSale=sale;
  }
  async function saveSettings(){await Promise.all([setSetting('lang',lang),setSetting('business',business),setSetting('type',type),setSetting('receiptWidth',receiptWidth)]);setMessage('Settings saved');}
  async function login(create=false){if(!firebaseConfigured){setMessage('Add Firebase web configuration first. Local billing works without login.');return;}try{create?await createUserWithEmailAndPassword(auth,email,password):await signInWithEmailAndPassword(auth,email,password);}catch(e){setMessage(e.message);}}
  async function syncCloud(){
    if(!user||!db){setMessage('Sign in and configure Firebase to sync.');return;}
    try{
      for(const p of products) await setDoc(doc(db,'users',user.uid,'products',p.id),p);
      for(const s of sales) await setDoc(doc(db,'users',user.uid,'sales',s.id),s);
      const [ps,ss]=await Promise.all([getDocs(collection(db,'users',user.uid,'products')),getDocs(collection(db,'users',user.uid,'sales'))]);
      const cloudP=ps.docs.map(d=>d.data()), cloudS=ss.docs.map(d=>d.data());
      for(const p of cloudP) await put('products',p); for(const s of cloudS) await put('sales',s);
      setProducts(await all('products'));setSales(await all('sales'));setMessage('Cloud sync completed');
    }catch(e){setMessage('Sync failed: '+e.message);}
  }
  function printSale(sale,format='receipt'){
    const width=receiptWidth==='58'?'58mm':'80mm';
    const rows=sale.items.map(i=>`<tr><td>${i.name} × ${i.qty}</td><td>${money(i.price*i.qty)}</td></tr>`).join('');
    const html=`<!doctype html><html><head><meta charset="utf-8"><title>BizBill receipt</title><style>
      @page{size:${format==='receipt'?width:'A4'} auto;margin:${format==='receipt'?'3mm':'15mm'}}
      body{font-family:Arial,sans-serif;color:#111;font-size:${format==='receipt'?'11px':'14px'};width:${format==='receipt'?width:'100%'};margin:0}
      h2,p{text-align:center;margin:5px 0}table{width:100%;border-collapse:collapse;margin:12px 0}td{padding:4px 0;border-bottom:1px dashed #aaa}
      td:last-child{text-align:right}.sum{font-weight:bold;font-size:1.2em;text-align:right}.muted{text-align:center;color:#555}
    </style></head><body><h2>${business||'BizBill'}</h2><p>${type.toUpperCase()}</p><p>${new Date(sale.createdAt).toLocaleString()}</p><p>Bill: ${sale.id.slice(0,8)}</p><p>${sale.customer||''}</p><table>${rows}</table><p>Subtotal: ${money(sale.subtotal)}</p><p>Discount: ${money(sale.discount)}</p><p class="sum">TOTAL: ${money(sale.total)}</p><p class="muted">Thank you!</p></body></html>`;
    const w=window.open('','_blank'); if(!w){setMessage('Allow pop-ups to print or save PDF.');return;} w.document.write(html);w.document.close();w.focus();setTimeout(()=>w.print(),400);
  }
  const nav=[['dashboard',t.dashboard],['billing',t.billing],['products',t.products],['history',t.history],['settings',t.settings]];
  return <div className="app">
    <header><div className="brand"><span className="mark">B</span><div><b>BizBill</b><small>{business||'Business billing'}</small></div></div><span className="plan">{t.free}</span></header>
    <nav>{nav.map(([id,label])=><button className={tab===id?'active':''} onClick={()=>setTab(id)} key={id}>{label}</button>)}</nav>
    <main>
      {message&&<div className="notice" onClick={()=>setMessage('')}>{message}　×</div>}
      {tab==='dashboard'&&<><h1>{t.dashboard}</h1><div className="stats"><div><small>{t.salesToday}</small><strong>{money(todaySales)}</strong></div><div><small>{t.items}</small><strong>{products.length}</strong></div><div><small>{t.history}</small><strong>{sales.length}</strong></div></div><div className="panel"><h3>BizBill</h3><p>{t.offline} · {firebaseConfigured?t.online:'Cloud not configured'}</p><p>{t.planNote}</p><button className="primary" onClick={()=>setTab('billing')}>{t.billing}</button></div></>}
      {tab==='products'&&<><h1>{t.products}</h1><form className="panel form" onSubmit={addProduct}><input placeholder={t.productName} value={name} onChange={e=>setName(e.target.value)} required/><div className="two"><input type="number" min="0.01" step="0.01" placeholder={t.price} value={price} onChange={e=>setPrice(e.target.value)} required/><input type="number" min="0" placeholder={t.stock} value={stock} onChange={e=>setStock(e.target.value)}/></div><button className="primary">{t.addProduct}</button></form>{products.length===0?<p>{t.empty}</p>:products.map(p=><div className="listrow" key={p.id}><div><b>{p.name}</b><small>{t.stock}: {p.stock}</small></div><strong>{money(p.price)}</strong><button className="danger" onClick={async()=>{await remove('products',p.id);setProducts(await all('products'));}}>{t.delete}</button></div>)}</>}
      {tab==='billing'&&<><h1>{t.billing}</h1><div className="panel"><input placeholder={t.customer} value={customer} onChange={e=>setCustomer(e.target.value)}/><h3>{t.choose}</h3><div className="productgrid">{products.map(p=><button className="producttile" key={p.id} onClick={()=>addToCart(p)}><b>{p.name}</b><span>{money(p.price)}</span><small>{t.stock}: {p.stock}</small></button>)}</div></div><div className="panel"><h3>{t.cart}</h3>{cart.map(i=><div className="listrow" key={i.id}><div>{i.name}<small>{money(i.price)} × {i.qty}</small></div><div className="qty"><button onClick={()=>setCart(c=>c.map(x=>x.id===i.id?{...x,qty:Math.max(1,x.qty-1)}:x))}>−</button>{i.qty}<button onClick={()=>setCart(c=>c.map(x=>x.id===i.id?{...x,qty:x.qty+1}:x))}>+</button></div><b>{money(i.price*i.qty)}</b></div>)}<label>{t.discount}</label><input type="number" min="0" value={discount} onChange={e=>setDiscount(e.target.value)}/><h2 className="total">{t.total}: {money(net)}</h2><button className="primary wide" disabled={!cart.length} onClick={checkout}>{t.checkout}</button></div></>}
      {tab==='history'&&<><h1>{t.history}</h1>{sales.length===0?<p>{t.noSales}</p>:sales.slice().reverse().map(s=><div className="listrow" key={s.id}><div><b>{money(s.total)}</b><small>{new Date(s.createdAt).toLocaleString()} · {s.items.length} {t.items}</small></div><button onClick={()=>printSale(s,'receipt')}>{t.receipt}</button><button onClick={()=>printSale(s,'pdf')}>{t.pdf}</button></div>)}</>}
      {tab==='settings'&&<><h1>{t.settings}</h1><div className="panel form"><label>{t.language}</label><select value={lang} onChange={e=>setLang(e.target.value)}><option value="en">English</option><option value="ta">தமிழ்</option><option value="si">සිංහල</option></select><label>{t.business}</label><input value={business} onChange={e=>setBusiness(e.target.value)} placeholder={t.business}/><label>{t.businessType}</label><select value={type} onChange={e=>setType(e.target.value)}>{['grocery','retail','restaurant','clothing','pharmacy','other'].map(x=><option value={x} key={x}>{t[x]}</option>)}</select><label>{t.receiptWidth}</label><select value={receiptWidth} onChange={e=>setReceiptWidth(e.target.value)}><option value="58">58mm</option><option value="80">80mm</option></select><button className="primary" onClick={saveSettings}>{t.save}</button></div><div className="panel form"><h3>{t.signIn}</h3><input type="email" placeholder={t.email} value={email} onChange={e=>setEmail(e.target.value)}/><input type="password" placeholder={t.password} value={password} onChange={e=>setPassword(e.target.value)}/><div className="two"><button onClick={()=>login(false)}>{t.signIn}</button><button onClick={()=>login(true)}>Create account</button></div>{user&&<><p>{user.email}</p><button onClick={()=>signOut(auth)}>{t.signOut}</button></>}<button className="primary" onClick={syncCloud}>{t.sync}</button></div><div className="panel"><h3>{t.premium}</h3><p>{t.planNote}</p><small>Premium purchase and Google Play Billing are not active in this starter version.</small></div></>}
    </main><footer>BizBill · Local-first billing · Data stays on this device until you configure cloud sync.</footer>
  </div>;
}