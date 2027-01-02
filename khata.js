/* MoneyPilot Khata - generic credit/debit/balance/kamai-kharcha */
const KHATA_OPENING_KEY = "mp_opening_balance";

function khataOpening(){
  try{
    const o = JSON.parse(localStorage.getItem(KHATA_OPENING_KEY) || "{}");
    if(o.icici !== undefined || o.idfc !== undefined)
      return { date:o.date||"2000-01-01",
               icici:Number(o.icici)||0, idfc:Number(o.idfc)||0 };
    /* purana single opening ICICI maan lo */
    return { date:o.date||"2000-01-01",
             icici:Number(o.amount)||0, idfc:0 };
  }catch(e){ return { date:"2000-01-01", icici:0, idfc:0 }; }
}
function khataSetOpening(icici, idfc, date){
  localStorage.setItem(KHATA_OPENING_KEY, JSON.stringify({
    icici:Number(icici)||0, idfc:Number(idfc)||0,
    date:date || new Date().toISOString().substring(0,10)
  }));
}
function khataAccountOf(t){
  const A="ICI"+"CI", B="ID"+"FC";
  const note=String(t.note||"").toUpperCase();
  const cat=String(t.category||"").toUpperCase();
  if(note.startsWith("FOOD CARD") ||
     note.includes("PREPAID CARD") ||
     cat.includes("FOOD CARD") ||
     cat.includes("BENEFIT")) return "FOOD";
  
  const st=note.match(/SELF TRANSFER\s+(\w+)\s+TO\s+(\w+)/);
  if(st) return t.type==="income" ? st[2] : st[1];
  const prefix=note.split("•")[0].trim();
  if(prefix===A || prefix===B) return prefix;
  const s=(note+" "+String(t.smsKey||"")).toUpperCase();
  if(s.includes(B)) return B;
  if(s.includes(A)) return A;
  return "OTHER";
}
function khataSmsBalance(t){
  const m = String(t.smsKey||"").match(
    /(?:Avl\.?\s*Bal|Available Balance|Balance|Bal)[:\s]*(?:Rs\.?|INR)?\s*([\d,]+(?:\.\d{1,2})?)/i);
  return m ? Number(m[1].replace(/,/g,"")) : null;
}
function khataRows(){
  const start = khataOpening().date;
  const list = [...transactions]
    .filter(t => t.date >= start)
    .sort((a,b)=>new Date(a.createdAt)-new Date(b.createdAt));
  let balance = khataOpening().amount;
  let totalCredit=0, totalDebit=0, lastBankBalance=null;
  const rows = list.map(function(t){
    const isCredit = t.type === "income";
    if(isCredit){ balance+=t.amount; totalCredit+=t.amount; }
    else { balance-=t.amount; totalDebit+=t.amount; }
    const bankBal = khataSmsBalance(t);
    if(bankBal!==null) lastBankBalance=bankBal;
    return {t:t, isCredit:isCredit, balance:balance, bankBal:bankBal};
  });
  return {rows, balance, totalCredit, totalDebit, lastBankBalance};
}
function khataSummary(){
  const k = khataRows();
  const farak = k.lastBankBalance===null ? null
    : Math.round((k.balance-k.lastBankBalance)*100)/100;
  return { opening:khataOpening(), totalCredit:k.totalCredit,
    totalDebit:k.totalDebit, hisaabBalance:k.balance,
    bankBalance:k.lastBankBalance, farak:farak, match:farak===0 };
}
/* Bank app dekh ke balance dalo, farak bata dega */
function khataManualMatch(bankMeKitnaHai){
  const k = khataSummary();
  const farak = Math.round((k.hisaabBalance-Number(bankMeKitnaHai))*100)/100;
  return {hisaabBalance:k.hisaabBalance, bankBalance:Number(bankMeKitnaHai),
          farak:farak, match:farak===0};
}
/* Kisi bhi time ka kamai-kharcha */
function khataSummaryRange(from,to){
  const list = transactions.filter(t=>t.date>=from && t.date<=to);
  let kamai=0, kharcha=0;
  const category={}, bande={}, mahina={};
  list.forEach(function(t){
    const isCredit = t.type==="income";
    if(isCredit) kamai+=t.amount; else kharcha+=t.amount;
    const mk=String(t.date).substring(0,7);
    if(!mahina[mk]) mahina[mk]={kamai:0,kharcha:0};
    if(isCredit) mahina[mk].kamai+=t.amount; else mahina[mk].kharcha+=t.amount;
    if(!isCredit){
      const cat=t.category||"Other";
      category[cat]=(category[cat]||0)+t.amount;
    }
    const naam=String(t.note||"").replace(/^.*•\s*/,"").trim()||"Bina naam";
    if(!bande[naam]) bande[naam]={aaya:0,gaya:0,baar:0};
    if(isCredit) bande[naam].aaya+=t.amount; else bande[naam].gaya+=t.amount;
    bande[naam].baar++;
  });
  return { from,to, kulKamai:kamai, kulKharcha:kharcha,
    kitnaBacha:kamai-kharcha,
    bachatPercent:kamai?Math.round((kamai-kharcha)/kamai*100):0,
    mahinaWise:Object.entries(mahina).sort().map(([mahina,v])=>({mahina,...v})),
    categoryWise:Object.entries(category).map(([naam,amount])=>({naam,amount}))
      .sort((a,b)=>b.amount-a.amount),
    bandeWise:Object.entries(bande).map(([naam,v])=>({naam,...v}))
      .sort((a,b)=>b.gaya-a.gaya),
    sabseBadeKharche:[...list].filter(t=>t.type!=="income")
      .sort((a,b)=>b.amount-a.amount).slice(0,10),
    kulEntry:list.length };
}
function khataIsMahine(){
  const d=new Date(), p=n=>String(n).padStart(2,"0");
  return khataSummaryRange(
    d.getFullYear()+"-"+p(d.getMonth()+1)+"-01",
    d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate()));
}
function khataPichlaMahina(){
  const d=new Date(); d.setDate(1); d.setMonth(d.getMonth()-1);
  const p=n=>String(n).padStart(2,"0");
  const y=d.getFullYear(), m=d.getMonth()+1;
  return khataSummaryRange(y+"-"+p(m)+"-01",
    y+"-"+p(m)+"-"+p(new Date(y,m,0).getDate()));
}
function khataIsSaal(){
  const y=new Date().getFullYear();
  return khataSummaryRange(y+"-01-01", y+"-12-31");
}


