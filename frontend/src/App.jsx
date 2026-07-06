/**
 * VivasAI — Tamil Nadu Agricultural Multi-Agent Advisory
 * React Frontend · Vite · Powered by Google Gemini 2.0 Flash
 */
import { useState } from "react";

const DISTRICTS = ["Ariyalur","Chengalpattu","Chennai","Coimbatore","Cuddalore","Dharmapuri","Dindigul","Erode","Kallakurichi","Kancheepuram","Kanyakumari","Karur","Krishnagiri","Madurai","Mayiladuthurai","Nagapattinam","Namakkal","Nilgiris","Perambalur","Pudukkottai","Ramanathapuram","Ranipet","Salem","Sivagangai","Tenkasi","Thanjavur","Theni","Thoothukudi","Tiruchirappalli","Tirunelveli","Tirupathur","Tiruppur","Tiruvallur","Tiruvannamalai","Tiruvarur","Vellore","Viluppuram","Virudhunagar"];
const CROPS = [{en:"Rice",ta:"நெல்"},{en:"Wheat",ta:"கோதுமை"},{en:"Sugarcane",ta:"கரும்பு"},{en:"Banana",ta:"வாழை"},{en:"Coconut",ta:"தென்னை"},{en:"Mango",ta:"மாம்பழம்"},{en:"Tomato",ta:"தக்காளி"},{en:"Onion",ta:"வெங்காயம்"},{en:"Chili",ta:"மிளகாய்"},{en:"Cotton",ta:"பருத்தி"},{en:"Groundnut",ta:"நிலக்கடலை"},{en:"Maize",ta:"மக்காச்சோளம்"},{en:"Turmeric",ta:"மஞ்சள்"},{en:"Black Pepper",ta:"மிளகு"},{en:"Cassava",ta:"மரவள்ளி"}];
const AGENTS = [
  {id:"weather",  name:"Weather Agent",  tamil:"வானிலை முகவர்",   icon:"🌦️", color:"#67E8F9"},
  {id:"crop",     name:"Crop Expert",    tamil:"பயிர் நிபுணர்",    icon:"🌾", color:"#4ADE80"},
  {id:"pest",     name:"Pest Detector",  tamil:"பூச்சி கண்டுபிடி", icon:"🔬", color:"#FCA5A5"},
  {id:"market",   name:"Market Intel",   tamil:"சந்தை தகவல்",      icon:"📊", color:"#FCD34D"},
  {id:"synthesis",name:"Advisory AI",   tamil:"ஆலோசனை AI",        icon:"🧠", color:"#D8B4FE"},
];
const MONTH      = new Date().toLocaleString('default',{month:'long'});
const API_BASE   = import.meta.env.VITE_API_URL || "";
const GEMINI_KEY = import.meta.env.VITE_GEMINI_KEY || "";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";
const MODE       = API_BASE ? "backend" : "direct";

