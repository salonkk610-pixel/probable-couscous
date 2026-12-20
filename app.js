const DB_KEY = "abush-fashion-db-v1";
const sections = [
  ["dashboard","◉","መረጃ ሰሌዳ"],["customers","♟","ደንበኞች"],
  ["measurements","⌇","ልኬቶች"],["orders","▤","ትዕዛዞች"],
  ["repairs","⌕","ጥገና"],["inventory","▦","ጨርቅና እቃ"],
  ["sales","₿","ሽያጭ"],["accounts","≋","ገቢ እና ወጪ"],
  ["backup","⇩","ማስቀመጥ"]
];

const $ = (selector, scope=document) => scope.querySelector(selector);
let db = loadDb();
let activeSection = "dashboard";
let deferredPrompt = null;

function loadDb(){
  const defaults = {
    customers: [], measurements: [], orders: [], repairs: [],
    inventory: [], sales: [], transactions: [], settings: {business:"አቡሽ ፋሽን"}
  };
  try { return {...defaults, ...JSON.parse(localStorage.getItem(DB_KEY) || "{}")}; }
  catch { return defaults; }
}
function saveDb(){ localStorage.setItem(DB_KEY, JSON.stringify(db)); }
function uid(prefix){ return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2,6); }
function money(n){ return Number(n||0).toLocaleString("en-US",{maximumFractionDigits:2}) + " ብር"; }
function dateText(v){ if(!v) return "-"; const d=new Date(v); return isNaN(d)?v:d.toLocaleDateString("am-ET"); }
function escapeHtml(v=""){ return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function toast(text){ const el=$("#toast"); el.textContent=text; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2200); }

function nav(){
  $("#mainNav").innerHTML = sections.map(([id,icon,title]) =>
    `<button class="nav-btn ${id===activeSection?"active":""}" data-section="${id}"><span>${icon}</span>${title}</button>`
  ).join("");
  $("#mainNav").addEventListener("click",e=>{
    const btn=e.target.closest("[data-section]");
    if(!btn)return;
    activeSection=btn.dataset.section;
    $(".sidebar").classList.remove("open");
    render();
  });
  $("#menuButton").addEventListener("click",()=>$(".sidebar").classList.toggle("open"));
  $("#todayDate").textContent=new Date().toLocaleDateString("am-ET",{weekday:"long",month:"long",day:"numeric"});
}

function render(){
  const section=sections.find(s=>s[0]===activeSection);
  $("#pageTitle").textContent=section?.[2]||"";
  document.querySelectorAll(".nav-btn").forEach(b=>b.classList.toggle("active",b.dataset.section===activeSection));
  const fn={dashboard,customers,measurements,orders,repairs,inventory,sales,accounts,backup}[activeSection];
  $("#app").innerHTML=fn ? fn() : "";
  bindRendered();
  window.scrollTo({top:0,behavior:"smooth"});
}

function stat(title,value,icon){
  return `<article class="card stat"><div class="stat-head"><span>${title}</span><span>${icon}</span></div><strong>${value}</strong></article>`;
}
function dashboard(){
  const due=db.orders.filter(o=>o.status==="በሂደት ላይ").length;
  const ready=db.orders.filter(o=>o.status==="ዝግጁ").length;
  const revenue=db.sales.reduce((s,x)=>s+Number(x.amount||0),0)+db.orders.reduce((s,o)=>s+Number(o.advance||0),0);
  const expense=db.transactions.filter(t=>t.type==="expense").reduce((s,t)=>s+Number(t.amount||0),0);
  return `<div class="grid stats">
    ${stat("አጠቃላይ ደንበኞች",db.customers.length,"♟")}
    ${stat("በሂደት ያሉ ትዕዛዞች",due,"▤")}
    ${stat("ዝግጁ ትዕዛዞች",ready,"✓")}
    ${stat("የተጠቃለለ ትርፍ",money(revenue-expense),"≋")}
  </div>
  <div class="grid" style="grid-template-columns:2fr 1fr;margin-top:16px">
    ${panel("የቅርብ ትዕዛዞች",`
      ${table(["ተ.ቁ","ደንበኛ","የልብስ ዓይነት","የመረጋገጫ ቀን","ሁኔታ"],
        db.orders.slice(-8).reverse().map(o=>{
          const c=db.customers.find(x=>x.id===o.customerId);
          return [o.code,c?.name||"-",o.type,dateText(o.due),`<span class="badge ${o.status==="ዝግጁ"?"green":o.status==="ተሰርዟል"?"red":"gold"}">${escapeHtml(o.status)}</span>`];
        }),db.orders.length===0)}
    `)}
    ${panel("ባለቤት ማጠቃለያ",`
      <p>ገቢ፦ <strong>${money(revenue)}</strong></p>
      <p>ወጪ፦ <strong>${money(expense)}</strong></p>
      <p>ስቶክ ቁጥር፦ <strong>${db.inventory.reduce((s,x)=>s+Number(x.quantity||0),0)}</strong></p>
      <button class="btn gold" data-open="orders" style="width:100%">አዲስ ትዕዛዝ</button>
    `)}
  </div>`;
}

