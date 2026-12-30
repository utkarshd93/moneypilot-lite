/* MoneyPilot Khata - generic credit/debit/balance/kamai-kharcha */
const KHATA_OPENING_KEY = "mp_opening_balance";

/* Niyam: Opening = chuni hui date ki subah ka balance.
   Us date se aage ki entry judegi-ghategi. */
function khataOpening(){
  try{
    const o = JSON.parse(localStorage.getItem(KHATA_OPENING_KEY) || "{}");
    return { date:o.date||"2000-01-01",
             【entity-icici¦canonical_name=ICICI】:Number(o.【entity-icici¦canonical_name=ICICI】)||0, 【entity-idfc¦canonical_name=IDFC】:Number(o.【entity-idfc¦canonical_name=IDFC】)||0 };
  }catch(e){ return { date:"2000-01-01", 【entity-icici¦canonical_name=ICICI】:0, 【entity-idfc¦canonical_name=IDFC】:0 }; }
}
function khataSetOpening(【entity-icici¦canonical_name=ICICI】, 【entity-idfc¦canonical_name=IDFC】, date){
  localStorage.setItem(KHATA_OPENING_KEY, JSON.stringify({
    【entity-icici¦canonical_name=ICICI】:Number(【entity-icici¦canonical_name=ICICI】)||0, 【entity-idfc¦canonical_name=IDFC】:Number(【entity-idfc¦canonical_name=IDFC】)||0,
    date:date || new Date().toISOString().substring(0,10)
  }));
}
function khataAccountOf(t){
  const s = (String(t.note||"")+" "+String(t.smsKey||"")).toUpperCase();
  if(s.includes("【entity-IDFC¦canonical_name=IDFC】")) return "【entity-IDFC¦canonical_name=IDFC】";
  if(s.includes("【entity-ICICI¦canonical_name=ICICI】")) return "【entity-ICICI¦canonical_name=ICICI】";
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
  let balance = khataOpening().【entity-icici¦canonical_name=ICICI】 + khataOpening().【entity-idfc¦canonical_name=IDFC】;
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
function khataManualMatch(bankMeKitnaHai){
  const k = khataSummary();
  const farak = Math.round((k.hisaabBalance-Number(bankMeKitnaHai))*100)/100;
  return {hisaabBalance:k.hisaabBalance, bankBalance:Number(bankMeKitnaHai),
          farak:farak, match:farak===0};
}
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
  const open=b.style.display!=="block";
  b.style.display=open?"block":"none";
  a.textContent=open?"▲":"▼";
  if(open) renderKhata(khataCurrentPeriod);
}
function khataPeriodRange(period){
  const now=new Date(), y=now.getFullYear(), m=now.getMonth();
  const fmt=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+
    "-"+String(d.getDate()).padStart(2,"0");
  if(period==="pichla") return {from:fmt(new Date(y,m-1,1)),to:fmt(new Date(y,m,0))};
  if(period==="saal") return {from:y+"-01-01",to:y+"-12-31"};
  return {from:fmt(new Date(y,m,1)),to:fmt(new Date(y,m+1,0))};
}
function khataSortedRows(){
  const o=khataOpening();
  const sorted=transactions.slice()
    .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);

  /* Opening date se pehle kitna aaya-gaya, taaki purani
     entry ka balance bhi sahi dikhe */
  const pehle={ICICI:0, IDFC:0, OTHER:0};
  sorted.forEach(t=>{
    if(t.date<o.date){
      const acc=khataAccountOf(t);
      pehle[acc]+= t.type==="income" ? Number(t.amount)
                                      : -Number(t.amount);
    }
  });

  const bal={ ICICI:o.icici-pehle.ICICI,
              IDFC:o.idfc-pehle.IDFC,
              OTHER:-pehle.OTHER };
  const rows=sorted.map(t=>{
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

  /* Income/Expense period ki saari entry se, Opening se alag */
  const periodTxns=transactions
    .filter(t=>t.date>=range.from&&t.date<=range.to);
  let income=0,expense=0;
  periodTxns.forEach(t=>{ if(t.type==="income")income+=Number(t.amount);
                          else expense+=Number(t.amount); });

  const balById={};
  sorted.rows.forEach(r=>{ balById[r.t.id]=r.balance; });
  const rows=periodTxns.slice()
    .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0)
    .map(t=>({ t:t, credit:t.type==="income",
               account:khataAccountOf(t),
               balance:balById[t.id] }));

  const saved=income-expense;
  const savedPercent=income?Math.round(saved/income*100):0;
  const totalBal=sorted.balances.ICICI+sorted.balances.IDFC;
  document.getElementById("khataHeadBalance").textContent=khataMoney(totalBal);

  const o=khataOpening();
  const cell="background:rgba(255,255,255,.08);border-radius:16px;padding:14px;";
  box.innerHTML=
    "<div style='display:grid;grid-template-columns:1fr 1fr;gap:10px;'>"+
      "<div style='"+cell+"'><small>💰 Income</small><br>"+
        "<b style='color:#4ade80;font-size:20px;'>"+khataMoney(income)+"</b></div>"+
      "<div style='"+cell+"'><small>💸 Expense</small><br>"+
        "<b style='color:#f87171;font-size:20px;'>"+khataMoney(expense)+"</b></div>"+
      "<div style='"+cell+"'><small>Saved</small><br>"+
        "<b style='font-size:20px;'>"+khataMoney(saved)+"</b>"+
        " <small>("+savedPercent+"%)</small></div>"+
      "<div style='"+cell+"'><small>Total Balance</small><br>"+
        "<b style='font-size:20px;'>"+khataMoney(totalBal)+"</b></div>"+
      "<div style='"+cell+"'><small>🏦 ICICI Balance</small><br>"+
        "<b style='font-size:18px;'>"+khataMoney(sorted.balances.ICICI)+"</b></div>"+
      "<div style='"+cell+"'><small>🏦 IDFC Balance</small><br>"+
        "<b style='font-size:18px;'>"+khataMoney(sorted.balances.IDFC)+"</b></div>"+
    "</div>"+
    "<div style='margin-top:10px;font-size:13px;opacity:.75;'>"+
      "Opening "+o.date+" se: ICICI "+khataMoney(o.icici)+
      " | IDFC "+khataMoney(o.idfc)+"</div>"+
    "<button onclick='khataSetOpeningFromCurrent()' "+
    "style='width:100%;margin-top:10px;padding:12px;border:none;"+
    "border-radius:14px;background:#6d5cff;color:#fff;font-weight:600;'>"+
    "Set Closing as Opening (from tomorrow)</button>";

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
      "<small style='opacity:.65;'>Bal "+khataMoney(r.balance)+
      "</small></span></div>";
  }).join("")||"<p>No Transactions</p>";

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
/* Mahine ke aakhir me dabao: jo balance dikh raha hai wahi
   kal se Opening ban jayega */
function khataSetOpeningFromCurrent(){
  const bal=khataSortedRows().balances;
  const kal=new Date(); kal.setDate(kal.getDate()+1);
  const fmt=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+
    "-"+String(d.getDate()).padStart(2,"0");
  khataSetOpening(bal.ICICI, bal.IDFC, fmt(kal));
  renderKhata(khataCurrentPeriod);
  if(typeof showToast==="function")
    showToast("Opening set from "+fmt(kal)+
              ": ICICI "+khataMoney(bal.ICICI)+
              " | IDFC "+khataMoney(bal.IDFC));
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
      : "<div><b style='color:#f87171;'>⚠ "+name+" difference "+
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
