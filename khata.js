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
function khataMoney(n){
  return "₹" + Number(n||0).toLocaleString("en-IN");
}
function renderKhata(period){
  const box = document.getElementById("khataSummaryBox");
  const listBox = document.getElementById("khataList");
  if(!box || typeof transactions === "undefined") return;

  const s = period==="pichla" ? khataPichlaMahina()
          : period==="saal" ? khataIsSaal()
          : khataIsMahine();
  const k = khataSummary();

  box.innerHTML =
    "<p>Kamai: <b style='color:green'>"+khataMoney(s.kulKamai)+"</b></p>"+
    "<p>Kharcha: <b style='color:red'>"+khataMoney(s.kulKharcha)+"</b></p>"+
    "<p>Kitna Bacha: <b>"+khataMoney(s.kitnaBacha)+
    " ("+s.bachatPercent+"%)</b></p>"+
    "<p>Hisaab Balance: <b>"+khataMoney(k.hisaabBalance)+"</b>"+
    " &nbsp;|&nbsp; Opening: "+khataMoney(k.opening.amount)+
    " ("+k.opening.date+" se)</p>";

  const rows = khataRows().rows.slice(-30).reverse();
  listBox.innerHTML = rows.map(function(r){
    return "<div style='display:flex;justify-content:space-between;"+
      "padding:8px 0;border-bottom:1px solid rgba(0,0,0,.06)'>"+
      "<span>"+r.t.date+"<br><small>"+(r.t.note||"")+"</small></span>"+
      "<span style='text-align:right;color:"+(r.isCredit?"green":"red")+"'>"+
      (r.isCredit?"+":"-")+khataMoney(r.t.amount)+
      "<br><small style='color:inherit'>Bal "+khataMoney(r.balance)+
      "</small></span></div>";
  }).join("") || "<p>Abhi koi entry nahi</p>";

  const amt = document.getElementById("khataOpeningAmount");
  const dt = document.getElementById("khataOpeningDate");
  if(amt) amt.value = k.opening.amount || "";
  if(dt) dt.value = k.opening.date;
}
function khataSaveOpening(){
  const amt = document.getElementById("khataOpeningAmount").value;
  const dt = document.getElementById("khataOpeningDate").value;
  khataSetOpening(amt, dt);
  renderKhata("mahina");
  if(typeof showToast==="function") showToast("Opening balance save ho gaya");
}
function khataCheckMatch(){
  const v = document.getElementById("khataBankBalance").value;
  const r = khataManualMatch(v);
  document.getElementById("khataMatchResult").innerHTML = r.match
    ? "<b style='color:green'>✅ Match ho raha hai</b>"
    : "<b style='color:red'>⚠️ "+khataMoney(Math.abs(r.farak))+
      " ka farak hai</b><br><small>Hisaab: "+khataMoney(r.hisaabBalance)+
      " | Bank: "+khataMoney(r.bankBalance)+"</small>";
}
document.addEventListener("DOMContentLoaded", function(){
  setTimeout(function(){ renderKhata("mahina"); }, 1000);
  setInterval(function(){ renderKhata("mahina"); }, 60000);
});
