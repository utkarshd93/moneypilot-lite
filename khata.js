/* MoneyPilot Khata - generic credit/debit/balance/kamai-kharcha */
const KHATA_OPENING_KEY = "mp_opening_balance";

function khataOpening(){
  try{
    const o = JSON.parse(localStorage.getItem(KHATA_OPENING_KEY) || "{}");
    return { amount:Number(o.amount)||0, date:o.date || "2000-01-01" };
  }catch(e){ return { amount:0, date:"2000-01-01" }; }
}
/* Kabhi bhi update karo: khataSetOpening(50000,"2026-01-01") */
function khataSetOpening(amount,date){
  localStorage.setItem(KHATA_OPENING_KEY, JSON.stringify({
    amount:Number(amount)||0,
    date:date || new Date().toISOString().substring(0,10)
  }));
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
  const b = document.getElementById("khataBody");
  const a = document.getElementById("khataArrow");
  const open = b.style.display === "none";
  b.style.display = open ? "block" : "none";
  a.textContent = open ? "▲" : "▼";
  if(open) renderKhata(khataCurrentPeriod);
}
function khataPeriodRange(period){
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const fmt = d => d.getFullYear()+"-"+
    String(d.getMonth()+1).padStart(2,"0")+"-"+
    String(d.getDate()).padStart(2,"0");
  if(period === "pichla")
    return { from: fmt(new Date(y,m-1,1)), to: fmt(new Date(y,m,0)) };
  if(period === "saal")
    return { from: y+"-01-01", to: y+"-12-31" };
  return { from: fmt(new Date(y,m,1)), to: fmt(new Date(y,m+1,0)) };
}
function khataSortedRows(){
  const o = khataGetOpening();
  let bal = Number(o.amount||0);
  return transactions
    .filter(t => t.date >= o.date)
    .slice()
    .sort((a,b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0)
    .map(t => {
      const credit = t.type === "income";
      bal += credit ? Number(t.amount) : -Number(t.amount);
      return { t:t, credit:credit, balance:bal };
    });
}
function renderKhata(period){
  khataCurrentPeriod = period || khataCurrentPeriod;
  const box = document.getElementById("khataSummaryBox");
  const listBox = document.getElementById("khataList");
  if(!box || typeof transactions === "undefined") return;

  document.querySelectorAll(".khataPeriodBtn").forEach(function(btn){
    const active = btn.dataset.period === khataCurrentPeriod;
    btn.style.background = active ? "#6d5cff" : "rgba(255,255,255,.12)";
    btn.style.color = "#fff";
    btn.style.border = "none";
    btn.style.padding = "8px 14px";
    btn.style.borderRadius = "20px";
  });

  const range = khataPeriodRange(khataCurrentPeriod);
  const rowsAll = khataSortedRows();
  const rows = rowsAll.filter(r =>
    r.t.date >= range.from && r.t.date <= range.to);

  let income = 0, expense = 0;
  rows.forEach(r => {
    if(r.credit) income += Number(r.t.amount);
    else expense += Number(r.t.amount);
  });
  const saved = income - expense;
  const savedPercent = income ? Math.round(saved/income*100) : 0;
  const balance = rowsAll.length ? rowsAll[rowsAll.length-1].balance
                                 : Number(khataGetOpening().amount||0);
  document.getElementById("khataHeadBalance").textContent = khataMoney(balance);

  const cell = "background:rgba(255,255,255,.08);border-radius:16px;padding:14px;";
  box.innerHTML =
    "<div style='display:grid;grid-template-columns:1fr 1fr;gap:10px;'>"+
      "<div style='"+cell+"'><small>💰 Income</small><br>"+
        "<b style='color:#4ade80;font-size:20px;'>"+khataMoney(income)+"</b></div>"+
      "<div style='"+cell+"'><small>💸 Expense</small><br>"+
        "<b style='color:#f87171;font-size:20px;'>"+khataMoney(expense)+"</b></div>"+
      "<div style='"+cell+"'><small>Saved</small><br>"+
        "<b style='font-size:20px;'>"+khataMoney(saved)+"</b>"+
        " <small>("+savedPercent+"%)</small></div>"+
      "<div style='"+cell+"'><small>Balance</small><br>"+
        "<b style='font-size:20px;'>"+khataMoney(balance)+"</b></div>"+
    "</div>";

  listBox.innerHTML = rows.slice().reverse().map(function(r){
    const d = new Date(r.t.date+"T00:00:00");
    const dateTxt = d.toLocaleDateString("en-IN",
      {day:"numeric",month:"short",year:"numeric"});
    return "<div style='display:flex;justify-content:space-between;gap:10px;"+
      "padding:10px 0;border-bottom:1px solid rgba(255,255,255,.08)'>"+
      "<span style='min-width:0;'><b style='display:block;white-space:nowrap;"+
      "overflow:hidden;text-overflow:ellipsis;'>"+(r.t.note||r.t.category||"Entry")+"</b>"+
      "<small style='opacity:.65;'>"+dateTxt+"</small></span>"+
      "<span style='text-align:right;white-space:nowrap;'>"+
      "<b style='color:"+(r.credit?"#4ade80":"#f87171")+"'>"+
      (r.credit?"+":"−")+khataMoney(r.t.amount)+"</b><br>"+
      "<small style='opacity:.65;'>Bal "+khataMoney(r.balance)+"</small></span></div>";
  }).join("") || "<p>No Transactions</p>";

  const o = khataGetOpening();
  const amt = document.getElementById("khataOpeningAmount");
  const dt = document.getElementById("khataOpeningDate");
  if(amt && document.activeElement!==amt) amt.value = o.amount || "";
  if(dt && document.activeElement!==dt) dt.value = o.date;
}
function khataSaveOpening(){
  khataSetOpening(
    document.getElementById("khataOpeningAmount").value,
    document.getElementById("khataOpeningDate").value);
  renderKhata(khataCurrentPeriod);
  if(typeof showToast==="function") showToast("Opening balance saved");
}
function khataCheckMatch(){
  const v = document.getElementById("khataBankBalance").value;
  const out = document.getElementById("khataMatchResult");
  if(v === ""){ out.innerHTML = "<small>Enter bank balance first</small>"; return; }
  const rowsAll = khataSortedRows();
  const balance = rowsAll.length ? rowsAll[rowsAll.length-1].balance
                                 : Number(khataGetOpening().amount||0);
  const diff = balance - Number(v);
  out.innerHTML = diff === 0
    ? "<b style='color:#4ade80;'>✅ Matched</b>"
    : "<b style='color:#f87171;'>⚠️ Difference of "+khataMoney(Math.abs(diff))+"</b>"+
      "<br><small>Khata: "+khataMoney(balance)+" | Bank: "+khataMoney(v)+"</small>";
}
document.addEventListener("DOMContentLoaded", function(){
  setTimeout(function(){ renderKhata("mahina"); }, 1000);
});