function panel(title,body,action=""){
  return `<article class="card panel"><div class="panel-head"><h2>${title}</h2>${action}</div>${body}</article>`;
}
function table(headers,rows,empty=false){
  if(empty)return `<div class="empty">ምንም ውሂብ የለም።</div>`;
  return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function modal(title,content,onSubmit){
  $("#app").insertAdjacentHTML("beforeend",`<div class="modal-backdrop" data-modal><div class="card modal">
    <div class="modal-head"><h3>${title}</h3><button class="icon-button" data-close>×</button></div>
    <div class="modal-body">${content}</div></div></div>`);
  if(onSubmit)onSubmit();
}
function closeModal(){ $(".modal-backdrop")?.remove(); }
function bindModal(){
  document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeModal));
  const backdrop=$(".modal-backdrop");
  backdrop?.addEventListener("click",e=>{if(e.target===backdrop)closeModal();});
}

function customers(){
  const rows=db.customers.map(c=>[
    c.name,c.phone,c.address||"-",dateText(c.created),
    `<div class="actions"><button class="btn small" data-edit-customer="${c.id}">አርም</button>
     <button class="btn small danger" data-del-customer="${c.id}">ሰርዝ</button></div>`
  ]);
  return panel("የደንበኞች ዝርዝር",`
    <div class="toolbar"><input class="search" id="customerSearch" placeholder="ደንበኛ ፈልግ"><button class="btn gold" data-add-customer>+ አዲስ ደንበኛ</button></div>
    ${table(["ስም","ስልክ","አድራሻ","የተመዘገበ","እርምጃ"],rows,db.customers.length===0)}
  `);
}
function customerForm(c={}){
  modal(c.id?"ደንበኛ አርም":"አዲስ ደንበኛ",`
    <form id="customerForm">
      <div class="form-grid">
        <div class="field span-2"><label>ሙሉ ስም *</label><input name="name" value="${escapeHtml(c.name||"")}" required></div>
        <div class="field"><label>ስልክ *</label><input name="phone" value="${escapeHtml(c.phone||"")}" required></div>
        <div class="field span-3"><label>አድራሻ</label><textarea name="address">${escapeHtml(c.address||"")}</textarea></div>
      </div>
      <div class="modal-footer"><button type="button" class="btn danger" data-close>ይቅር</button><button class="btn gold">አስቀምጥ</button></div>
    </form>`,()=>{
    bindModal();
    $("#customerForm").addEventListener("submit",e=>{
      e.preventDefault(); const f=new FormData(e.target);
      const item={id:c.id||uid("cus"),name:f.get("name").trim(),phone:f.get("phone").trim(),address:f.get("address").trim(),created:c.created||new Date().toISOString()};
      if(c.id)db.customers=db.customers.map(x=>x.id===c.id?item:x); else db.customers.push(item);
      saveDb();closeModal();render();toast("ደንበኛ ተቀምጧል");
    });
  });
}

