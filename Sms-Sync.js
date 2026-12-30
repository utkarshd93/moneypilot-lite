/* MoneyPilot SMS Sync - Sheet se transaction lata hai */
const SMS_SYNC_URL = localStorage.getItem("mp_sync_url") || "";
const SMS_SYNC_SECRET = localStorage.getItem("mp_sync_secret") || "";

function saveSyncSettings(){
  const url = document.getElementById("syncUrlInput").value.trim();
  const secret = document.getElementById("syncSecretInput").value.trim();
  if(url) localStorage.setItem("mp_sync_url", url);
  else localStorage.removeItem("mp_sync_url");
  if(secret) localStorage.setItem("mp_sync_secret", secret);
  else localStorage.removeItem("mp_sync_secret");
  localStorage.removeItem(SMS_SYNC_KEY);
  if(typeof showToast==="function") showToast("Sync saved, app reopen karo");
}
document.addEventListener("DOMContentLoaded", function(){
  const u=document.getElementById("syncUrlInput");
  const s=document.getElementById("syncSecretInput");
  if(u) u.value = localStorage.getItem("mp_sync_url") || "";
  if(s) s.value = localStorage.getItem("mp_sync_secret") || "";
});

const SMS_SYNC_KEY = "mp_sms_synced_keys";

function smsParseAmount(msg){
  const m = String(msg).match(/(?:Rs\.?|INR)\s*([\d,]+(?:\.\d{1,2})?)/i);
  return m ? Number(m[1].replace(/,/g,"")) : 0;
}
function smsLocalDate(value){
  const d = new Date(value);
  if(isNaN(d)) return new Date().toISOString().substring(0,10);
  const p = n => String(n).padStart(2,"0");
  return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate());
}
function smsUtr(msg){
  const m = String(msg||"").match(/(?:UTR|RRN|Ref(?:erence)?(?:\s*No)?)[:\s]*(\d{12})/i);
  return m ? m[1] : "";
}
function smsCleanName(s){
  s=String(s||"").replace(/\s+/g," ").trim().replace(/[.;]+$/,"");
  if(s.includes("/")){
    const parts=s.split("/").map(x=>x.trim()).filter(x=>x && !/^\d+$/.test(x) && !/^(upi|imps|neft|rtgs|ach|nach)$/i.test(x));
    if(parts.length) s=parts[parts.length-1];
  }
  return s.slice(0,40).trim();
}
function smsNote(msg,bank,type){
  const m=String(msg);
    if(/self transfer/i.test(m)){
    const A="ICI"+"CI", B="ID"+"FC";
    const cur=String(bank||"").toUpperCase()===B ? B : A;
    const other=cur===A ? B : A;
    const isCredit=String(type).toLowerCase()==="credit";
    const from=isCredit ? other : cur;
    const to=isCredit ? cur : other;
    return "Self Transfer "+from+" to "+to;
  }
  let name="";
  let x=m.match(/;\s*(.+?)\s+(?:credited|debited)\b/i);
  if(x) name=x[1];
  if(!name){ x=m.match(/Info[:\-]?\s*(.+?)(?:\.|Avl Bal|Available Balance|$)/i); if(x) name=x[1]; }
  if(!name){ x=m.match(/\b(?:to|from)\s+(?:VPA\s+)?([A-Za-z0-9 .@_-]{3,50}?)(?:\s+on\b|\.|;|$)/i); if(x) name=x[1]; }
  name=smsCleanName(name)
    .replace(/\b(LIMITE|LIMITED|LTD|PVT|PRIVATE)\b/gi,"")
    .replace(/AMAZONIN/i,"【entity-Amazon¦canonical_name=Amazon】").replace(/【entity-ZOMATO¦canonical_name=Zomato】/i,"【entity-Zomato¦canonical_name=Zomato】")
    .replace(/【entity-SWIGGY¦canonical_name=Swiggy】/i,"【entity-Swiggy¦canonical_name=Swiggy】").replace(/\s+/g," ").trim();
  if(String(bank).toLowerCase()==="foodcard") return name || "Food card";
  const b=String(bank||"bank").toUpperCase();
  return name ? b+" • "+name : b+" • "+(String(type).toLowerCase()==="credit"?"Paisa aaya":"Paisa gaya");
}
function smsFixOldNotes(){
  let changed=false;
  transactions.forEach(function(t){
  const x=String(t.note||"").match(/^(ICICI|IDFC) SMS:/i);
    if(t.smsKey && /self transfer/i.test(String(t.smsKey)) &&
       !/^Self Transfer/i.test(String(t.note||""))){
      const bnk=String(t.note||"").split("•")[0].trim();
      t.note=smsNote(String(t.smsKey), bnk,
                     t.type==="income" ? "credit" : "debit");
      changed=true;
    }
    else if(x && t.smsKey){
      const msg=String(t.smsKey).split("|").slice(1).join("|");
      t.note=smsNote(msg,x[1],t.type==="income"?"credit":"debit");
      changed=true;
    }
  });
  if(changed){
    if(typeof saveStorage==="function") saveStorage();
    if(typeof refreshApp==="function") refreshApp();
    else if(typeof renderTransactions==="function") renderTransactions();
  }
}
/* Pehle se bane duplicate saaf karo: same UTR, ya same amount+time+note */
function smsRemoveDuplicates(){
  const seenSig = new Set();
  let removed = 0;
  for(let i = transactions.length - 1; i >= 0; i--){
    const t = transactions[i];
    if(!t.smsKey) continue;
        const digits = String(t.smsKey).match(/\d{12}/g) || [];
    const sig = digits.length
      ? "utr:"+digits[digits.length-1]+"|"+t.type+"|"+
        String(t.note||"").split("•")[0].trim().toLowerCase()
      : "amt:"+t.amount+"|"+t.createdAt+"|"+String(t.note||"").toLowerCase();
    if(seenSig.has(sig)){ transactions.splice(i,1); removed++; }
    else seenSig.add(sig);
  }
  if(removed > 0){
    if(typeof saveStorage==="function") saveStorage();
    if(typeof refreshApp==="function") refreshApp();
    else if(typeof renderTransactions==="function") renderTransactions();
    if(typeof showToast==="function") showToast(removed + " duplicate hataye");
  }
  return removed;
}
async function syncSmsTransactions(){
  try{
    if(typeof transactions === "undefined") return;
    if(!SMS_SYNC_URL) return;
    smsFixOldNotes();
    smsRemoveDuplicates();
    const res = await fetch(SMS_SYNC_URL + "?secret=" + encodeURIComponent(SMS_SYNC_SECRET));
    const rows = await res.json();
    if(!Array.isArray(rows)) return;
    let seen = [];
    try{ seen = JSON.parse(localStorage.getItem(SMS_SYNC_KEY) || "[]"); }catch(e){}
    let added = 0;
    rows.slice(1).forEach(function(row, i){
      const date = row[0], message = row[1], type = row[2], bank = row[3];
      if(!message) return;
      const utr = smsUtr(message);
      const key = utr ? "utr:"+utr+"|"+String(message)
                      : String(date) + "|" + String(message);
      if(seen.includes(key)) return;
      /* Asli check: ye UTR app me pehle se hai to skip, localStorage ho ya na ho */
      const isCreditRow = String(type).toLowerCase() === "credit";
      if(utr && transactions.some(t => t.smsKey &&
          smsUtr(t.smsKey) === utr &&
          (t.type === "income") === isCreditRow &&
          String(t.note||"").toUpperCase()
            .indexOf(String(bank||"").toUpperCase()) === 0)){
        seen.push(key); return;
      }
      if(transactions.some(t => t.smsKey === key)){ seen.push(key); return; }
      const amount = smsParseAmount(message);
      if(!amount) { seen.push(key); return; }
      transactions.push({
        id: Date.now() + i,
        amount: amount,
        type: String(type).toLowerCase() === "credit" ? "income" : "expense",
        category: /food\s*card|prepaid\s*card/i.test(bank + " " + message) ? "Food card" : "Other",
        note: smsNote(message, /prepaid\s*card/i.test(message) ? "Food card" : bank, type),
        date: smsLocalDate(date),
        createdAt: new Date(date).toISOString(),
        fixed: false,
        repeat: false,
        smsKey: key
      });
      seen.push(key);
      added++;
    });
    localStorage.setItem(SMS_SYNC_KEY, JSON.stringify(seen.slice(-500)));
    if(added > 0){
      if(typeof afterTransactionChanged === "function") afterTransactionChanged();
      else if(typeof saveStorage === "function") saveStorage();
      if(typeof showToast === "function") showToast(added + " bank transaction added");
    }
  }catch(e){ console.error("SMS sync failed", e); }
}
document.addEventListener("DOMContentLoaded", function(){
  setTimeout(syncSmsTransactions, 800);
  setInterval(syncSmsTransactions, 60000);
});