async function callBackend(payload) {
  const r = await fetch(`${API_BASE}/api/advisory`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  if(!r.ok) throw new Error(`Backend ${r.status}`);
  return r.json();
}

async function callGemini(system, user, key) {
  const r = await fetch(`${GEMINI_URL}?key=${key}`,{
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({
      system_instruction:{parts:[{text:system}]},
      contents:[{role:"user",parts:[{text:user}]}],
      generationConfig:{temperature:0.7,maxOutputTokens:1000,responseMimeType:"application/json"}
    })
  });
  if(!r.ok){const e=await r.json().catch(()=>({}));throw new Error(`Gemini ${r.status}: ${e.error?.message||r.statusText}`);}
  const d = await r.json();
  const text = d.candidates?.[0]?.content?.parts?.[0]?.text||"";
  try{return JSON.parse(text);}catch{const m=text.match(/\{[\s\S]*\}/);return JSON.parse(m?.[0]||text);}
}

function AgentCard({agent,status}){
  const running=status==='running',done=status==='done',col=agent.color;
  return(
    <div style={{padding:"14px 15px",borderRadius:"14px",border:`1px solid ${running?col:done?col+"44":"rgba(255,255,255,0.07)"}`,background:running?`${col}10`:done?`${col}07`:"rgba(255,255,255,0.02)",boxShadow:running?`0 0 22px ${col}1E`:"none",opacity:status?1:0.4,transition:"all 0.4s ease"}}>
      <div style={{display:"flex",alignItems:"center",gap:"11px"}}>
        <span style={{fontSize:"21px",flexShrink:0}}>{agent.icon}</span>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:"12px",fontWeight:"700",color:running?col:done?"#E8F5E9":"rgba(232,245,233,0.4)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{agent.name}</div>
          <div style={{fontSize:"10px",color:`${col}80`,marginTop:"1px"}}>{agent.tamil}</div>
        </div>
        {running&&<div style={{width:16,height:16,borderRadius:"50%",border:`2px solid ${col}30`,borderTop:`2px solid ${col}`,animation:"spin 0.8s linear infinite",flexShrink:0}}/>}
        {done&&<div style={{width:19,height:19,borderRadius:"50%",background:`${col}18`,border:`1px solid ${col}55`,display:"flex",alignItems:"center",justifyContent:"center",color:col,fontSize:"10px",fontWeight:"800",flexShrink:0}}>✓</div>}
        {!status&&<div style={{width:6,height:6,borderRadius:"50%",background:"rgba(255,255,255,0.1)",flexShrink:0}}/>}
      </div>
      {running&&<div style={{marginTop:"10px",height:2,background:"rgba(255,255,255,0.06)",borderRadius:1,overflow:"hidden",position:"relative"}}><div style={{position:"absolute",top:0,height:"100%",width:"60%",background:`linear-gradient(90deg,transparent,${col},transparent)`,animation:"shimmer 1.4s ease-in-out infinite"}}/></div>}
      {done&&<div style={{marginTop:"6px",fontSize:"10px",color:"rgba(232,245,233,0.3)"}}>Analysis complete ✓</div>}
    </div>
  );
}

function ResultPanel({agent,data}){
  if(!data) return <div style={{padding:"40px",textAlign:"center",color:"rgba(232,245,233,0.2)"}}>Waiting…</div>;
  if(data._error) return <div style={{padding:"20px"}}><div style={{padding:"14px",background:"rgba(252,165,165,0.08)",border:"1px solid rgba(252,165,165,0.25)",borderRadius:"12px",color:"#FCA5A5",fontSize:"13px"}}>⚠️ {data._error}</div></div>;
  if(agent.id==="synthesis"){
    const sc=data.overallScore,scC=sc>70?"#4ADE80":sc>40?"#FCD34D":"#FCA5A5";
    return(
      <div style={{padding:"18px",display:"flex",flexDirection:"column",gap:"10px"}}>
        <div style={{borderRadius:16,padding:18,background:"linear-gradient(135deg,rgba(216,180,254,0.07),rgba(74,222,128,0.04))",border:"1px solid rgba(216,180,254,0.16)"}}>
          {sc!=null&&<div style={{display:"flex",alignItems:"center",gap:14,marginBottom:14,paddingBottom:14,borderBottom:"1px solid rgba(255,255,255,0.05)"}}>
            <div style={{width:56,height:56,borderRadius:"50%",border:`3px solid ${scC}`,background:`${scC}0E`,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",flexShrink:0}}>
              <div style={{fontSize:18,fontWeight:900,color:scC,lineHeight:1}}>{sc}</div>
              <div style={{fontSize:6,textTransform:"uppercase",letterSpacing:"0.1em",color:`${scC}80`}}>HEALTH</div>
            </div>
            <div><div style={{fontSize:10,fontWeight:700,letterSpacing:"0.12em",color:"#D8B4FE",marginBottom:3}}>🧠 VIVASAI — ஆலோசனை</div><div style={{fontSize:10,color:"rgba(232,245,233,0.3)"}}>Gemini 5-agent synthesis · {MONTH}</div></div>
          </div>}
          {data.tamilSummary&&<div style={{fontSize:16,lineHeight:"1.95",color:"#A7F3D0",fontWeight:500,marginBottom:10}}>{data.tamilSummary}</div>}
          {data.englishSummary&&<div style={{fontSize:12,color:"rgba(232,245,233,0.52)",lineHeight:"1.7",paddingTop:10,borderTop:"1px solid rgba(255,255,255,0.05)"}}>{data.englishSummary}</div>}
        </div>
        {data.priorityActions?.length>0&&<div style={{borderRadius:14,padding:14,background:"rgba(252,211,77,0.04)",border:"1px solid rgba(252,211,77,0.12)"}}>
          <div style={{fontSize:10,fontWeight:700,letterSpacing:"0.12em",color:"#FCD34D",marginBottom:10}}>⚡ PRIORITY ACTIONS / முன்னுரிமை நடவடிக்கைகள்</div>
          {data.priorityActions.map((a,i)=><div key={i} style={{display:"flex",gap:10,alignItems:"flex-start",padding:"8px 10px",marginBottom:6,background:"rgba(252,211,77,0.05)",borderRadius:9,border:"1px solid rgba(252,211,77,0.08)"}}><div style={{minWidth:19,height:19,borderRadius:"50%",background:"rgba(252,211,77,0.15)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:800,color:"#FCD34D",flexShrink:0}}>{i+1}</div><div style={{fontSize:12,color:"#E8F5E9",lineHeight:"1.55"}}>{a}</div></div>)}
        </div>}
        {data.governmentSchemes?.length>0&&<div style={{borderRadius:14,padding:14,background:"rgba(103,232,249,0.04)",border:"1px solid rgba(103,232,249,0.1)"}}>
          <div style={{fontSize:10,fontWeight:700,letterSpacing:"0.12em",color:"#67E8F9",marginBottom:10}}>🏛️ GOVERNMENT SCHEMES / அரசு திட்டங்கள்</div>
          <div>{data.governmentSchemes.map((s,i)=><span key={i} style={{display:"inline-flex",padding:"5px 12px",borderRadius:20,margin:"0 6px 6px 0",background:"rgba(103,232,249,0.08)",border:"1px solid rgba(103,232,249,0.25)",color:"#67E8F9",fontSize:11,fontWeight:600}}>{s}</span>)}</div>
        </div>}
        {data.encouragement&&<div style={{borderRadius:14,padding:14,textAlign:"center",background:"linear-gradient(135deg,rgba(74,222,128,0.04),rgba(216,180,254,0.04))",border:"1px solid rgba(74,222,128,0.09)"}}><div style={{fontSize:15,color:"#A7F3D0",fontStyle:"italic",lineHeight:"1.8"}}>{data.encouragement}</div></div>}
      </div>
    );
  }
  const col=agent.color,entries=Object.entries(data).filter(([k])=>!k.startsWith("_"));
  const tamil=entries.find(([k])=>k.toLowerCase().includes("tamil"));
  const others=entries.filter(([k])=>!k.toLowerCase().includes("tamil"));
  const rv=(key,val)=>{
    if(key==="severity"){const c={Low:"#4ADE80",Medium:"#FCD34D",High:"#FCA5A5"}[val]||"#aaa";return<span style={{padding:"4px 11px",borderRadius:20,background:`${c}15`,border:`1px solid ${c}40`,color:c,fontSize:11,fontWeight:700}}>{val}</span>;}
    if(key==="priceTrend"){const c={Rising:"#4ADE80",Falling:"#FCA5A5",Stable:"#FCD34D"}[val]||"#aaa",a={Rising:"↑ ",Falling:"↓ ",Stable:"→ "}[val]||"";return<span style={{padding:"4px 11px",borderRadius:20,background:`${c}15`,border:`1px solid ${c}40`,color:c,fontSize:11,fontWeight:700}}>{a+val}</span>;}
    if(Array.isArray(val))return<div>{val.map((v,i)=><div key={i} style={{display:"flex",gap:8,padding:"7px 10px",background:"rgba(255,255,255,0.02)",border:"1px solid rgba(255,255,255,0.05)",borderRadius:8,marginBottom:5,fontSize:12,color:"#E8F5E9",lineHeight:"1.5"}}><span style={{color:col,fontSize:11,marginTop:2,flexShrink:0}}>•</span>{v}</div>)}</div>;
    return<div style={{fontSize:13,color:"#E8F5E9",lineHeight:"1.6"}}>{String(val)}</div>;
  };
  return(
    <div style={{padding:"18px",display:"flex",flexDirection:"column",gap:"10px"}}>
      {tamil&&<div style={{borderRadius:16,padding:16,background:`linear-gradient(135deg,${col}0A,${col}04)`,border:`1px solid ${col}28`}}><div style={{fontSize:10,fontWeight:700,letterSpacing:"0.12em",color:col,marginBottom:9}}>{agent.icon} {agent.tamil} — ஆலோசனை</div><div style={{fontSize:16,lineHeight:"1.95",color:"#A7F3D0"}}>{tamil[1]}</div></div>}
      {others.map(([k,v])=><div key={k} style={{background:"rgba(255,255,255,0.025)",border:"1px solid rgba(255,255,255,0.065)",borderRadius:12,padding:13}}><div style={{fontSize:9,fontWeight:700,letterSpacing:"0.12em",textTransform:"uppercase",color:col,marginBottom:7}}>{k.replace(/([A-Z])/g," $1").trim()}</div>{rv(k,v)}</div>)}
    </div>
  );
}

export default function VivasAI(){
  const [step,setStep]=useState("home");
  const [name,setName]=useState("");
  const [dist,setDist]=useState("");
  const [crop,setCrop]=useState("");
  const [q,setQ]=useState("");
  const [gemKey,setGemKey]=useState(GEMINI_KEY);
  const [keyOpen,setKeyOpen]=useState(!GEMINI_KEY);
  const [agSt,setAgSt]=useState({});
  const [results,setResults]=useState({});
  const [tab,setTab]=useState("synthesis");
  const [err,setErr]=useState("");
  const [loading,setLoading]=useState(false);

  const upSt=(id,s)=>setAgSt(p=>({...p,[id]:s}));
  const upR=(id,d)=>setResults(p=>({...p,[id]:d}));

  async function go(){
    if(!name||!dist||!crop||!q){setErr("Please fill all fields / அனைத்து புலங்களும் தேவை");return;}
    if(MODE==="direct"&&!gemKey){setErr("Enter your Gemini API key");setKeyOpen(true);return;}
    setErr("");setLoading(true);setStep("running");setAgSt({});setResults({});
    const co=CROPS.find(c=>c.en===crop)||{en:crop,ta:crop};
    try{
      if(MODE==="backend"){
        setAgSt({weather:"running",crop:"running",pest:"running",market:"running"});
        const data=await callBackend({farmer_name:name,district:dist,crop_en:co.en,crop_ta:co.ta,month:MONTH,problem:q});
        setAgSt({weather:"done",crop:"done",pest:"done",market:"done",synthesis:"done"});
        setResults({weather:data.agents.weather,crop:data.agents.crop_expert,pest:data.agents.pest_detector,market:data.agents.market_intel,synthesis:data.agents.synthesis});
      } else {
        const ctx=`Farmer: ${name}, District: ${dist} (Tamil Nadu), Crop: ${co.en} (${co.ta}), Month: ${MONTH}. Problem: ${q}`;
        upSt("weather","running");upSt("crop","running");upSt("pest","running");upSt("market","running");
        const call=(sys,usr)=>callGemini(sys,usr,gemKey);
        const W=call("Weather intelligence agent for Tamil Nadu agriculture.",`${ctx}\nReturn JSON: {"weatherSummary":"","rainfall":"","temperature":"","farmingImpact":"","tamilWeatherAdvice":"Tamil script"}`).then(r=>{upSt("weather","done");upR("weather",r);return r;});
        const C=call("Senior agronomist for Tamil Nadu crops.",`${ctx}\nReturn JSON: {"diagnosis":"","immediateAction":"","longTermAdvice":"","bestPractices":["","",""],"tamilCropAdvice":"Tamil script"}`).then(r=>{upSt("crop","done");upR("crop",r);return r;});
        const P=call("Plant pathologist for Tamil Nadu farms.",`${ctx}\nReturn JSON: {"identifiedThreat":"","severity":"Low or Medium or High","organicSolution":"","chemicalSolution":"","preventionTips":["",""],"tamilPestAdvice":"Tamil script"}`).then(r=>{upSt("pest","done");upR("pest",r);return r;});
        const M=call("Market intelligence agent for Tamil Nadu APMC.",`${ctx}\nReturn JSON: {"priceRange":"Rs.X-Y/quintal","priceTrend":"Rising or Falling or Stable","bestSellTime":"","nearestMarkets":["",""],"governmentScheme":"","tamilMarketAdvice":"Tamil script"}`).then(r=>{upSt("market","done");upR("market",r);return r;});
        const [wr,cr,pr,mr]=await Promise.all([W,C,P,M]);
        upSt("synthesis","running");
        const syn=await call("Final synthesis agent for VivasAI Tamil Nadu.",`${ctx}\nWeather:${JSON.stringify(wr)}\nCrop:${JSON.stringify(cr)}\nPest:${JSON.stringify(pr)}\nMarket:${JSON.stringify(mr)}\nReturn JSON: {"tamilSummary":"4-5 Tamil sentences","englishSummary":"English","priorityActions":["","",""],"overallScore":75,"governmentSchemes":["",""],"encouragement":"Tamil"}`);
        upSt("synthesis","done");upR("synthesis",syn);
      }
    }catch(e){setErr(`Error: ${e.message}`);setStep("home");}
    finally{setLoading(false);}
    setStep("results");setTab("synthesis");
  }

  const BG={minHeight:"100vh",background:"linear-gradient(160deg,#030A05 0%,#071512 50%,#030A05 100%)",color:"#E8F5E9",fontFamily:"'Segoe UI',system-ui,sans-serif",display:"flex",flexDirection:"column"};
  const HDR={textAlign:"center",padding:"22px 20px 16px",borderBottom:"1px solid rgba(74,222,128,0.1)",background:"rgba(0,0,0,0.2)",flexShrink:0};
  const INP=(ex={})=>({width:"100%",background:"rgba(255,255,255,0.04)",border:"1px solid rgba(74,222,128,0.16)",borderRadius:10,color:"#E8F5E9",padding:"9px 13px",fontSize:14,outline:"none",...ex});
  const LBL={display:"block",fontSize:10,fontWeight:700,color:"#4ADE80",textTransform:"uppercase",letterSpacing:"0.12em",marginBottom:5};

  if(step==="home") return(
    <div style={BG}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}@keyframes shimmer{0%{left:-120%}100%{left:200%}}input::placeholder,textarea::placeholder{color:rgba(232,245,233,0.25)}select option{background:#071512}@media(max-width:420px){.row2{grid-template-columns:1fr!important}}`}</style>
      <div style={HDR}>
        <div style={{fontSize:36,fontWeight:900,letterSpacing:-1.5,lineHeight:1}}><span style={{color:"#4ADE80"}}>Vivas</span><span style={{color:"#FCD34D"}}>AI</span></div>
        <div style={{fontSize:15,color:"rgba(74,222,128,0.55)",marginTop:4,fontWeight:500}}>விவசாய் AI</div>
        <span style={{display:"inline-flex",alignItems:"center",gap:5,padding:"3px 10px",borderRadius:20,background:"rgba(66,133,244,0.12)",border:"1px solid rgba(66,133,244,0.3)",color:"#93C5FD",fontSize:10,fontWeight:600,marginTop:6}}>⚡ Powered by Google Gemini 2.0 Flash</span>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",justifyContent:"center",marginTop:10}}>
          {AGENTS.map(a=><span key={a.id} style={{padding:"4px 10px",borderRadius:20,fontSize:10,fontWeight:600,background:`${a.color}10`,border:`1px solid ${a.color}25`,color:a.color}}>{a.icon} {a.name}</span>)}
        </div>
      </div>
      <div style={{maxWidth:660,margin:"0 auto",width:"100%",padding:20,flex:1}}>
        <div style={{background:"rgba(74,222,128,0.03)",border:"1px solid rgba(74,222,128,0.12)",borderRadius:18,padding:22}}>
          {/* Gemini Key */}
          {MODE==="direct"&&<div style={{marginBottom:14,border:"1px solid rgba(66,133,244,0.2)",borderRadius:12,overflow:"hidden"}}>
            <button onClick={()=>setKeyOpen(p=>!p)} style={{width:"100%",padding:"9px 13px",background:"rgba(66,133,244,0.05)",border:"none",color:"rgba(147,197,253,0.7)",fontSize:11,fontWeight:600,textAlign:"left",display:"flex",alignItems:"center",gap:7,cursor:"pointer"}}>
              <span>🔑</span><span>{keyOpen?"Hide Gemini API Key":"Enter Gemini API Key (required)"}</span><span style={{marginLeft:"auto",opacity:0.5}}>{keyOpen?"▲":"▼"}</span>
            </button>
            {keyOpen&&<div style={{padding:"12px 13px",borderTop:"1px solid rgba(66,133,244,0.12)"}}>
              <label style={LBL}>Google Gemini API Key</label>
              <input style={INP({fontFamily:"monospace",fontSize:12})} type="password" placeholder="AIzaSy..." value={gemKey} onChange={e=>setGemKey(e.target.value)}/>
              <div style={{fontSize:10,color:"rgba(232,245,233,0.35)",marginTop:6,lineHeight:1.6}}>
                Free key at <a href="https://aistudio.google.com/app/apikey" target="_blank" style={{color:"#93C5FD"}}>aistudio.google.com</a> · Never stored, only sent to Google
              </div>
            </div>}
          </div>}
          <div className="row2" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:12}}>
            <div><label style={LBL}>Farmer Name / பெயர்</label><input style={INP()} value={name} onChange={e=>setName(e.target.value)} placeholder="உங்கள் பெயர்"/></div>
            <div><label style={LBL}>District / மாவட்டம்</label><select style={INP({background:"#081210"})} value={dist} onChange={e=>setDist(e.target.value)}><option value="">தேர்ந்தெடுக்கவும்</option>{DISTRICTS.map(d=><option key={d} value={d}>{d}</option>)}</select></div>
          </div>
          <div style={{marginBottom:12}}><label style={LBL}>Crop / பயிர் வகை</label><select style={INP({background:"#081210"})} value={crop} onChange={e=>setCrop(e.target.value)}><option value="">பயிர் தேர்ந்தெடுக்கவும்</option>{CROPS.map(c=><option key={c.en} value={c.en}>{c.ta} — {c.en}</option>)}</select></div>
          <div style={{marginBottom:14}}><label style={LBL}>Problem / பிரச்சனை விவரம்</label><textarea style={INP({resize:"vertical",minHeight:80,lineHeight:"1.6"})} value={q} onChange={e=>setQ(e.target.value)} placeholder="பயிரில் உள்ள பிரச்சனை, நோய், வறட்சி, சந்தை கேள்வி..."/></div>
          {err&&<div style={{color:"#FCA5A5",fontSize:11,textAlign:"center",marginBottom:10}}>{err}</div>}
          <button onClick={go} disabled={loading} style={{width:"100%",padding:12,borderRadius:11,border:"none",background:"linear-gradient(135deg,#166534,#14532D)",color:"#fff",fontSize:14,fontWeight:700,cursor:loading?"not-allowed":"pointer",opacity:loading?0.5:1}}>
            {loading?"⏳ Gemini Agents Working...":"🌾 Get Advisory / ஆலோசனை பெறு"}
          </button>
          <div style={{marginTop:7,fontSize:10,color:"rgba(232,245,233,0.22)",textAlign:"center"}}>5 Gemini agents analyse your farm in parallel</div>
        </div>
      </div>
    </div>
  );

  if(step==="running"){
    const done=Object.values(agSt).filter(s=>s==="done").length;
    return(
      <div style={BG}>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}@keyframes shimmer{0%{left:-120%}100%{left:200%}}`}</style>
        <div style={HDR}>
          <div style={{fontSize:32,fontWeight:900,letterSpacing:-1.5,lineHeight:1}}><span style={{color:"#4ADE80"}}>Vivas</span><span style={{color:"#FCD34D"}}>AI</span></div>
          <div style={{fontSize:13,color:"rgba(74,222,128,0.6)",marginTop:6}}>Gemini Agents Working / முகவர்கள் செயல்படுகிறார்கள்</div>
          <div style={{maxWidth:260,margin:"10px auto 0"}}>
            <div style={{height:2,background:"rgba(255,255,255,0.05)",borderRadius:1,overflow:"hidden"}}><div style={{height:"100%",background:"linear-gradient(90deg,#4ADE80,#D8B4FE)",width:`${(done/5)*100}%`,transition:"width 0.5s ease"}}/></div>
            <div style={{fontSize:9,color:"rgba(232,245,233,0.28)",textAlign:"center",marginTop:3}}>{done}/5 agents complete</div>
          </div>
        </div>
        <div style={{maxWidth:660,margin:"0 auto",width:"100%",padding:18,flex:1}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
            {AGENTS.filter(a=>a.id!=="synthesis").map(a=><AgentCard key={a.id} agent={a} status={agSt[a.id]}/>)}
          </div>
          <AgentCard agent={AGENTS.find(a=>a.id==="synthesis")} status={agSt.synthesis}/>
          <div style={{marginTop:10,padding:"8px 14px",background:"rgba(255,255,255,0.015)",border:"1px solid rgba(255,255,255,0.04)",borderRadius:9,fontSize:10,color:"rgba(232,245,233,0.28)",textAlign:"center"}}>{name} · {dist} · {crop} · {MONTH}</div>
        </div>
      </div>
    );
  }

  const curAgent=AGENTS.find(a=>a.id===tab);
  return(
    <div style={BG}>
      <style>{`::-webkit-scrollbar{width:4px}::-webkit-scrollbar-thumb{background:rgba(74,222,128,0.2);border-radius:2px}`}</style>
      <div style={HDR}>
        <div style={{fontSize:30,fontWeight:900,letterSpacing:-1.5,lineHeight:1}}><span style={{color:"#4ADE80"}}>Vivas</span><span style={{color:"#FCD34D"}}>AI</span></div>
        <div style={{fontSize:11,color:"rgba(232,245,233,0.32)",marginTop:4}}>{name} · {dist} · {crop} · {MONTH}</div>
        <button onClick={()=>{setStep("home");setAgSt({});setResults({});}} style={{marginTop:8,padding:"4px 12px",border:"1px solid rgba(74,222,128,0.2)",borderRadius:20,background:"transparent",color:"#4ADE80",fontSize:11,cursor:"pointer"}}>← New Query</button>
      </div>
      <div style={{display:"flex",overflowX:"auto",background:"rgba(0,0,0,0.15)",borderBottom:"1px solid rgba(74,222,128,0.07)",flexShrink:0}}>
        {AGENTS.map(a=><button key={a.id} onClick={()=>setTab(a.id)} style={{padding:"11px 14px",fontSize:11,fontWeight:600,border:"none",borderBottom:tab===a.id?`2px solid ${a.color}`:"2px solid transparent",background:tab===a.id?`${a.color}0D`:"transparent",color:tab===a.id?a.color:"rgba(232,245,233,0.38)",whiteSpace:"nowrap",transition:"all 0.2s",cursor:"pointer"}}>{a.icon} {a.name} {agSt[a.id]==="done"&&<span style={{color:a.color,marginLeft:4,fontSize:9}}>✓</span>}</button>)}
      </div>
      <div style={{flex:1,overflowY:"auto",maxWidth:660,margin:"0 auto",width:"100%"}}>
        {curAgent&&<ResultPanel agent={curAgent} data={results[curAgent.id]}/>}
      </div>
    </div>
  );
}
