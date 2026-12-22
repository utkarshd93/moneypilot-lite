/* MoneyPilot SMS Sync - Sheet se transaction lata hai */
const SMS_SYNC_URL = "https://script.google.com/macros/s/AKfycbwz4H2bNY8ImpEBWjPzbJw2NK8Yh03GrLL4Trmo0bDgaAK2IFH4iirApofC77wCBq2Arg/exec";
const SMS_SYNC_SECRET = "mp855secret";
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
async function syncSmsTransactions(){
  try{
    if(typeof transactions === "undefined") return;
    const res = await fetch(SMS_SYNC_URL + "?secret=" + encodeURIComponent(SMS_SYNC_SECRET));
    const rows = await res.json();
    if(!Array.isArray(rows)) return;
    let seen = [];
    try{ seen = JSON.parse(localStorage.getItem(SMS_SYNC_KEY) || "[]"); }catch(e){}
    let added = 0;
    rows.slice(1).forEach(function(row, i){
      const date = row[0], message = row[1], type = row[2], bank = row[3];
      if(!message) return;
      const key = String(date) + "|" + String(message);
      if(seen.includes(key)) return;
      if(transactions.some(t => t.smsKey === key)){ seen.push(key); return; }
      const amount = smsParseAmount(message);
      if(!amount) { seen.push(key); return; }
      transactions.push({
        id: Date.now() + i,
        amount: amount,
        type: String(type).toLowerCase() === "credit" ? "income" : "expense",
        category: "Other",
        note: String(bank || "bank").toUpperCase() + " SMS: " + String(message).slice(0,90),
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
