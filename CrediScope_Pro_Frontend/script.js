const $ = (id) => document.getElementById(id);
let grade = "A";
let dflt = "N";
const presets = {
  low: {age:32,inc:95000,home:"OWN",emp:8,intent:"EDUCATION",amt:8000,rate:7.5,grade:"A",dflt:"N",hist:12},
  mid: {age:28,inc:60000,home:"RENT",emp:4,intent:"PERSONAL",amt:18000,rate:12.5,grade:"C",dflt:"N",hist:6},
  high:{age:23,inc:28000,home:"RENT",emp:1,intent:"MEDICAL",amt:22000,rate:18.5,grade:"G",dflt:"Y",hist:2}
};
const fields = ["age","inc","home","emp","intent","amt","rate","hist"];
function setGrade(value){grade=value;document.querySelectorAll("#grade button").forEach(b=>b.classList.toggle("selected",b.dataset.v===value));}
function setDefault(value){dflt=value;document.querySelectorAll("#dflt button").forEach(b=>b.classList.toggle("selected",b.dataset.v===value));}
function updateRatio(){const income=Number($("inc").value), amount=Number($("amt").value);$("pi").textContent=income>0&&amount>=0?((amount/income)*100).toFixed(1)+"%":"—";}
function makeGradeButtons(){const root=$("grade");root.innerHTML="";"ABCDEFG".split("").forEach(v=>{const b=document.createElement("button");b.type="button";b.textContent=v;b.dataset.v=v;b.addEventListener("click",()=>setGrade(v));root.appendChild(b);});setGrade("A");}
makeGradeButtons();
document.querySelectorAll("#dflt button").forEach(b=>b.addEventListener("click",()=>setDefault(b.dataset.v)));
document.querySelectorAll("[data-p]").forEach(b=>b.addEventListener("click",()=>{const p=presets[b.dataset.p];fields.forEach(k=>$(k).value=p[k]);setGrade(p.grade);setDefault(p.dflt);updateRatio();}));
["inc","amt"].forEach(id=>$(id).addEventListener("input",updateRatio));
$("reset").addEventListener("click",()=>{$("loanForm").reset();setGrade("A");setDefault("N");$("err").style.display="none";$("resultOutput").style.display="none";$("emptyState").style.display="block";updateRatio();});
function showError(message){$("err").textContent=message;$("err").style.display="block";}
function addHistory(result){const list=$("hist2");const empty=list.querySelector(".no-history");if(empty)empty.remove();const item=document.createElement("div");item.className="history-item";const label=result.prediction===1?"High Risk":"Low Risk";const value=(result.probability*100).toFixed(1)+"%";item.innerHTML=`<div><b>${label}</b><small>${new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</small></div><strong class="${result.prediction===1?"high":"low"}">${value}</strong>`;list.prepend(item);while(list.children.length>4)list.lastElementChild.remove();$("recentCount").textContent=list.children.length;}
$("loanForm").addEventListener("submit",async(e)=>{
  e.preventDefault();$("err").style.display="none";
  const age=Number($("age").value),income=Number($("inc").value),emp=Number($("emp").value),amount=Number($("amt").value),rate=Number($("rate").value),history=Number($("hist").value);
  if(!Number.isFinite(age)||age<18||age>100)return showError("Please enter an age between 18 and 100.");
  if(!Number.isFinite(income)||income<=0||!Number.isFinite(amount)||amount<=0)return showError("Annual income and loan amount must be greater than zero.");
  if(emp<0||emp>60||history<0||history>60||rate<0||rate>100)return showError("Please check employment length, credit history and interest rate.");
  const body={person_age:age,person_income:income,person_home_ownership:$("home").value,person_emp_length:emp,loan_intent:$("intent").value,loan_grade:grade,loan_amnt:amount,loan_int_rate:rate,loan_percent_income:amount/income,cb_person_default_on_file:dflt,cb_person_cred_hist_length:history};
  const button=$("go");button.disabled=true;button.querySelector("span").textContent="Analysing application…";
  try{
    const response=await fetch("/predict",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    if(!response.ok){let detail="Prediction failed. Please check your inputs and API.";try{const data=await response.json();if(data.detail)detail=Array.isArray(data.detail)?data.detail.map(x=>x.msg).join(", "):data.detail;}catch(_){}throw new Error(detail);}
    const data=await response.json();const probability=Number(data.default_probability);const prediction=Number(data.default_prediction);
    if(!Number.isFinite(probability))throw new Error("The API returned an invalid probability.");
    $("emptyState").style.display="none";$("resultOutput").style.display="block";
    $("num").textContent=(probability*100).toFixed(1);$("fill").style.width=Math.max(0,Math.min(100,probability*100))+"%";
    const verdict=$("verdict");verdict.textContent=data.Result||(prediction===1?"High Risk":"Low Risk");verdict.className="verdict "+(prediction===1?"":"low");
    $("why").textContent=prediction===1?"The model classified this application above its selected risk threshold.":"The model classified this application below its selected risk threshold.";
    $("threshold").textContent=(Number(data.threshold)*100).toFixed(1)+"%";$("prediction").textContent=prediction===1?"1 · High Risk":"0 · Low Risk";
    addHistory({prediction,probability});$("res").scrollIntoView({behavior:"smooth",block:"nearest"});
  }catch(error){showError(error.message||"Unable to connect to the prediction API.");}
  finally{button.disabled=false;button.querySelector("span").textContent="Run risk assessment";}
});
updateRatio();