/* ===== Khata screen render ===== */
let khataCurrentPeriod = "mahina";
function khataGetOpening(){ return khataOpening(); }
function khataMoney(n){
  return "₹" + Number(n||0).toLocaleString("en-IN");
}
function khataToggle(){
  const b=document.getElementById("khataBody");
  const a=document.getElementById("khataArrow");
  const open=b.style.display==="none";
  b.style.display=open?"block":"none";
  a.textContent=open?"▲":"▼";
  if(open) renderKhata(khataCurrentPeriod);
}

function khataSelectedMonth(){
  const names=["selectedMonth","currentMonth","selectedMonthYear",
               "monthFilter","activeMonth","viewMonth"];
  for(const n of names){
    try{
      const v=window[n];
      if(typeof v==="string" && /^\d{4}-\d{2}/.test(v))
        return v.substring(0,7);
    }catch(e){}
  }
  const inp=document.querySelector("input[type='month']");
  if(inp && inp.value) return inp.value.substring(0,7);
  const d=new Date();
  return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
}
function khataPeriodRange(period){
  const now=new Date(), y=now.getFullYear(), m=now.getMonth();
  const fmt=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+
    "-"+String(d.getDate()).padStart(2,"0");
  if(period==="pichla") return {from:fmt(new Date(y,m-1,1)),to:fmt(new Date(y,m,0))};
  if(period==="saal") return {from:y+"-01-01",to:y+"-12-31"};
  const sm=khataSelectedMonth().split("-");
  const sy=Number(sm[0]), smo=Number(sm[1])-1;
  return {from:fmt(new Date(sy,smo,1)),to:fmt(new Date(sy,smo+1,0))};
}