function measurements(){
  const rows=db.measurements.map(m=>{
    const c=db.customers.find(x=>x.id===m.customerId);
    return [c?.name||"-",m.clothing,`ወ ${m.shoulder||"-"} / ክ ${m.chest||"-"} / ቀ ${m.waist||"-"} / አ ${m.length||"-"}`,dateText(m.created),
      `<button class="btn small danger" data-del-measurement="${m.id}">ሰርዝ</button>`];
  });
  return panel("የልኬት መዝገብ",`
    <div class="toolbar"><button class="btn gold" data-add-measurement>+ አዲስ ልኬት</button></div>
    ${table(["ደንበኛ","የልብስ አይነት","ወገብ / የፊት / ክር / ርዝመት","ቀን","እርምጃ"],rows,db.measurements.length===0)}
  `);
}
function measurementForm(){
  if(!db.customers.length){toast("መጀመሪያ ደንበኛ ያክሉ");return;}
  modal("አዲስ ልኬት",`
    <form id="measurementForm"><div class="form-grid">
      <div class="field span-2"><label>ደንበኛ *</label><select name="customerId">${db.customers.map(c=>`<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("")}</select></div>
      <div class="field"><label>የልብስ አይነት *</label><input name="clothing" placeholder="ምሳሌ፦ ባሃር ደረሰኛ" required></div>
      ${["shoulder","chest","waist","hips","sleeve","length"].map(n=>`<div class="field"><label>${{shoulder:"ትከሻ",chest:"የፊት ዙሪያ",waist:"ክር",hips:"ዳሌ",sleeve:"እጅ",length:"ርዝመት"}[n]}</label><input name="${n}" type="number" step="0.1"></div>`).join("")}
      <div class="field span-3"><label>ማስታወሻ</label><textarea name="note"></textarea></div>
    </div><div class="modal-footer"><button type="button" class="btn danger" data-close>ይቅር</button><button class="btn gold">አስቀምጥ</button></div></form>`,()=>{
    bindModal();$("#measurementForm").addEventListener("submit",e=>{
      e.preventDefault();const f=new FormData(e.target);const m={id:uid("mes"),created:new Date().toISOString()};
      for(const k of ["customerId","clothing","shoulder","chest","waist","hips","sleeve","length","note"])m[k]=f.get(k);
      db.measurements.push(m);saveDb();closeModal();render();toast("ልኬት ተቀምጧል");
    });
  });
}

function orders(){
  const rows=db.orders.map(o=>{
    const c=db.customers.find(x=>x.id===o.customerId);
    return [o.code,c?.name||"-",o.type,money(o.price),money(o.advance),dateText(o.due),
      `<span class="badge ${o.status==="ዝግጁ"?"green":o.status==="ተሰርዟል"?"red":"gold"}">${escapeHtml(o.status)}</span>`,
      `<button class="btn small" data-edit-order="${o.id}">አርም</button>`];
  });
  return panel("የልብስ ትዕዛዞች",`
    <div class="toolbar"><button class="btn gold" data-add-order>+ አዲስ ትዕዛዝ</button></div>
    ${table(["ተ.ቁ","ደንበኛ","አይነት","ዋጋ","ቅድመ ክፍያ","መረጋገጫ","ሁኔታ","እርምጃ"],rows,db.orders.length===0)}
  `);
}
function orderForm(o={}){
  if(!db.customers.length){toast("መጀመሪያ ደንበኛ ያክሉ");return;}
  modal(o.id?"ትዕዛዝ አርም":"አዲስ ትዕዛዝ",`
    <form id="orderForm"><div class="form-grid">
      <div class="field span-2"><label>ደንበኛ *</label><select name="customerId">${db.customers.map(c=>`<option value="${c.id}" ${o.customerId===c.id?"selected":""}>${escapeHtml(c.name)}</option>`).join("")}</select></div>
      <div class="field"><label>የልብስ አይነት *</label><input name="type" value="${escapeHtml(o.type||"")}" required></div>
      <div class="field"><label>የጨርቅ አይነት</label><input name="fabric" value="${escapeHtml(o.fabric||"")}" placeholder="ምሳሌ፦ ተዳምር"></div>
      <div class="field"><label>ዋጋ (ብር)</label><input name="price" type="number" min="0" value="${o.price||0}"></div>
      <div class="field"><label>ቅድመ ክፍያ</label><input name="advance" type="number" min="0" value="${o.advance||0}"></div>
      <div class="field"><label>የመረጋገጫ ቀን</label><input name="due" type="date" value="${o.due||""}"></div>
      <div class="field span-2"><label>ሁኔታ</label><select name="status">${["በሂደት ላይ","ዝግጁ","ተሰጥቷል","ተሰርዟል"].map(s=>`<option ${o.status===s?"selected":""}>${s}</option>`).join("")}</select></div>
      <div class="field span-3"><label>ማስታወሻ</label><textarea name="note">${escapeHtml(o.note||"")}</textarea></div>
    </div><div class="modal-footer"><button type="button" class="btn danger" data-close>ይቅር</button><button class="btn gold">አስቀምጥ</button></div></form>`,()=>{
    bindModal();$("#orderForm").addEventListener("submit",e=>{
      e.preventEvent?.();e.preventDefault();const f=new FormData(e.target);
      const item={id:o.id||uid("ord"),code:o.code||"ORD-"+String(db.orders.length+1).padStart(4,"0"),created:o.created||new Date().toISOString()};
      for(const k of ["customerId","type","fabric","price","advance","due","status","note"])item[k]=f.get(k);
      if(o.id)db.orders=db.orders.map(x=>x.id===o.id?item:x);else db.orders.push(item);
      if(Number(item.advance)>0){db.transactions.push({id:uid("txn"),type:"income",category:"ቅድመ ክፍያ",amount:Number(item.advance),note:item.code,date:new Date().toISOString().slice(0,10)});}
      saveDb();closeModal();render();toast("ትዕዛዝ ተቀምጧል");
    });
  });
}

function repairs(){
  const rows=db.repairs.map(r=>{
    const c=db.customers.find(x=>x.id===r.customerId);
    return [c?.name||"-",r.item,r.problem,money(r.cost),r.status,`<button class="btn small danger" data-del-repair="${r.id}">ሰርዝ</button>`];
  });
  return panel("የጥገና ትዕዛዞች",`
    <div class="toolbar"><button class="btn gold" data-add-repair>+ አዲስ ጥገና</button></div>
    ${table(["ደንበኛ","የልብስ ነገር","ችግር","ዋጋ","ሁኔታ","እርምጃ"],rows,db.repairs.length===0)}
  `);
}
function repairForm(){
  if(!db.customers.length){toast("መጀመሪያ ደንበኛ ያክሉ");return;}
  modal("አዲስ ጥገና",`
    <form id="repairForm"><div class="form-grid">
      <div class="field span-2"><label>ደንበኛ</label><select name="customerId">${db.customers.map(c=>`<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("")}</select></div>
      <div class="field"><label>የልብስ ነገር</label><input name="item" required></div>
      <div class="field span-3"><label>ችግር / የተጠየቀ ስራ</label><textarea name="problem" required></textarea></div>
      <div class="field"><label>ዋጋ</label><input name="cost" type="number" min="0"></div>
      <div class="field"><label>ሁኔታ</label><select name="status"><option>በሂደት ላይ</option><option>ዝግጁ</option><option>ተሰጥቷል</option></select></div>
    </div><div class="modal-footer"><button type="button" class="btn danger" data-close>ይቅር</button><button class="btn gold">አስቀምጥ</button></div></form>`,()=>{
    bindModal();$("#repairForm").addEventListener("submit",e=>{
      e.preventDefault();const f=new FormData(e.target);
      db.repairs.push({id:uid("rep"),customerId:f.get("customerId"),item:f.get("item"),problem:f.get("problem"),cost:Number(f.get("cost")||0),status:f.get("status"),created:new Date().toISOString()});
      saveDb();closeModal();render();toast("የጥገና ትዕዛዝ ተቀምጧል");
    });
  });
}

function inventory(){
  const rows=db.inventory.map(i=>[
    i.name,i.category||"-",i.quantity,i.unit||"-",money(i.buyPrice),money(i.sellPrice),
    `<button class="btn small" data-edit-inventory="${i.id}">አርም</button> <button class="btn small danger" data-del-inventory="${i.id}">ሰርዝ</button>`
  ]);
  return panel("የጨርቅና ዕቃ ስቶክ",`
    <div class="toolbar"><input class="search" placeholder="ምርት ፈልግ"><button class="btn gold" data-add-inventory>+ አዲስ ዕቃ</button></div>
    ${table(["ስም","አይነት","ብዛት","መለኪያ","የግዢ ዋጋ","የሽያጭ ዋጋ","እርምጃ"],rows,db.inventory.length===0)}
  `);
}
function inventoryForm(i={}){
  modal(i.id?"እቃ አርም":"አዲስ ዕቃ",`
    <form id="inventoryForm"><div class="form-grid">
      <div class="field span-2"><label>ስም *</label><input name="name" value="${escapeHtml(i.name||"")}" required></div>
      <div class="field"><label>አይነት</label><input name="category" value="${escapeHtml(i.category||"")}" placeholder="ተዳምር / ዘርፋ / ቁርጠኛ"></div>
      <div class="field"><label>ብዛት</label><input name="quantity" type="number" step="0.01" value="${i.quantity||0}"></div>
      <div class="field"><label>መለኪያ</label><select name="unit">${["ሜትር","ልብስ","ጥቅል","ቁጥር","ኪሎ"].map(u=>`<option ${i.unit===u?"selected":""}>${u}</option>`).join("")}</select></div>
      <div class="field"><label>የግዢ ዋጋ</label><input name="buyPrice" type="number" step="0.01" value="${i.buyPrice||0}"></div>
      <div class="field"><label>የሽያጭ ዋጋ</label><input name="sellPrice" type="number" step="0.01" value="${i.sellPrice||0}"></div>
    </div><div class="modal-footer"><button type="button" class="btn danger" data-close>ይቅር</button><button class="btn gold">አስቀምጥ</button></div></form>`,()=>{
    bindModal();$("#inventoryForm").addEventListener("submit",e=>{
      e.preventDefault();const f=new FormData(e.target);
      const item={id:i.id||uid("itm"),name:f.get("name"),category:f.get("category"),quantity:Number(f.get("quantity")||0),unit:f.get("unit"),buyPrice:Number(f.get("buyPrice")||0),sellPrice:Number(f.get("sellPrice")||0)};
      if(i.id)db.inventory=db.inventory.map(x=>x.id===i.id?item:x);else db.inventory.push(item);
      saveDb();closeModal();render();toast("ዕቃ ተቀምጧል");
    });
  });
}

function sales(){
  const rows=db.sales.map(s=>{
    const i=db.inventory.find(x=>x.id===s.itemId);
    return [dateText(s.date),i?.name||s.name||"-",s.quantity,money(s.amount),s.paymentMethod||"ጥሬ"];
  });
  return panel("የሽያጭ መዝገብ",`
    <div class="toolbar"><button class="btn gold" data-add-sale>+ አዲስ ሽያጭ</button></div>
    ${table(["ቀን","ምርት","ብዛት","መጠን","የክፍያ ዘዴ"],rows,db.sales.length===0)}
  `);
}
function saleForm(){
  modal("አዲስ ሽያጭ",`
    <form id="saleForm"><div class="form-grid">
      <div class="field span-2"><label>ዕቃ</label>${db.inventory.length?`<select name="itemId">${db.inventory.map(i=>`<option value="${i.id}">${escapeHtml(i.name)}</option>`).join("")}</select>`:`<input name="name" placeholder="ምርት ስም" required>`}</div>
      <div class="field"><label>ብዛት</label><input name="quantity" type="number" step="0.01" value="1"></div>
      <div class="field"><label>መጠን (ብር)</label><input name="amount" type="number" step="0.01" required></div>
      <div class="field"><label>የክፍያ ዘዴ</label><select name="paymentMethod"><option>ጥሬ</option><option>ባንክ</option><option>ሞባይል ገንዘብ</option><option>ክፍለ-ክፍል</option></select></div>
      <div class="field"><label>ቀን</label><input name="date" type="date" value="${new Date().toISOString().slice(0,10)}"></div>
    </div><div class="modal-footer"><button type="button" class="btn danger" data-close>ይቅር</button><button class="btn gold">አስቀምጥ</button></div></form>`,()=>{
    bindModal();$("#saleForm").addEventListener("submit",e=>{
      e.preventDefault();const f=new FormData(e.target);
      const item={id:uid("sal"),itemId:f.get("itemId")||"",name:f.get("name")||"",quantity:Number(f.get("quantity")||0),amount:Number(f.get("amount")||0),paymentMethod:f.get("paymentMethod"),date:f.get("date")};
      db.sales.push(item);db.transactions.push({id:uid("txn"),type:"income",category:"ሽያጭ",amount:item.amount,note:item.name||"",date:item.date});
      if(item.itemId){const inv=db.inventory.find(i=>i.id===item.itemId);if(inv)inv.quantity=Math.max(0,Number(inv.quantity||0)-item.quantity);}
      saveDb();closeModal();render();toast("ሽያጭ ተቀምጧል");
    });
  });
}

function accounts(){
  const income=db.transactions.filter(t=>t.type==="income").reduce((s,t)=>s+Number(t.amount||0),0);
  const expense=db.transactions.filter(t=>t.type==="expense").reduce((s,t)=>s+Number(t.amount||0),0);
  const rows=db.transactions.slice().reverse().map(t=>[
    dateText(t.date),t.category||"-",t.note||"-",t.type==="income"?"<span class='badge green'>ገቢ</span>":"<span class='badge red'>ወጪ</span>",
    t.type==="income"?money(t.amount):`- ${money(t.amount)}`
  ]);
  return `<div class="grid stats">
    ${stat("ጠቅላላ ገቢ",money(income),"↑")}
    ${stat("ጠቅላላ ወጪ",money(expense),"↓")}
    ${stat("የቀረ ሚዛን",money(income-expense),"≋")}
  </div>
  <div style="margin-top:16px">${panel("የገቢና ወጪ መዝገብ",`
    <div class="toolbar"><button class="btn gold" data-add-transaction>+ አዲስ ግብይት</button></div>
    ${table(["ቀን","ዓይነት","ማስታወሻ","አይነት","መጠን"],rows,db.transactions.length===0)}
  `)}</div>`;
}
function transactionForm(){
  modal("አዲስ የገቢ/ወጪ ግብይት",`
    <form id="transactionForm"><div class="form-grid">
      <div class="field"><label>አይነት</label><select name="type"><option value="income">ገቢ</option><option value="expense">ወጪ</option></select></div>
      <div class="field"><label>የወጪ/ገቢ ምድብ</label><input name="category" placeholder="ዕቃ / ልብስ / ኪራይ" required></div>
      <div class="field"><label>መጠን</label><input name="amount" type="number" min="0" step="0.01" required></div>
      <div class="field"><label>ቀን</label><input name="date" type="date" value="${new Date().toISOString().slice(0,10)}"></div>
      <div class="field span-3"><label>ማስታወሻ</label><textarea name="note"></textarea></div>
    </div><div class="modal-footer"><button type="button" class="btn danger" data-close>ይቅር</button><button class="btn gold">አስቀምጥ</button></div></form>`,()=>{
    bindModal();$("#transactionForm").addEventListener("submit",e=>{
      e.preventDefault();const f=new FormData(e.target);
      db.transactions.push({id:uid("txn"),type:f.get("type"),category:f.get("category"),amount:Number(f.get("amount")),note:f.get("note"),date:f.get("date")});
      saveDb();closeModal();render();toast("ግብይት ተቀምጧል");
    });
  });
}

function backup(){
  return panel("ማስቀመጥና መመለስ",`
    <div class="grid" style="grid-template-columns:repeat(3,1fr)">
      <article class="card module-card"><h3>ሙሉ ምትኬ</h3><p>ሁሉንም ደንበኛ፣ ትዕዛዝ እና ሂሳብ ወደ ፋይል ያውጡ።</p><button class="btn gold" data-export>ምትኬ አውጣ</button></article>
      <article class="card module-card"><h3>ምትኬ መመለስ</h3><p>ከቀዳሚ JSON ምትኬ ውሂብ መልሰው ይጫኑ።</p><input type="file" id="importFile" accept=".json,application/json"></article>
      <article class="card module-card"><h3>የተመሰበረ ውሂብ</h3><p>የመሠረት ውሂብ መጠን፦ ${Object.values(db).reduce((n,v)=>n+(Array.isArray(v)?v.length:0),0)}</p><button class="btn danger" data-reset>ሁሉንም ውሂብ አጥፋ</button></article>
    </div>
  `);
}

function bindRendered(){
  document.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",()=>{activeSection=b.dataset.open;render();}));
  document.querySelectorAll("[data-add-customer]").forEach(b=>b.addEventListener("click",()=>customerForm()));
  document.querySelectorAll("[data-edit-customer]").forEach(b=>b.addEventListener("click",()=>customerForm(db.customers.find(x=>x.id===b.dataset.editCustomer))));
  document.querySelectorAll("[data-del-customer]").forEach(b=>b.addEventListener("click",()=>{if(confirm("ይህን ደንበኛ ማስወገድ ይፈልጋሉ?")){db.customers=db.customers.filter(x=>x.id!==b.dataset.delCustomer);saveDb();render();}}));
  document.querySelectorAll("[data-add-measurement]").forEach(b=>b.addEventListener("click",measurementForm));
  document.querySelectorAll("[data-del-measurement]").forEach(b=>b.addEventListener("click",()=>{db.measurements=db.measurements.filter(x=>x.id!==b.dataset.delMeasurement);saveDb();render();}));
  document.querySelectorAll("[data-add-order]").forEach(b=>b.addEventListener("click",()=>orderForm()));
  document.querySelectorAll("[data-edit-order]").forEach(b=>b.addEventListener("click",()=>orderForm(db.orders.find(x=>x.id===b.dataset.editOrder))));
  document.querySelectorAll("[data-add-repair]").forEach(b=>b.addEventListener("click",repairForm));
  document.querySelectorAll("[data-del-repair]").forEach(b=>b.addEventListener("click",()=>{db.repairs=db.repairs.filter(x=>x.id!==b.dataset.delRepair);saveDb();render();}));
  document.querySelectorAll("[data-add-inventory]").forEach(b=>b.addEventListener("click",()=>inventoryForm()));
  document.querySelectorAll("[data-edit-inventory]").forEach(b=>b.addEventListener("click",()=>inventoryForm(db.inventory.find(x=>x.id===b.dataset.editInventory))));
  document.querySelectorAll("[data-del-inventory]").forEach(b=>b.addEventListener("click",()=>{db.inventory=db.inventory.filter(x=>x.id!==b.dataset.delInventory);saveDb();render();}));
  document.querySelectorAll("[data-add-sale]").forEach(b=>b.addEventListener("click",saleForm));
  document.querySelectorAll("[data-add-transaction]").forEach(b=>b.addEventListener("click",transactionForm));
  document.querySelectorAll("[data-export]").forEach(b=>b.addEventListener("click",exportData));
  document.querySelectorAll("[data-reset]").forEach(b=>b.addEventListener("click",resetData));
  $("#importFile")?.addEventListener("change",importData);
  $("#customerSearch")?.addEventListener("input",e=>{
    const q=e.target.value.trim();
    const rows=db.customers.filter(c=>(`${c.name} ${c.phone} ${c.address||""}`).includes(q)).map(c=>[
      c.name,c.phone,c.address||"-",dateText(c.created),
      `<div class="actions"><button class="btn small" data-edit-customer="${c.id}">አርም</button></div>`
    ]);
    const tbody=$("#customerSearch").closest(".panel").querySelector("tbody");
    if(tbody){
      tbody.innerHTML=rows.length?rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join(""):`<tr><td colspan="5" class="empty">ምንም ውጤት የለም።</td></tr>`;
      tbody.querySelectorAll("[data-edit-customer]").forEach(b=>b.addEventListener("click",()=>customerForm(db.customers.find(x=>x.id===b.dataset.editCustomer))));
    }
  });
}

function exportData(){
  const blob=new Blob([JSON.stringify(db,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");
  a.href=url;a.download=`abush-fashion-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(url);
  toast("ምትኬ ተዘጋጅቷል");
}
function importData(e){
  const file=e.target.files?.[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=()=>{
    try{const imported=JSON.parse(reader.result);if(typeof imported!=="object")throw 0;db={...loadDb(),...imported};saveDb();render();toast("ምትኬ ተመልሷል");}
    catch{toast("የሚስማማ የምትኬ ፋይል አይደለም");}
  };
  reader.readAsText(file);
}
function resetData(){
  if(!confirm("ሁሉም ደንበኛ፣ ትዕዛዝና ሂሳብ በቋሚነት ይጠፋል። እርግጠኛ ነዎት?"))return;
  db={customers:[],measurements:[],orders:[],repairs:[],inventory:[],sales:[],transactions:[],settings:{business:"አቡሽ ፋሽን"}};
  saveDb();render();toast("ውሂቡ ተጠራ");
}

window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("#installButton").style.display="block";});
$("#installButton").addEventListener("click",async()=>{
  if(!deferredPrompt){toast("ስልክዎ ከምናሌ ወደ 'Add to Home screen' ይጠቀሙ");return;}
  deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;
});
nav();
render();
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js"));