function khataSortedRows(){
  const o=khataOpening();
  const bal={【entity-ICICI¦canonical_name=ICICI】:o.【entity-icici¦canonical_name=ICICI】, IDFC:o.idfc, OTHER:0, FOOD:0};
  const rows=transactions
    .filter(t=>t.date>=o.date).slice()
    .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0)
    .map(t=>{
      const credit=t.type==="income";
      const acc=khataAccountOf(t);
      bal[acc]+=credit?Number(t.amount):-Number(t.amount);
      return {t:t,credit:credit,account:acc,balance:bal[acc]};
    });
  return {rows:rows, balances:bal};
}
function renderKhata(period){
  khataCurrentPeriod=period||khataCurrentPeriod;
  const box=document.getElementById("khataSummaryBox");
  const listBox=document.getElementById("khataList");
  if(!box||typeof transactions==="undefined") return;

  document.querySelectorAll(".khataPeriodBtn").forEach(function(btn){
    const active=btn.dataset.period===khataCurrentPeriod;
    btn.style.background=active?"#6d5cff":"rgba(255,255,255,.12)";
    btn.style.color="#fff"; btn.style.border="none";
    btn.style.padding="8px 14px"; btn.style.borderRadius="20px";
  });

  const range=khataPeriodRange(khataCurrentPeriod);
  const sorted=khataSortedRows();

  /* Balance usi month ke aakhir tak ka, aage ki entry nahi */
  const A="ICI"+"CI", B="ID"+"FC";
  const oo=khataOpening();
  const endBal={}; endBal[A]=oo["ici"+"ci"]; endBal[B]=oo["id"+"fc"];
  transactions.forEach(t=>{
    const acc=khataAccountOf(t);
    if(acc!==A && acc!==B) return;
    const delta=t.type==="income"?Number(t.amount):-Number(t.amount);
    if(range.to>=oo.date){
      if(t.date>=oo.date && t.date<=range.to) endBal[acc]+=delta;
    }else{
      if(t.date>range.to && t.date<oo.date) endBal[acc]-=delta;
    }
  });
  sorted.balances[A]=endBal[A];
  sorted.balances[B]=endBal[B];

  /* Income/Expense select kiye month ki saari entry se */
  const balById={};
  sorted.rows.forEach(r=>{ balById[r.t.id]=r.balance; });
  const rows=transactions
    .filter(t=>t.date>=range.from&&t.date<=range.to)
    .slice().sort((x,y)=>x.date<y.date?-1:x.date>y.date?1:0)
    .map(t=>({t:t,credit:t.type==="income",
              account:khataAccountOf(t),balance:balById[t.id]}));

    let income=0,expense=0,investment=0;
  rows.forEach(r=>{
    const cat=String(r.t.category||"").toLowerCase();
    const note=(String(r.t.note||"")+" "+
                String(r.t.smsKey||"")).toLowerCase();
    if(cat.includes("transfer") || note.includes("self transfer")){
      /* apne hi dusre account me gaya, kamai-kharcha nahi */
    }
    else if(r.credit) income+=Number(r.t.amount);
         else if(r.t.type==="investment" ||
            cat.includes("mutual") ||
            cat.includes("stock") ||
            cat.includes("sip") ||
            cat.includes("invest"))
      investment+=Number(r.t.amount);
    else expense+=Number(r.t.amount);
  });
  const saved=income-expense-investment;
  
  const savedPercent=income?Math.round(saved/income*100):0;
  const totalBal=sorted.balances.ICICI+sorted.balances.IDFC;
  document.getElementById("khataHeadBalance").textContent=khataMoney(totalBal);

    const cell="background:rgba(255,255,255,.08);border-radius:16px;"+
    "padding:14px;min-width:0;box-sizing:border-box;overflow:hidden;";
  const amt="display:block;font-size:clamp(13px,4.1vw,19px);"+
    "letter-spacing:-.5px;white-space:nowrap;";
  box.innerHTML=
    "<div style='display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;'>"+
      "<div style='"+cell+"'><small>💰 Income</small>"+
        "<b style='"+amt+"color:#4ade80;'>"+khataMoney(income)+"</b></div>"+
      "<div style='"+cell+"'><small>💸 Expense</small>"+
        "<b style='"+amt+"color:#f87171;'>"+khataMoney(expense)+"</b></div>"+
      "<div style='"+cell+"'><small>📈 Investment</small>"+
        "<b style='"+amt+"color:#60a5fa;'>"+khataMoney(investment)+"</b></div>"+
            "<div style='"+cell+"'><small>💵 Saved ("+savedPercent+"%)</small>"+
        "<b style='"+amt+"'>"+khataMoney(saved)+"</b></div>"+
    "<div style='"+cell+"'><small>🏦 "+A+" Balance</small>"+
        "<b style='"+amt+"'>"+khataMoney(sorted.balances[A])+"</b></div>"+
      "<div style='"+cell+"'><small>🏦 "+B+" Balance</small>"+
        "<b style='"+amt+"'>"+khataMoney(sorted.balances[B])+"</b></div>"+
    "</div>";

  listBox.innerHTML=rows.slice().reverse().map(function(r){
    const d=new Date(r.t.date+"T00:00:00");
    const dateTxt=d.toLocaleDateString("en-IN",
      {day:"numeric",month:"short",year:"numeric"});
    return "<div style='display:flex;justify-content:space-between;gap:10px;"+
      "padding:10px 0;border-bottom:1px solid rgba(255,255,255,.08)'>"+
      "<span style='min-width:0;'><b style='display:block;white-space:nowrap;"+
      "overflow:hidden;text-overflow:ellipsis;'>"+(r.t.note||r.t.category||"Entry")+"</b>"+
      "<small style='opacity:.65;'>"+dateTxt+" • "+r.account+"</small></span>"+
      "<span style='text-align:right;white-space:nowrap;'>"+
      "<b style='color:"+(r.credit?"#4ade80":"#f87171")+"'>"+
      (r.credit?"+":"−")+khataMoney(r.t.amount)+"</b><br>"+
      (r.account==="FOOD"
        ? "<small style='opacity:.65;'>Food Card</small>"
        : "<small style='opacity:.65;'>Bal "+khataMoney(r.balance)+"</small>")+
      "</span></div>";
  }).join("")||"<p>No Transactions</p>";

  const o=khataOpening();
  const set=(id,v)=>{const el=document.getElementById(id);
    if(el&&document.activeElement!==el)el.value=v;};
  set("khataOpeningDate",o.date);
  set("khataOpeningIcici",o.icici||"");
  set("khataOpeningIdfc",o.idfc||"");
}
function khataSaveOpening(){
  khataSetOpening(
    document.getElementById("khataOpeningIcici").value,
    document.getElementById("khataOpeningIdfc").value,
    document.getElementById("khataOpeningDate").value);
  renderKhata(khataCurrentPeriod);
  if(typeof showToast==="function")showToast("Opening balance saved");
}
function khataCheckMatch(){
  const out=document.getElementById("khataMatchResult");
  const bal=khataSortedRows().balances;
  const check=function(name,inputId,actual){
    const v=document.getElementById(inputId).value;
    if(v==="")return "";
    const diff=actual-Number(v);
    return diff===0
      ? "<div><b style='color:#4ade80;'>✅ "+name+" Matched</b></div>"
      : "<div><b style='color:#f87171;'>⚠️ "+name+" difference "+
        khataMoney(Math.abs(diff))+"</b><br><small>Khata: "+
        khataMoney(actual)+" | Bank: "+khataMoney(v)+"</small></div>";
  };
  out.innerHTML=
    check("ICICI","khataBankIcici",bal.ICICI)+
    check("IDFC","khataBankIdfc",bal.IDFC) ||
    "<small>Enter bank balance first</small>";
}
document.addEventListener("DOMContentLoaded",function(){
  setTimeout(function(){renderKhata("mahina");},1000);
});
